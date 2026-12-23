// VERİ MODELİ: Bir projenin hangi bilgileri tuttuğu ve bu bilgilerle yapılan hesaplar.
import { uid, putProject, allProjects, prefs } from './db.js';
import { today } from './ui.js';
import { newCounter, newReminder } from './counters.js';

// Yeni boş proje
export function newProject(fields = {}) {
  return {
    id: uid(),
    name: '', craft: 'crochet', status: 'planned',
    tool: '', yarn: '', pattern: '', tags: [],
    startDate: '', dueDate: '', finishDate: '',
    notes: '',
    coverId: null, photoIds: [],
    counter: { rows: 0, stitches: 0, goal: 0, history: [] },
    counters: [], reminders: [],
    timeSpent: 0, timerStart: null,
    createdAt: Date.now(), updatedAt: Date.now(), lastWorkedAt: null,
    ...fields
  };
}

// Toplam çalışma süresi (sayaç çalışıyorsa şu ana kadarki kısmı da ekler)
export const totalTime = p => p.timeSpent + (p.timerStart ? Date.now() - p.timerStart : 0);

// Hedefe göre ilerleme yüzdesi (hedef yoksa null)
export const progress = p => p.counter.goal > 0 ? Math.min(100, Math.round(p.counter.rows / p.counter.goal * 100)) : null;

// Projede çalışıldığını kaydeder; "Planned" ise otomatik "In progress" yapar
export function touch(p) {
  p.lastWorkedAt = Date.now();
  if (p.status === 'planned') { p.status = 'active'; if (!p.startDate) p.startDate = today(); return true; }
  return false;
}

// İlk sürümden (basit sayaç) gelen verileri yeni veritabanına taşır — bir kez çalışır
export async function migrateV1() {
  if (prefs.get('migrated-v1', false)) return;
  let old = null;
  try { old = JSON.parse(localStorage.getItem('loopkeeper-v1')); } catch (e) {}
  const existing = await allProjects();
  if (old?.projects?.length && !existing.length) {
    for (const o of old.projects) {
      await putProject(newProject({
        name: o.name || 'My project', notes: o.notes || '',
        status: o.rows > 0 ? 'active' : 'planned',
        counter: { rows: o.rows || 0, stitches: o.stitches || 0, goal: o.goal || 0, history: [] },
        lastWorkedAt: o.rows > 0 ? Date.now() : null
      }));
    }
  }
  prefs.set('migrated-v1', true);
}

