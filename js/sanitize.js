// VERİ TEMİZLEME: Telefona kaydedilen ya da yedekten gelen her kaydı güvenli biçime sokar.
// Amaç: bozuk veya kötü niyetli bir yedek dosyası uygulamayı bozamasın, ekrana kod sokamasın.
// Her alanın türü, uzunluğu ve izin verilen değerleri burada zorlanır.

const str = (v, max) => (typeof v === 'string' ? v : v == null ? '' : String(v)).slice(0, max);
const num = (v, min, max, def = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def; };
const int = (v, min, max, def = 0) => Math.round(num(v, min, max, def));
const bool = v => v === true;
const oneOf = (v, list, def) => (list.includes(v) ? v : def);
const ID = /^[A-Za-z0-9_-]{1,48}$/;
export const isId = v => typeof v === 'string' && ID.test(v);
const idOr = (v, make) => (isId(v) ? v : make());
const idOrNull = v => (isId(v) ? v : null);
const ids = (arr, max) => (Array.isArray(arr) ? arr.filter(isId).slice(0, max) : []);
const date = v => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
const time = v => (v == null ? null : num(v, 0, 8.64e15, null));
const hex = (v, def) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : def);
const list = (arr, max, fn) => (Array.isArray(arr) ? arr.slice(0, max).map(fn).filter(Boolean) : []);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function log(o) {
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const [k, e] of Object.entries(o).slice(-4000)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !e || typeof e !== 'object') continue;
    out[k] = { r: int(e.r, 0, 1e6), m: num(e.m, 0, 8.64e7) };
  }
  return out;
}

function snapshot(h) {
  if (Array.isArray(h)) return [int(h[0], 0, 1e6), int(h[1], 0, 1e6)];
  if (!h || typeof h !== 'object') return null;
  const c = {};
  if (h.c && typeof h.c === 'object') for (const [k, v] of Object.entries(h.c).slice(0, 60)) if (isId(k) && Array.isArray(v)) c[k] = [int(v[0], 0, 1e6), int(v[1], 0, 1e6)];
  return { r: int(h.r, 0, 1e6), s: int(h.s, 0, 1e6), c };
}

