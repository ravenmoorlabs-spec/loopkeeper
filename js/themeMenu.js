// Ana sayfa başlığındaki hızlı tema seçici: Sistem / Açık / Koyu
import { prefs } from './db.js';
import { icon } from './icons.js';
import { esc, backLayer } from './ui.js';
import { td } from './i18n.js';
import { applyTheme } from './views/settings.js';

const OPTS = [['system', 'System', 'auto'], ['light', 'Light', 'sun'], ['dark', 'Dark', 'moon']];
const cur = () => prefs.get('theme', 'system');
const ico = t => (OPTS.find(o => o[0] === t) || OPTS[0])[2];

export const themeButton = () =>
  `<button class="icon-btn framed" id="themeBtn" aria-haspopup="menu" aria-expanded="false" aria-label="Theme">${icon(ico(cur()))}</button>`;

export function bindThemeButton(root) {
  const btn = root.querySelector('#themeBtn');
  if (!btn) return;
  let menu = null, release = () => {};
  const close = () => {
    if (!menu) return;
    release();
    menu.remove(); menu = null; btn.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('hashchange', close);
  };
  const outside = e => { if (menu && !menu.contains(e.target) && !btn.contains(e.target)) close(); };
  const onKey = e => { if (e.key === 'Escape') { close(); btn.focus(); } };
  btn.onclick = () => {
    if (menu) return close();
    const t = cur();
    menu = document.createElement('div');
    menu.className = 'theme-menu';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('translate', 'no');
    menu.innerHTML = `<p class="tm-title">${esc(td('Theme'))}</p>` + OPTS.map(([k, l, i]) =>
      `<button role="menuitemradio" aria-checked="${k === t}" data-v="${k}" class="${k === t ? 'on' : ''}">${icon(i)}<span>${esc(td(l))}</span>${k === t ? icon('check') : ''}</button>`).join('');
    document.body.append(menu);
    const r = btn.getBoundingClientRect();
    menu.style.top = `${Math.round(r.bottom + 8)}px`;
    menu.style.right = `${Math.max(8, Math.round(innerWidth - r.right))}px`;
    btn.setAttribute('aria-expanded', 'true');
    release = backLayer(close);
    menu.onclick = e => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      prefs.set('theme', b.dataset.v); applyTheme(b.dataset.v);
      btn.innerHTML = icon(ico(b.dataset.v));
      close();
    };
    setTimeout(() => {
      document.addEventListener('pointerdown', outside, true);
      document.addEventListener('keydown', onKey);
      window.addEventListener('hashchange', close);
      menu?.querySelector('.on')?.focus();
    });
  };
}
