// SAYAÇ MANTIĞI: ek sayaçlar, tekrar sayaçları, sıraya bağlı sayaçlar ve hatırlatmalar.
// Bu dosyada ekran kodu yok; sadece hesaplar var. Böylece test etmesi ve anlaması kolay.
import { uid } from './db.js';

/* ---------- Veri yapısı ----------
  Ek sayaç:
    { id, name, value, mode: 'free' | 'repeat', size, reps, goal, linked }
      mode 'free'   → serbest sayaç (0, 1, 2, 3 …), istenirse hedefi (goal) olur
      mode 'repeat' → 1'den size'a kadar sayar, sonra 1'e döner ve reps (tamamlanan tekrar) artar
      mode 'part'   → parça sayacı (ör. Kulak ×2): value = parçadaki sıra, reps = biten parça, size = kaç parça
      linked        → true ise ana sıra sayacı artınca o da artar
  Hatırlatma:
    { id, text, every, from, times }
      every → kaç sırada bir (ör. 6)
      from  → hangi sırada başlar (ör. 6)
      times → kaç kez (0 = sınırsız)
*/

export const newCounter = (f = {}) => ({ id: uid(), name: '', value: 0, mode: 'free', size: 4, reps: 0, goal: 0, linked: false, ...f });
export const newReminder = (f = {}) => ({ id: uid(), text: '', every: 6, from: 6, times: 0, ...f });

// Eski projelerde olmayan alanları ekler
export function normalize(p) {
  p.counters ||= [];
  p.reminders ||= [];
  p.counter.history ||= [];
  return p;
}

/* ---------- Sayacı bir adım ilerlet / geri al ---------- */
export function step(c, dir) {
  if (c.mode === 'repeat') {
    const size = Math.max(1, c.size || 1);
    if (dir > 0) {
      if (c.value >= size) { c.value = 1; c.reps++; } else c.value++;
    } else {
      if (c.value <= 1 && c.reps > 0) { c.value = size; c.reps--; } else c.value = Math.max(0, c.value - 1);
    }
  } else {
    c.value = Math.max(0, c.value + dir);
  }
}

// Parça bitti: sonraki parçaya geç (sıra sıfırlanır)
export function finishPart(c) { if (c.reps < c.size) { c.reps++; c.value = 0; } }
export const partsDone = c => c.mode === 'part' && c.reps >= c.size;

// Ekranda gösterilecek kısa açıklama: "3 / 8 · 2 repeats done"
export function counterLabel(c) {
  if (c.mode === 'part') return partsDone(c) ? `all ${c.size} pieces done` : `rows · piece ${c.reps + 1} of ${c.size}`;
  if (c.mode === 'repeat') return `of ${c.size} · ${c.reps} repeat${c.reps === 1 ? '' : 's'} done`;
  if (c.goal > 0) return `of ${c.goal}${c.value >= c.goal ? ' · done' : ''}`;
  return '';
}

/* ---------- Geri alma için anlık kopya ---------- */
// Ana sayaç + ilmek + tüm ek sayaçların değerleri
export function snapshot(p) {
  return { r: p.counter.rows, s: p.counter.stitches, c: Object.fromEntries(p.counters.map(c => [c.id, [c.value, c.reps]])) };
}
export function restore(p, snap) {
  if (Array.isArray(snap)) { [p.counter.rows, p.counter.stitches] = snap; return; }   // eski biçim
  p.counter.rows = snap.r; p.counter.stitches = snap.s;
  for (const c of p.counters) if (snap.c && snap.c[c.id]) [c.value, c.reps] = snap.c[c.id];
}

/* ---------- Hatırlatmalar ---------- */
// Bu sırada tetiklenen hatırlatmalar: [{ r, n, total }] (n = kaçıncı kez)
export function hitsAt(p, row) {
  const out = [];
  for (const r of p.reminders) {
    const every = Math.max(1, r.every | 0), from = Math.max(0, r.from | 0);
    if (row < from || (row - from) % every) continue;
    const n = (row - from) / every + 1;
    if (r.times > 0 && n > r.times) continue;
    out.push({ r, n, total: r.times || 0 });
  }
  return out;
}
// Bu sıradan sonraki ilk hatırlatma: { row, r } ya da null
export function nextAfter(p, row) {
  let best = null;
  for (const r of p.reminders) {
    const every = Math.max(1, r.every | 0), from = Math.max(0, r.from | 0);
    let next = row < from ? from : from + (Math.floor((row - from) / every) + 1) * every;
    const n = (next - from) / every + 1;
    if (r.times > 0 && n > r.times) continue;
    if (!best || next < best.row) best = { row: next, r };
  }
  return best;
}
// "Every 6 rows from row 6 · 8 times"
export function reminderRule(r) {
  return `Every ${r.every} row${r.every == 1 ? '' : 's'} from row ${r.from}${r.times > 0 ? ` · ${r.times} times` : ''}`;
}
