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
  return (pct >= 0 ? '+' : '−') + Math.abs(pct) + '%';
}