export function cleanProject(p) {
  if (!p || typeof p !== 'object') return null;
  const c = p.counter || {};
  return {
    id: idOr(p.id, newId),
    name: str(p.name, 60) || 'Untitled project',
    craft: oneOf(p.craft, ['crochet', 'knit'], 'crochet'),
    status: oneOf(p.status, ['active', 'planned', 'paused', 'done'], 'planned'),
    tool: str(p.tool, 40), yarn: str(p.yarn, 80), pattern: str(p.pattern, 120),
    tags: list(p.tags, 12, t => str(t, 30).trim()),
    color: oneOf(p.color, ['', 'coral', 'rose', 'plum', 'blue', 'teal', 'sage', 'sun', 'clay'], ''),
    startDate: date(p.startDate), dueDate: date(p.dueDate), finishDate: date(p.finishDate),
    notes: str(p.notes, 20000),
    coverId: idOrNull(p.coverId), photoIds: ids(p.photoIds, 500),
    counter: {
      rows: int(c.rows, 0, 1e6), stitches: int(c.stitches, 0, 1e6), goal: int(c.goal, 0, 99999),
      history: list(c.history, 100, snapshot)
    },
    counters: list(p.counters, 50, k => k && typeof k === 'object' && {
      id: idOr(k.id, newId), name: str(k.name, 40) || 'Counter', value: int(k.value, 0, 1e6),
      mode: oneOf(k.mode, ['free', 'repeat', 'part'], 'free'), size: int(k.size, 1, 999, 4), reps: int(k.reps, 0, 1e6),
      goal: int(k.goal, 0, 99999), linked: bool(k.linked)
    }),
    reminders: list(p.reminders, 50, r => r && typeof r === 'object' && {
      id: idOr(r.id, newId), text: str(r.text, 60) || 'Reminder', every: int(r.every, 1, 9999, 6), from: int(r.from, 0, 99999), times: int(r.times, 0, 9999)
    }),
    patterns: list(p.patterns, 50, m => m && typeof m === 'object' && isId(m.id) && {
      id: m.id, name: str(m.name, 60) || 'Pattern', type: oneOf(m.type, ['pdf', 'image'], 'pdf'),
      pages: int(m.pages, 1, 2000, 1), ratio: num(m.ratio, .1, 10, 1.414),
      ruler: { page: int(m.ruler?.page, 1, 2000, 1), y: num(m.ruler?.y, 0, 1, .1), size: oneOf(m.ruler?.size, ['s', 'm', 'l'], 'm'), on: m.ruler?.on !== false },
      markers: list(m.markers, 200, k => k && typeof k === 'object' && { id: idOr(k.id, newId), page: int(k.page, 1, 2000, 1), x: num(k.x, 0, 1, .5), y: num(k.y, 0, 1, .5), text: str(k.text, 300) }),
      drawings: list(m.drawings, 600, s => s && typeof s === 'object' && Array.isArray(s.pts) && {
        id: idOr(s.id, newId), page: int(s.page, 1, 2000, 1), tool: oneOf(s.tool, ['pen', 'hl'], 'pen'),
        color: /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : '#e5484d',
        pts: s.pts.slice(0, 3000).map(v => num(v, 0, 1, 0)).slice(0, s.pts.length - (s.pts.length % 2))
      }),
      key: m.key && typeof m.key === 'object' ? { page: int(m.key.page, 1, 2000, 1), y: num(m.key.y, 0, 1, 0), h: num(m.key.h, .01, 1, .1), open: m.key.open !== false } : null,
      zoom: oneOf(m.zoom, [1, 1.4, 2, 3], 1), col: { x: num(m.col?.x, 0, 1, .5), on: bool(m.col?.on) }, follow: m.follow !== false, addedAt: time(m.addedAt) ?? Date.now(), sample: bool(m.sample)
    }),
    timeSpent: num(p.timeSpent, 0, 1e12), timerStart: time(p.timerStart),
    createdAt: time(p.createdAt) ?? Date.now(), updatedAt: time(p.updatedAt) ?? Date.now(), lastWorkedAt: time(p.lastWorkedAt),
    log: log(p.log),
    sample: bool(p.sample),
    // Yazılı kalıp (adım adım) ve kalıp bağlantıları
    written: p.written && typeof p.written === 'object' && Array.isArray(p.written.steps) && p.written.steps.length ? {
      name: str(p.written.name, 80) || 'Written pattern', text: str(p.written.text, 200000),
      steps: p.written.steps.slice(0, 2000).map(x => str(x, 600)).filter(Boolean),
      at: int(p.written.at, 0, 2000), rows: p.written.rows !== false
    } : undefined,
    links: list(p.links, 30, l => l && typeof l === 'object' && /^https?:\/\//i.test(String(l.url || '')) && {
      id: idOr(l.id, newId), url: str(l.url, 2000), name: str(l.name, 80), addedAt: time(l.addedAt) ?? Date.now()
    }),
    yarnCheck: p.yarnCheck && typeof p.yarnCheck === 'object'
      ? Object.fromEntries(['w1', 'r1', 'w2', 'r2', 'tot', 'spare', 'ball'].map(k => [k, Number.isFinite(Number(p.yarnCheck[k])) && p.yarnCheck[k] !== null && p.yarnCheck[k] !== '' ? num(p.yarnCheck[k], 0, 1e6) : null]))
      : undefined
  };
}

export function cleanYarn(y) {
  if (!y || typeof y !== 'object') return null;
  return {
    id: idOr(y.id, newId),
    brand: str(y.brand, 40), name: str(y.name, 50), colorName: str(y.colorName, 40), color: hex(y.color, '#e8743b'),
    weight: oneOf(y.weight, ['lace', 'fingering', 'sport', 'dk', 'worsted', 'aran', 'bulky', 'superbulky'], 'worsted'),
    fiber: str(y.fiber, 60), dyeLot: str(y.dyeLot, 30),
    skeins: num(y.skeins, 0, 9999), metersPerSkein: num(y.metersPerSkein, 0, 1e5), gramsPerSkein: num(y.gramsPerSkein, 0, 1e4),
    location: str(y.location, 60), notes: str(y.notes, 2000), photoId: idOrNull(y.photoId),
    allocations: list(y.allocations, 100, a => a && isId(a.projectId) && { projectId: a.projectId, skeins: num(a.skeins, 0, 9999) }),
    createdAt: time(y.createdAt) ?? Date.now(), updatedAt: time(y.updatedAt) ?? Date.now(), sample: bool(y.sample)
  };
}

// Yedekteki görsel/dosya verisi: sadece "data:" adresleri ve izin verilen türler kabul edilir.
// (Böylece bir yedek dosyası uygulamayı başka bir internet adresine istek atmaya zorlayamaz.)
export function isDataUrl(v, kinds) {
  if (typeof v !== 'string' || v.length > 80 * 1024 * 1024) return false;
  const m = /^data:([a-z]+\/[a-z0-9.+-]+);base64,/i.exec(v.slice(0, 64));
  return !!m && kinds.includes(m[1].toLowerCase());
}
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const PATTERN_TYPES = [...IMAGE_TYPES, 'application/pdf'];
export const ownerOk = v => isId(v) || (typeof v === 'string' && v.startsWith('yarn:') && isId(v.slice(5)));
