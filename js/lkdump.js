// VERİ TAŞIMA YARDIMCISI (1.3.1)
// Android uygulamasının web adresi GitHub'dan Cloudflare'e taşındı. Tarayıcı verileri adrese bağlıdır:
// eski adresteki projeler, fotoğraflar ve ayarlar yeni adreste görünmez. Bu dosya verileri satır satır
// yazıya çevirir (dökme) ve geri yükler. Telefonun kendi tarafı parçaları bir dosyada saklar.
//
// Biçim: her satır bir JSON kaydı.
//   {"k":"meta","v":1,"db":"loopkeeper-studio","stores":[...],"ls":{...}}
//   {"k":"rec","s":"projects","v":{...}}         (fotoğraf/dosya gibi ikili veriler base64 olarak)
//   {"k":"end","n":123}                           (kayıt sayısı; eksik taşımayı fark etmek için)

export const DB_NAME = 'loopkeeper-studio';
const CHUNK = 512 * 1024;

const wait = req => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });

function b64(blob) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => { const s = String(r.result); res(s.slice(s.indexOf(',') + 1)); };
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });
}

function fromB64(data, type) {
  const bin = atob(data);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Blob([u], { type: type || '' });
}

// Değerin içindeki Blob/File/ArrayBuffer'ları yazıya çevirir
async function encode(v) {
  if (v instanceof Blob) {
    const o = { __lkblob: 1, type: v.type || '', b64: await b64(v) };
    if (typeof File !== 'undefined' && v instanceof File) { o.name = v.name; o.lastModified = v.lastModified; }
    return o;
  }
  if (v instanceof ArrayBuffer) return { __lkbuf: 1, b64: await b64(new Blob([v])) };
  if (ArrayBuffer.isView(v)) return { __lkbuf: 1, view: v.constructor.name, b64: await b64(new Blob([v])) };
  if (v instanceof Date) return { __lkdate: v.getTime() };
  if (Array.isArray(v)) { const out = []; for (const x of v) out.push(await encode(x)); return out; }
  if (v && typeof v === 'object') { const out = {}; for (const k of Object.keys(v)) out[k] = await encode(v[k]); return out; }
  return v;
}

async function decode(v) {
  if (Array.isArray(v)) { const out = []; for (const x of v) out.push(await decode(x)); return out; }
  if (v && typeof v === 'object') {
    if (v.__lkblob === 1) {
      const b = fromB64(v.b64, v.type);
      if (v.name != null && typeof File !== 'undefined') return new File([b], v.name, { type: v.type, lastModified: v.lastModified || Date.now() });
      return b;
    }
    if (v.__lkbuf === 1) {
      const buf = await fromB64(v.b64).arrayBuffer();
      const C = v.view && globalThis[v.view];
      return C && C.BYTES_PER_ELEMENT ? new C(buf) : buf;
    }
    if ('__lkdate' in v && Object.keys(v).length === 1) return new Date(v.__lkdate);
    const out = {}; for (const k of Object.keys(v)) out[k] = await decode(v[k]); return out;
  }
  return v;
}

/** Bu adresteki veritabanını ve ayarları satır satır döker. write(parça) her ~512 KB'da çağrılır. */
export async function dump(write) {
  let buf = '';
  let n = 0;
  const flush = async (force) => {
    while (buf.length >= CHUNK || (force && buf.length)) {
      const part = buf.slice(0, CHUNK);
      buf = buf.slice(part.length);
      await write(part);
    }
  };
  const line = async obj => { buf += JSON.stringify(obj) + '\n'; await flush(false); };

  const ls = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('lks-')) ls[k] = localStorage.getItem(k);
    }
  } catch (e) {}

  // Veritabanı yoksa oluşturmadan kontrol et (boş bir veritabanı açıp bırakmamak için)
  let exists = true;
  try { if (indexedDB.databases) exists = (await indexedDB.databases()).some(d => d.name === DB_NAME); } catch (e) {}
  let db = null;
  if (exists) db = await wait(indexedDB.open(DB_NAME));
  const stores = db ? [...db.objectStoreNames] : [];
  await line({ k: 'meta', v: 1, db: DB_NAME, stores, ls });
  try {
    for (const s of stores) {
      const keys = await wait(db.transaction(s, 'readonly').objectStore(s).getAllKeys());
      // Kayıtları tek tek oku: büyük fotoğrafların hepsi aynı anda belleğe dolmasın
      for (const key of keys) {
        const rec = await wait(db.transaction(s, 'readonly').objectStore(s).get(key));
        if (rec === undefined) continue;
        await line({ k: 'rec', s, v: await encode(rec) });
        n++;
      }
    }
  } finally { if (db) db.close(); }
  await line({ k: 'end', n });
  await flush(true);
  return { records: n, prefs: Object.keys(ls).length };
}

/** Dökülen veriyi bu adrese geri yükler. read(i) i. parçayı ya da bitince null döndürür. openDb hazır veritabanını verir. */
export async function restore(read, openDb) {
  const db = await openDb();
  if (!db) throw new Error('no-db');
  let rest = '';
  let meta = null, end = null, n = 0;
  const apply = async raw => {
    if (!raw) return;
    const o = JSON.parse(raw);
    if (o.k === 'meta') { meta = o; return; }
    if (o.k === 'end') { end = o; return; }
    if (o.k !== 'rec' || !db.objectStoreNames.contains(o.s)) return;
    const val = await decode(o.v);
    const t = db.transaction(o.s, 'readwrite');
    t.objectStore(o.s).put(val);
    await new Promise((res, rej) => { t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
    n++;
  };
  for (let i = 0; ; i++) {
    const part = await read(i);
    if (part == null) break;
    rest += part;
    let at;
    while ((at = rest.indexOf('\n')) >= 0) {
      const raw = rest.slice(0, at);
      rest = rest.slice(at + 1);
      await apply(raw);
    }
  }
  await apply(rest.trim());
  if (!meta || !end) throw new Error('incomplete');
  if (end.n !== n) throw new Error(`count ${n}/${end.n}`);
  // Ayarlar en sonda: veriler tam gelmeden "taşındı" görünmesin
  for (const [k, v] of Object.entries(meta.ls || {})) { try { localStorage.setItem(k, v); } catch (e) {} }
  return { records: n, prefs: Object.keys(meta.ls || {}).length };
}
