// GÖRSEL EFEKTLER: hafif konfeti ve "zıplama" animasyonları.
// Yalnızca transform/opacity kullanılır (telefonun ekran kartı çizer, ana iş parçacığı yorulmaz).
// Telefonda "animasyonları azalt" açıksa hiçbiri çalışmaz.
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const COLORS = ['#ff7a59', '#ffc857', '#7fc8a9', '#8ab6ff', '#c792ea', '#ff9ec4'];

// Proje renkleri: anahtar → görünen renk (açık/koyu temada okunur orta tonlar)
export const PROJECT_COLORS = { coral: '#ef5a3c', rose: '#e0527a', plum: '#9b5de5', blue: '#3a86e0', teal: '#1f9e93', sage: '#3f9e5a', sun: '#e8a317', clay: '#b06a43' };
export const pcClass = p => (p && p.color && PROJECT_COLORS[p.color] ? 'pc-' + p.color : '');

// Bir öğeyi kısa süre canlandırır (sınıfı yeniden başlatarak)
export function pop(el, cls = 'bump') {
  if (!el || reduce.matches) return;
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
}

// Konfeti: bir öğenin ortasından (ya da ekranın üstünden) renkli parçalar saçılır
export function confetti(from, { count = 28, spread = 1 } = {}) {
  if (reduce.matches) return;
  let x = innerWidth / 2, y = innerHeight * .35;
  if (from && from.getBoundingClientRect) { const r = from.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
  const box = document.createElement('div');
  box.className = 'fx-confetti'; box.setAttribute('aria-hidden', 'true');
  let html = '';
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + Math.random() * .5;
    const d = (90 + Math.random() * 120) * spread;
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d * .8 - 60 * spread;
    const s = 6 + Math.random() * 6, rot = Math.round(Math.random() * 720 - 360);
    html += `<i style="left:${x}px;top:${y}px;width:${s}px;height:${s * (Math.random() < .5 ? 1 : .45)}px;background:${COLORS[i % COLORS.length]};` +
      `--dx:${dx.toFixed(0)}px;--dy:${dy.toFixed(0)}px;--r:${rot}deg;animation-delay:${(Math.random() * 60).toFixed(0)}ms;border-radius:${i % 3 ? 2 : 50}px"></i>`;
  }
  box.innerHTML = html;
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 1500);
}
