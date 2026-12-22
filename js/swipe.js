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

let s = null, busy = false;
// Kaydırma sırasında sayfanın kendi giriş efektleri (solma, resim belirme) çalışmasın.
// Sınıfı kaldırmadan önce bu öğelerin efektini kalıcı kapat; yoksa efekt baştan oynar ve ekran "gelip gider".
const freeze = () => document.documentElement.classList.add('sw-nav');
const unfreeze = () => {
  document.querySelectorAll('#app .page, #app .page img').forEach(n => { n.style.animation = 'none'; });
  document.documentElement.classList.remove('sw-nav');
};
const EASE_OUT = 'cubic-bezier(.22,.8,.24,1)', EASE_IN = 'cubic-bezier(.4,0,.9,.6)';
const css = (el, tf, op, tr = '') => { el.style.transition = tr; el.style.transform = tf; el.style.opacity = op; };
const clear = el => { if (!el) return; el.style.transition = el.style.transform = el.style.opacity = el.style.willChange = ''; };
const after = (el, ms, fn) => {   // geçiş bitince (ya da güvenlik süresi dolunca) bir kez çalıştır
  let done = false; const f = () => { if (done) return; done = true; el.removeEventListener('transitionend', f); fn(); };
  el.addEventListener('transitionend', f); setTimeout(f, ms + 60);
};
const springBack = el => { css(el, 'translateX(0)', '1', `transform .32s ${EASE_OUT}, opacity .32s ${EASE_OUT}`); after(el, 320, () => clear(el)); };

addEventListener('touchstart', e => {
  s = null;
  if (busy || e.touches.length !== 1) return;
  const p = e.touches[0];
  if (p.clientX < 24 || p.clientX > innerWidth - 24) return;   // kenarlar Android'in geri hareketine ait
  if (blocked(e.target)) return;
  const tg = targets(); if (!tg || !tg.el) return;
  s = { x: p.clientX, y: p.clientY, dx: 0, lock: null, tg, hist: [[performance.now(), p.clientX]], raf: 0 };
}, { passive: true });

addEventListener('touchmove', e => {
  if (!s) return;
  if (e.touches.length !== 1) { if (s.lock === 'x') springBack(s.tg.el); s = null; return; }
  const p = e.touches[0]; const dx = p.clientX - s.x, dy = p.clientY - s.y;
  if (!s.lock) {
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
    s.lock = Math.abs(dx) > Math.abs(dy) * 1.4 ? 'x' : 'y';
    if (s.lock === 'x') { s.x = p.clientX; s.tg.el.style.willChange = 'transform, opacity'; s.tg.el.style.transition = ''; }
  }
  if (s.lock !== 'x') return;
  s.dx = p.clientX - s.x;
  s.hist.push([performance.now(), p.clientX]); if (s.hist.length > 6) s.hist.shift();
  if (reduce.matches || s.raf) return;
  s.raf = requestAnimationFrame(() => {
    if (!s) return; s.raf = 0;
    const has = s.dx > 0 ? s.tg.prev : s.tg.next;
    // Gidilecek yer varsa parmağı yumuşakça izler, yoksa giderek artan dirençle esner
    const m = has ? s.dx * 0.55 : Math.sign(s.dx) * 40 * (1 - Math.exp(-Math.abs(s.dx) / 160));
    css(s.tg.el, `translateX(${m.toFixed(1)}px)`, has ? String(1 - Math.min(0.35, Math.abs(m) / innerWidth)) : '1');
  });
}, { passive: true });

addEventListener('touchend', () => {
  if (!s || s.lock !== 'x') { s = null; return; }
  const { dx, tg, hist } = s; if (s.raf) cancelAnimationFrame(s.raf); s = null;
  const [t0, x0] = hist[0], [t1, x1] = hist[hist.length - 1];
  const v = (x1 - x0) / Math.max(16, t1 - t0);                    // px/ms, son birkaç kareden
  const dir = Math.abs(v) > 0.35 ? Math.sign(v) : Math.sign(dx);
  const go = (Math.abs(dx) > innerWidth * 0.22 || (Math.abs(dx) > 30 && Math.abs(v) > 0.35)) && dir === Math.sign(dx)
    ? ((dx > 0) !== (document.documentElement.dir === 'rtl') ? tg.prev : tg.next) : null;
  if (!go) { springBack(tg.el); return; }
  if (reduce.matches) { clear(tg.el); go(); return; }

  busy = true;
  setTimeout(() => { if (busy) { busy = false; clear(document.getElementById('app')); clear(document.getElementById('pane')); unfreeze(); } }, 1600);
  const W = innerWidth * 0.28;
  // 1) Eski içerik parmağın yönünde kayarak çıkar
  css(tg.el, `translateX(${dir * W}px)`, '0', `transform .16s ${EASE_IN}, opacity .16s ${EASE_IN}`);
  after(tg.el, 160, () => {
    const enter = () => {
      const el = tg.page ? document.getElementById('app') : document.getElementById('pane');
      if (!el) { busy = false; return; }
      css(el, `translateX(${-dir * W}px)`, '0'); el.style.willChange = 'transform, opacity';
      void el.offsetWidth;
      // 2) Yeni içerik karşı taraftan yumuşakça gelir
      requestAnimationFrame(() => {
        css(el, 'translateX(0)', '1', `transform .3s ${EASE_OUT}, opacity .24s ease-out`);
        after(el, 300, () => { clear(el); unfreeze(); busy = false; });
      });
    };
    freeze();
    if (tg.page) {
      document.addEventListener('lks-routed', () => requestAnimationFrame(enter), { once: true });
      clear(tg.el); tg.el.style.opacity = '0';
      go();
    } else { go(); enter(); }
  });
}, { passive: true });

addEventListener('touchcancel', () => { if (s?.lock === 'x') springBack(s.tg.el); s = null; }, { passive: true });
