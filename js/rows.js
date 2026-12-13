// SIRA İLERLETME: "+ Row" ve "−1" butonlarının ortak mantığı.
// Sayaç ekranı, ana sayfa ve kalıp okuyucu aynı fonksiyonu kullanır; böylece
// bağlı sayaçlar, geri alma kaydı, günlük aktivite ve hatırlatmalar her yerde aynı çalışır.
import { normalize, step, snapshot, hitsAt } from './counters.js';
import { logActivity } from './stats.js';
import { touch } from './model.js';

// dir: +1 ya da −1. Dönüş: { hits: bu sıradaki hatırlatmalar, started: proje yeni mi başladı }
export function advanceRows(p, dir) {
  normalize(p);
  const c = p.counter;
  if (dir < 0 && c.rows === 0) return { hits: [], started: false };
  c.history.push(snapshot(p)); if (c.history.length > 100) c.history.shift();
  c.rows = Math.max(0, c.rows + dir);
  if (dir > 0) c.stitches = 0;
  for (const k of p.counters) if (k.linked) step(k, dir);
  logActivity(p, { rows: dir });
  const started = touch(p);
  return { hits: dir > 0 ? hitsAt(p, c.rows) : [], started };
}