const futureDay = n => daysAgo(-n);
// n gün önceki yerel tarih (YYYY-MM-DD)
function daysAgo(n) {
  const d = new Date(Date.now() - n * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
// Bitmiş örnek proje (örgü hırka)
const cardigan = () => newProject({ name: 'Cable-knit cardigan', craft: 'knit', status: 'done', tool: '6 mm needles', yarn: 'Wool blend, aran weight, 9 skeins',
  pattern: 'Oversized cable cardigan', tags: ['cardigan'], sample: true, startDate: daysAgo(64), finishDate: daysAgo(9),
  notes: 'Sample project. Cable cross every 8th row.\nAdded 2 cm to the sleeves.',
  counter: { rows: 132, stitches: 0, goal: 132, history: [] }, timeSpent: 41 * 3600000,
  createdAt: Date.now() - 64 * 86400000, lastWorkedAt: Date.now() - 9 * 86400000 });

// İlk açılışta, hiç proje yoksa gösterilecek örnek projeler
export async function seedIfEmpty() {
  if (prefs.get('seeded', false)) return;
  prefs.set('seeded', true);
  if ((await allProjects()).length) return;
  const day = 86400000;
  const samples = [
    newProject({ name: 'Granny square blanket', craft: 'crochet', status: 'active', tool: '5 mm hook', yarn: 'Chunky acrylic, 6 colours',
      tags: ['blanket'], sample: true, startDate: today(), notes: 'Sample project. Change colour every 4 rows.\nJoin squares with slip stitch.',
      counter: { rows: 18, stitches: 0, goal: 48, history: [] }, timeSpent: 3.5 * 3600000, lastWorkedAt: Date.now() - 2 * 3600000 }),
    newProject({ name: 'Ribbed beanie', craft: 'knit', status: 'paused', tool: '4.5 mm circular', yarn: 'Merino DK, 1 skein',
      tags: ['hat'], sample: true, notes: 'Sample project. 2x2 rib for 12 cm, then stockinette.',
      counter: { rows: 34, stitches: 0, goal: 70, history: [] }, timeSpent: 2 * 3600000, lastWorkedAt: Date.now() - 6 * day }),
    newProject({ name: 'Amigurumi bunny', craft: 'crochet', status: 'planned', tool: '3 mm hook', yarn: 'Cotton 4-ply, white and pink',
      tags: ['toy'], sample: true, notes: 'Sample project. Work in continuous rounds. Mark the first stitch.', createdAt: Date.now() - 9 * day })
  ];
  samples.push(cardigan());
  for (const s of samples) await putProject(s);
  prefs.set('sample-cardigan', true);
}

// Daha önce örnekleri almış kullanıcılara bitmiş örnek projeyi de ekler (bir kez)
export async function addCardiganSample() {
  if (prefs.get('sample-cardigan', false)) return;
  prefs.set('sample-cardigan', true);
  const all = await allProjects();
  if (all.some(p => p.sample) && !all.some(p => p.name === 'Cable-knit cardigan')) await putProject(cardigan());
}

// Örnek projelere gerçek fotoğraflar ekler (samples/ klasöründen) — bir kez çalışır.
// Kullanıcı örnek projeyi silmiş ya da kendi fotoğrafını eklemişse dokunmaz.
const SAMPLE_PHOTOS = {
  'Granny square blanket': ['granny-1', 'granny-2', 'granny-3'],
  'Ribbed beanie': ['beanie-1'],
  'Amigurumi bunny': ['bunny-1', 'bunny-2', 'bunny-3'],
  'Cable-knit cardigan': ['cardigan-1', 'cardigan-2']
};
export async function attachSamplePhotos() {
  if (prefs.get('sample-photos-v2', false)) return false;
  const { addPhoto } = await import('./db.js');
  let changed = false;
  try {
    for (const p of await allProjects()) {
      const files = SAMPLE_PHOTOS[p.name];
      if (!files || !p.sample || p.photoIds.length) continue;
      for (const f of files) {
        const res = await fetch(`samples/${f}.jpg`);
        if (!res.ok) throw new Error('offline');
        const ph = await addPhoto(p.id, await res.blob());
        p.photoIds.push(ph.id);
      }
      p.coverId = p.photoIds[0];
      await putProject(p);
      changed = true;
    }
    prefs.set('sample-photos-v2', true);
  } catch (e) { /* internet yoksa bir dahaki açılışta tekrar dener */ }
  return changed;
}

// Örnek projelere ek sayaç ve hatırlatma örnekleri ekler (bir kez)
const SAMPLE_COUNTERS = {
  'Granny square blanket': () => ({
    counters: [newCounter({ name: 'Colour stripe', mode: 'repeat', size: 4, value: 2, reps: 4, linked: true }),
               newCounter({ name: 'Squares joined', goal: 24, value: 9 })],
    reminders: [newReminder({ text: 'Change colour', every: 4, from: 4 })]
  }),
  'Ribbed beanie': () => ({
    counters: [newCounter({ name: 'Rib pattern (2x2)', mode: 'repeat', size: 2, value: 2, reps: 16, linked: true })],
    reminders: [newReminder({ text: 'Crown decrease round', every: 2, from: 56, times: 7 })]
  }),
  'Amigurumi bunny': () => ({
    counters: [newCounter({ name: 'Ears made', goal: 2 }), newCounter({ name: 'Arms made', goal: 2 })],
    reminders: [newReminder({ text: 'Increase 6 sts evenly', every: 1, from: 1, times: 6 })]
  })
};
export async function addSampleCounters() {
  if (prefs.get('sample-counters-v1', false)) return;
  prefs.set('sample-counters-v1', true);
  for (const p of await allProjects()) {
    const make = SAMPLE_COUNTERS[p.name];
    if (!make || !p.sample || p.counters?.length || p.reminders?.length) continue;
    Object.assign(p, make());
    await putProject(p);
  }
}

// Örnek projelere geçmiş aktivite ekler, böylece ana ekrandaki grafik ilk açılışta boş görünmez (bir kez)
export async function addSampleHistory() {
  if (prefs.get('sample-log-v1', false)) return;
  prefs.set('sample-log-v1', true);
  const { lastDays } = await import('./stats.js');
  const days = lastDays(28);
  let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const plan = { 'Granny square blanket': [0, 0.8], 'Ribbed beanie': [6, 0.5], 'Cable-knit cardigan': [9, 0.7] };
  for (const p of await allProjects()) {
    const cfg = plan[p.name];
    if (!cfg || !p.sample || (p.log && Object.keys(p.log).length)) continue;
    const [stopDaysAgo, chance] = cfg;
    p.log = {};
    days.forEach((k, i) => {
      const ago = days.length - 1 - i;
      if (ago < stopDaysAgo || (ago === 0) || rnd() > chance) return;
      const recent = ago < 7;   // bu hafta biraz daha yoğun olsun
      p.log[k] = { r: (recent ? 4 : 1) + Math.floor(rnd() * (recent ? 6 : 4)), m: ((recent ? 40 : 10) + Math.floor(rnd() * (recent ? 60 : 20))) * 60000 };
    });
    if (p.name === 'Granny square blanket' && !p.dueDate) p.dueDate = futureDay(24);
    await putProject(p);
  }
  // Planlanan örnek projeye de yakın bir teslim tarihi
  for (const p of await allProjects()) {
    if (p.name === 'Amigurumi bunny' && p.sample && !p.dueDate) { p.dueDate = futureDay(12); await putProject(p); }
  }
}

// Eski sürümlerde örnek projeler "sample" etiketiyle işaretleniyordu. Kullanıcı bu etiketi
// kendi projesine yazarak ücretsiz sınırı aşabiliyordu. Artık gizli bir alan (p.sample) kullanılıyor.
const SAMPLE_NAMES = ['Granny square blanket', 'Ribbed beanie', 'Amigurumi bunny', 'Cable-knit cardigan'];
export async function migrateSampleFlag() {
  if (prefs.get('sample-flag-v1', false)) return;
  for (const p of await allProjects()) {
    if (!(p.tags || []).includes('sample')) continue;
    if (SAMPLE_NAMES.includes(p.name)) p.sample = true;
    p.tags = p.tags.filter(t => t !== 'sample');
    for (const m of p.patterns || []) if (m.name === 'Classic Granny Square' && p.sample) m.sample = true;
    await putProject(p);
  }
  prefs.set('sample-flag-v1', true);
}

// "Örnek projeyle dene": boş başlangıçta kullanıcı isterse tek bir örnek proje ekler.
// Sayaçlar sıfırdan başlar; fotoğraflar ve kalıp internet varsa eklenir. Kullanıcı istediği zaman silebilir.
export async function addTrySample() {
  const existing = (await allProjects()).find(p => p.sample && p.name === 'Granny square blanket');
  if (existing) return existing.id;
  const p = newProject({ name: 'Granny square blanket', craft: 'crochet', status: 'active', tool: '5 mm hook', yarn: 'Chunky acrylic, 6 colours',
    tags: ['blanket'], sample: true, startDate: today(), notes: 'Sample project. Change colour every 4 rows.\nJoin squares with slip stitch.',
    counter: { rows: 0, stitches: 0, goal: 48, history: [] } });
  p.counters = [newCounter({ name: 'Colour stripe', mode: 'repeat', size: 4, value: 0, reps: 0, linked: true }), newCounter({ name: 'Squares joined', goal: 24, value: 0 })];
  p.reminders = [newReminder({ text: 'Change colour', every: 4, from: 4 })];
  await putProject(p);
  try {
    const { addPhoto } = await import('./db.js');
    for (const f of SAMPLE_PHOTOS['Granny square blanket'] || []) {
      const res = await fetch(`samples/${f}.jpg`); if (!res.ok) throw new Error('offline');
      const ph = await addPhoto(p.id, await res.blob(), true); p.photoIds.push(ph.id);
    }
    p.coverId = p.photoIds[0]; await putProject(p);
    prefs.set('sample-pattern-v1', false);
    const { addSamplePattern } = await import('./patterns.js'); await addSamplePattern();
  } catch (e) { /* internet yoksa örnek fotoğrafsız kalır */ }
  return p.id;
}
