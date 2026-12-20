// Parmakla sağa/sola kaydırınca bölümler (ve proje sekmeleri) arasında geçiş
const SECTIONS = ['home', 'projects', 'stash', 'tools', 'stats'];
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

// Bulunulan yere göre komşu hedefler: { prev, next, el }
function targets() {
  const parts = (location.hash || '#/home').split('/');
  const a = parts[1] || 'home';
  if (parts.length <= 2 && SECTIONS.includes(a)) {
    const i = SECTIONS.indexOf(a);
    const go = k => k && (() => { location.hash = '#/' + k; });
    return { prev: go(SECTIONS[i - 1]), next: go(SECTIONS[i + 1]), el: document.getElementById('app'), page: true };
  }
  const tabs = [...document.querySelectorAll('#app .tabs [data-t]')];
  if (a === 'project' && tabs.length && !parts[4]) {
    const i = tabs.findIndex(b => b.classList.contains('on'));
    const go = b => b && (() => { b.click(); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
    return { prev: go(tabs[i - 1]), next: go(tabs[i + 1]), el: document.getElementById('pane'), page: false };
  }
  return null;
}

// Bu dokunuş kaydırma için uygun değil mi?
function blocked(t) {
  if (document.querySelector('.scrim, .theme-menu, .tour, .focus, #splash, .ink-bar')) return true;
  for (let n = t; n && n !== document.body; n = n.parentElement) {
    if (n.matches?.('select, input[type=range], canvas, [data-noswipe], .rd-scroll')) return true;
    if (n.matches?.('input, textarea, [contenteditable]') && n === document.activeElement) return true;   // yazı yazılırken imleç hareketine karışma
    const cs = getComputedStyle(n);
    if (cs.touchAction === 'none') return true;
    if (/(auto|scroll)/.test(cs.overflowX) && n.scrollWidth > n.clientWidth + 2) return true;
  }
  return false;
}

let s = null;
const reset = el => { if (!el) return; el.style.transition = 'transform .2s ease, opacity .2s ease'; el.style.transform = ''; el.style.opacity = ''; setTimeout(() => { el.style.transition = ''; }, 220); };

addEventListener('touchstart', e => {
  s = null;
  if (e.touches.length !== 1) return;
  const p = e.touches[0];
  if (p.clientX < 24 || p.clientX > innerWidth - 24) return;   // kenarlar Android'in geri hareketine ait
  if (blocked(e.target)) return;
  const tg = targets(); if (!tg || !tg.el) return;
  s = { x: p.clientX, y: p.clientY, t: performance.now(), dx: 0, lock: null, tg };
}, { passive: true });

addEventListener('touchmove', e => {
  if (!s || e.touches.length !== 1) { if (s?.lock === 'x') reset(s.tg.el); s = null; return; }
  const p = e.touches[0]; const dx = p.clientX - s.x, dy = p.clientY - s.y;
  if (!s.lock) {
    if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
    s.lock = Math.abs(dx) > Math.abs(dy) * 1.5 ? 'x' : 'y';
  }
  if (s.lock !== 'x') return;
  s.dx = dx;
  const has = dx > 0 ? s.tg.prev : s.tg.next;
  const m = has ? dx * 0.35 : dx * 0.08;                         // gidecek yer yoksa hafifçe direnir
  if (!reduce.matches) { s.tg.el.style.transform = `translateX(${m}px)`; s.tg.el.style.opacity = String(1 - Math.min(0.25, Math.abs(m) / 400)); }
}, { passive: true });

addEventListener('touchend', () => {
  if (!s || s.lock !== 'x') { s = null; return; }
  const { dx, t, tg } = s; s = null;
  const v = Math.abs(dx) / Math.max(1, performance.now() - t);
  const go = (Math.abs(dx) > 80 || (Math.abs(dx) > 40 && v > 0.5)) ? (dx > 0 ? tg.prev : tg.next) : null;
  if (!go) { reset(tg.el); return; }
  const dir = dx > 0 ? 'from-left' : 'from-right';
  tg.el.style.transition = ''; tg.el.style.transform = ''; tg.el.style.opacity = '';
  const play = () => {
    const el = tg.page ? document.getElementById('app') : document.getElementById('pane');
    if (!el || reduce.matches) return;
    el.classList.remove('sw-from-left', 'sw-from-right'); void el.offsetWidth;
    el.classList.add('sw-' + dir);
    setTimeout(() => el.classList.remove('sw-' + dir), 260);
  };
  if (tg.page) document.addEventListener('lks-routed', play, { once: true }); 
  go();
  if (!tg.page) play();
}, { passive: true });

addEventListener('touchcancel', () => { if (s?.lock === 'x') reset(s.tg.el); s = null; }, { passive: true });
