import { fmtPct } from './i18n.js';
// İSTATİSTİK MOTORU: günlük aktivite kaydı, haftalık toplamlar ve seri (streak).
// Her projede p.log = { 'YYYY-MM-DD': { r: sıra sayısı, m: milisaniye } } tutulur.

// Yerel tarih → 'YYYY-MM-DD'
export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
// Bugünden geriye n günün anahtarları (en eskiden bugüne)
export function lastDays(n, end = new Date()) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) { const d = new Date(end); d.setDate(d.getDate() - i); out.push(dayKey(d)); }
  return out;
}

// Projeye aktivite yazar (sıra ve/veya süre). Negatif sıra (geri alma) sıfırın altına inmez.
export function logActivity(p, { rows = 0, ms = 0 } = {}, key = dayKey()) {
  p.log ||= {};
  const e = p.log[key] || { r: 0, m: 0 };
  e.r = Math.max(0, e.r + rows);
  e.m = Math.max(0, e.m + ms);
  p.log[key] = e;
}

// Tüm projelerin belirli günlerdeki toplamı: [{ key, r, m }]
export function totalsByDay(projects, keys) {
  return keys.map(key => projects.reduce((acc, p) => {
    const e = p.log?.[key]; if (e) { acc.r += e.r; acc.m += e.m; }
    return acc;
  }, { key, r: 0, m: 0 }));
}

const sum = (arr, f) => arr.reduce((s, x) => s + x[f], 0);

// Bu hafta (son 7 gün) ve önceki 7 gün
export function weekSummary(projects) {
  const days = lastDays(14);
  const t = totalsByDay(projects, days);
  const prev = t.slice(0, 7), cur = t.slice(7);
  return {
    days: cur,
    rows: sum(cur, 'r'), ms: sum(cur, 'm'),
    prevRows: sum(prev, 'r'), prevMs: sum(prev, 'm'),
    activeDays: cur.filter(d => d.r > 0 || d.m > 0).length
  };
}

// Seri: bugünden (bugün henüz çalışılmadıysa dünden) geriye kesintisiz çalışılan gün sayısı
export function streak(projects) {
  const active = new Set();
  for (const p of projects) for (const [k, e] of Object.entries(p.log || {})) if (e.r > 0 || e.m > 0) active.add(k);
  const d = new Date();
  if (!active.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (active.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// Yüzde değişim metni: "+24%" / "−10%" / "" (karşılaştırma yoksa)
export function delta(cur, prev) {
  if (!prev) return cur ? 'New' : '';
  const pct = Math.round((cur - prev) / prev * 100);
  return fmtPct(pct, true);
}

/* ---------- İstatistik sayfası için ek hesaplar ---------- */
// Tüm aktif günler kümesi
function activeSet(projects) {
  const s = new Set();
  for (const p of projects) for (const [k, e] of Object.entries(p.log || {})) if (e.r > 0 || e.m > 0) s.add(k);
  return s;
}
// En uzun seri
export function longestStreak(projects) {
  const days = [...activeSet(projects)].sort();
  let best = 0, run = 0, prev = null;
  for (const k of days) {
    const [y, m, d] = k.split('-').map(Number);
    const t = new Date(y, m - 1, d).getTime();
    run = prev !== null && Math.round((t - prev) / 86400000) === 1 ? run + 1 : 1;
    best = Math.max(best, run); prev = t;
  }
  return best;
}
// Belirli günlerde proje bazında toplamlar (çoktan aza)
export function byProject(projects, keys) {
  const set = new Set(keys);
  return projects.map(p => {
    let r = 0, m = 0;
    for (const [k, e] of Object.entries(p.log || {})) if (set.has(k)) { r += e.r; m += e.m; }
    return { p, r, m };
  }).filter(x => x.r || x.m).sort((a, b) => b.m - a.m || b.r - a.r);
}
// Ay anahtarları: son n ay 'YYYY-MM'
export function lastMonths(n) {
  const out = [], d = new Date(); d.setDate(1);
  for (let i = n - 1; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`); }
  return out;
}
export function totalsByMonth(projects, months) {
  return months.map(mk => projects.reduce((acc, p) => {
    for (const [k, e] of Object.entries(p.log || {})) if (k.startsWith(mk)) { acc.r += e.r; acc.m += e.m; }
    return acc;
  }, { key: mk, r: 0, m: 0 }));
}
// Isı haritası: son `weeks` hafta, Pazartesi başlangıçlı sütunlar → [[{key, r, m, future}] x7] x weeks
export function heatmap(projects, weeks = 12) {
  const totals = new Map();
  for (const p of projects) for (const [k, e] of Object.entries(p.log || {})) {
    const t = totals.get(k) || { r: 0, m: 0 }; t.r += e.r; t.m += e.m; totals.set(k, t);
  }
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const dow = (today.getDay() + 6) % 7;                 // Pazartesi = 0
  const start = new Date(today); start.setDate(today.getDate() - dow - (weeks - 1) * 7);
  const cols = [];
  for (let w = 0; w < weeks; w++) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const x = new Date(start); x.setDate(start.getDate() + w * 7 + d);
      const key = dayKey(x), t = totals.get(key) || { r: 0, m: 0 };
      col.push({ key, ...t, future: x > today });
    }
    cols.push(col);
  }
  return cols;
}

// BİTİŞ TAHMİNİ: son 14 günün hızıyla hedefe ne zaman ulaşılır; teslim tarihi varsa günde kaç sıra gerekir.
// Dönüş: null (hedef yok/bitti) ya da { finish: Date|null, perDay: sayı|null, due: Date|null }
export function forecast(p, now = new Date()) {
  const c = p.counter || {}; const goal = c.goal || 0, rows = c.rows || 0;
  if (!goal || rows >= goal || p.status === 'done') return null;
  const remaining = goal - rows;
  const keys = lastDays(14, now);
  const recent = keys.map(k => p.log?.[k]?.r || 0);
  const active = recent.filter(r => r > 0).length;
  const total = recent.reduce((a, b) => a + b, 0);
  let finish = null;
  if (active >= 2 && total > 0) {
    const perCal = total / 14;                       // takvim günü başına (ara verilen günler dahil)
    const d = new Date(now); d.setDate(d.getDate() + Math.ceil(remaining / perCal)); finish = d;
  }
  let perDay = null, due = null;
  if (p.dueDate) {
    due = new Date(p.dueDate + 'T23:59:59');
    const daysLeft = Math.ceil((due - now) / 864e5);
    if (daysLeft >= 1) perDay = Math.ceil(remaining / daysLeft);
  }
  if (!finish && !perDay) return null;
  return { finish, perDay, due, late: !!(finish && due && finish > due) };
}
