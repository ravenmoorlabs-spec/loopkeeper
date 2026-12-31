// VERİTABANI: Projeler ve fotoğraflar telefonun içindeki IndexedDB'de saklanır.
// localStorage'dan farkı: çok daha büyük veri (fotoğraflar dahil) tutabilir.
// IndexedDB yoksa (çok nadir) veriler sadece uygulama açıkken bellekte tutulur.

import { cleanProject, cleanYarn } from './sanitize.js';

const DB_NAME = 'loopkeeper-studio';
const DB_VERSION = 3;
let dbp = null;
const memory = { projects: new Map(), photos: new Map(), files: new Map(), yarns: new Map() };
export let persistent = true;

function open() {
  if (dbp) return dbp;
  dbp = new Promise(resolve => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('photos')) {
          const s = db.createObjectStore('photos', { keyPath: 'id' });
          s.createIndex('projectId', 'projectId');
        }
        // Sürüm 2: kalıp dosyaları (PDF ve fotoğraf)
        if (!db.objectStoreNames.contains('files')) {
          const f = db.createObjectStore('files', { keyPath: 'id' });
          f.createIndex('projectId', 'projectId');
        }
        // Sürüm 3: iplik stoku
        if (!db.objectStoreNames.contains('yarns')) db.createObjectStore('yarns', { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { persistent = false; resolve(null); };
    } catch (e) { persistent = false; resolve(null); }
  });
  return dbp;
}

// Veri taşıma (migrate.js) için: hazır, şeması kurulmuş veritabanı
export const openDb = () => open();

// Küçük yardımcı: bir IndexedDB isteğini Promise'e çevirir
const wait = req => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });

async function tx(store, mode, fn) {
  const db = await open();
  if (!db) { if (mode === 'readwrite') markChanged(); return fn(null, memory[store]); }
  if (mode === 'readwrite') markChanged();
  const t = db.transaction(store, mode);
  const result = await fn(t.objectStore(store));
  await new Promise((res, rej) => { t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
  return result;
}

// Verinin en son değiştiği an: yedek hatırlatması yalnızca son yedekten sonra bir şey değiştiyse çıkar
export function markChanged() { try { localStorage.setItem('lks-data-changed', String(Date.now())); } catch (e) {} }

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* ---------- Projeler ---------- */
// Okurken ve yazarken her kayıt temizlenir (bkz. sanitize.js)
export const allProjects = async () => (await tx('projects', 'readonly', (s, m) => m ? [...m.values()] : wait(s.getAll()))).map(cleanProject).filter(Boolean);
export const getProject = async id => { const p = await tx('projects', 'readonly', (s, m) => m ? m.get(id) : wait(s.get(id))); return p ? cleanProject(p) : undefined; };
export function putProject(p) {
  p.updatedAt = Date.now();
  const clean = cleanProject(p);
  return tx('projects', 'readwrite', (s, m) => m ? m.set(clean.id, clean) : wait(s.put(clean)))
    .then(r => { try { dispatchEvent(new CustomEvent('lks-project-saved', { detail: clean })); } catch (e) {} return r; });
}
export async function deleteProject(id) {
  const photos = await photosFor(id);
  for (const ph of photos) await deletePhoto(ph.id);
  for (const f of await filesFor(id)) await deleteFile(f.id);
  return tx('projects', 'readwrite', (s, m) => m ? m.delete(id) : wait(s.delete(id)));
}

/* ---------- Fotoğraflar ---------- */
// Fotoğrafı küçültüp sıkıştırır: büyük sürüm (en fazla 1600px) ve liste için küçük sürüm (480px)
async function shrink(file, max, quality) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
  let w, h, src = bmp;
  if (!bmp) {                       // eski tarayıcılar için yedek yol
    src = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  }
  w = src.width; h = src.height;
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return new Promise(res => c.toBlob(res, 'image/jpeg', quality));
}

export async function addPhoto(projectId, file, ready = false) {
  if (!/^image\//.test(file?.type || '')) throw new Error('Not an image');
  if (file.size > 40 * 1024 * 1024) throw new Error('Too large');
  // ready: uygulamanın kendi küçük örnek resimleri; yeniden boyutlandırmaya gerek yok (telefonda zaman alıyordu)
  const [blob, thumb] = ready ? [file, file] : await Promise.all([shrink(file, 1600, .84), shrink(file, 480, .8)]);
  const photo = { id: uid(), projectId, blob, thumb, createdAt: Date.now() };
  await tx('photos', 'readwrite', (s, m) => m ? m.set(photo.id, photo) : wait(s.put(photo)));
  return photo;
}
export const getPhoto = id => tx('photos', 'readonly', (s, m) => m ? m.get(id) : wait(s.get(id)));
export const photosFor = projectId => tx('photos', 'readonly', (s, m) =>
  m ? [...m.values()].filter(p => p.projectId === projectId) : wait(s.index('projectId').getAll(projectId)));
export function deletePhoto(id) {
  revoke(id);
  return tx('photos', 'readwrite', (s, m) => m ? m.delete(id) : wait(s.delete(id)));
}

// Fotoğrafları ekranda göstermek için geçici adresler (blob URL) üretir ve önbellekte tutar
const urls = new Map();
export async function photoUrl(id, size = 'thumb') {
  if (!id) return '';
  const key = id + size;
  if (urls.has(key)) return urls.get(key);
  const p = await getPhoto(id);
  if (!p) return '';
  const u = URL.createObjectURL(size === 'thumb' ? p.thumb : p.blob);
  urls.set(key, u);
  return u;
}
function revoke(id) {
  for (const s of ['thumb', 'full']) { const k = id + s; if (urls.has(k)) { URL.revokeObjectURL(urls.get(k)); urls.delete(k); } }
}

/* ---------- Ayarlar (küçük tercihler) ---------- */
export const prefs = {
  get(k, d) { try { const v = localStorage.getItem('lks-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('lks-' + k, JSON.stringify(v)); if (k === 'shop' || k === 'people') markChanged(); } catch (e) {} }
};

/* ---------- Yedekleme için ham erişim ---------- */
export const allPhotos = () => tx('photos', 'readonly', (s, m) => m ? [...m.values()] : wait(s.getAll()));
export const putPhotoRaw = ph => tx('photos', 'readwrite', (s, m) => m ? m.set(ph.id, ph) : wait(s.put(ph)));

/* ---------- Kalıp dosyaları (PDF / fotoğraf) ---------- */
// Kayıt: { id, projectId, name, type: 'pdf' | 'image', blob, thumb, pages, createdAt }
export const putFile = f => tx('files', 'readwrite', (s, m) => m ? m.set(f.id, f) : wait(s.put(f)));
export const getFile = id => tx('files', 'readonly', (s, m) => m ? m.get(id) : wait(s.get(id)));
export const filesFor = projectId => tx('files', 'readonly', (s, m) =>
  m ? [...m.values()].filter(f => f.projectId === projectId) : wait(s.index('projectId').getAll(projectId)));
export const allFiles = () => tx('files', 'readonly', (s, m) => m ? [...m.values()] : wait(s.getAll()));
export const deleteFile = id => tx('files', 'readwrite', (s, m) => m ? m.delete(id) : wait(s.delete(id)));
export { shrink };

/* ---------- İplik stoku ---------- */
export const allYarns = async () => (await tx('yarns', 'readonly', (s, m) => m ? [...m.values()] : wait(s.getAll()))).map(cleanYarn).filter(Boolean);
export const getYarn = async id => { const y = await tx('yarns', 'readonly', (s, m) => m ? m.get(id) : wait(s.get(id))); return y ? cleanYarn(y) : undefined; };
export function putYarn(y) { y.updatedAt = Date.now(); const clean = cleanYarn(y); return tx('yarns', 'readwrite', (s, m) => m ? m.set(clean.id, clean) : wait(s.put(clean))); }
export const deleteYarnRaw = id => tx('yarns', 'readwrite', (s, m) => m ? m.delete(id) : wait(s.delete(id)));
