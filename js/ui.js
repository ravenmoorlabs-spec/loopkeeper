// ARAYÜZ YARDIMCILARI: Her ekranın kullandığı ortak parçalar
// (güvenli metin, bildirimler, alttan açılan pencereler, tarih/süre biçimleri).
import { icon } from './icons.js';

// Kullanıcının yazdığı metni HTML içine güvenle koymak için (kod çalıştırılamasın)
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/* ---------- Proje durumları ve el işi türleri ---------- */
export const STATUS = {
  active:  { label: 'In progress', cls: 'st-active' },
  planned: { label: 'Planned',     cls: 'st-planned' },
  paused:  { label: 'Paused',      cls: 'st-paused' },
  done:    { label: 'Finished',    cls: 'st-done' }
};
export const CRAFT = { crochet: { label: 'Crochet', icon: 'hook' }, knit: { label: 'Knitting', icon: 'needles' } };
export const pill = s => `<span class="pill ${STATUS[s]?.cls || ''}">${STATUS[s]?.label || ''}</span>`;

/* ---------- Tarih ve süre ---------- */
// Bugünün tarihi telefonun yerel saatine göre (YYYY-MM-DD)
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
// "2026-12-13" → "Dec 13, 2026"  (yerel tarih olarak okunur, saat kayması olmaz)
export function fmtDate(s) {
  if (!s) return '';
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
export function timeAgo(t) {
  if (!t) return 'Not started';
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  if (d === 1) return 'Yesterday';
  if (d < 30) return `${d} days ago`;
  return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
// milisaniye → "2 h 15 min"
export function fmtDuration(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return '0 min';
  const h = Math.floor(m / 60);
  return h ? (m % 60 ? `${h} h ${m % 60} min` : `${h} h`) : `${m} min`;
}
// milisaniye → "1:05:09" (çalışan saat görünümü)
export function fmtClock(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
  return (h ? h + ':' : '') + String(m).padStart(h ? 2 : 1, '0') + ':' + String(x).padStart(2, '0');
}

/* ---------- Fotoğrafı olmayan projeler için kapak ---------- */
// Proje adından sabit bir renk seçer ve iplik desenli bir kapak çizer
const PALETTES = [['#ff6b57', '#ffd2c9'], ['#3a6fd8', '#cfdcff'], ['#2f8f6b', '#c9efdd'], ['#e0a100', '#ffecb0'], ['#b2437a', '#f7cfe2'], ['#6b55c9', '#ddd5ff']];
export function coverArt(name = '', craft = 'crochet') {
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [a, b] = PALETTES[h % PALETTES.length];
  const rot = h % 60 - 30;
  return `<svg viewBox="0 0 200 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="200" height="140" fill="${b}"/>
    <g transform="rotate(${rot} 100 70)" fill="none" stroke="${a}" stroke-width="5" stroke-linecap="round" opacity=".9">
      ${craft === 'knit'
        ? [0, 1, 2, 3, 4, 5].map(i => `<path d="M${-20 + i * 44} 0 l22 26 l22 -26 M${-20 + i * 44} 40 l22 26 l22 -26 M${-20 + i * 44} 80 l22 26 l22 -26 M${-20 + i * 44} 120 l22 26 l22 -26"/>`).join('')
        : [0, 1, 2, 3, 4].map(i => `<circle cx="${30 + i * 40}" cy="70" r="${18 + (i % 2) * 8}"/><path d="M${10 + i * 40} ${30 + (i % 3) * 8} q20 -20 40 0"/>`).join('')}
    </g>
    <circle cx="160" cy="36" r="20" fill="${a}"/>
  </svg>`;
}

/* ---------- Bildirim (toast) ---------- */
let toastTimer;
export function toast(msg, action) {
  let wrap = $('.toast-wrap');
  if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toast-wrap'; wrap.setAttribute('role', 'status'); document.body.append(wrap); }
  wrap.innerHTML = `<div class="toast"><span>${esc(msg)}</span>${action ? `<button>${esc(action.label)}</button>` : ''}</div>`;
  if (action) $('button', wrap).onclick = () => { wrap.innerHTML = ''; action.run(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { wrap.innerHTML = ''; }, action ? 5000 : 2600);
}

/* ---------- Alttan açılan pencere ---------- */
// html: pencere içeriği. Döndürdüğü {el, close} ile içerideki butonlara bağlanılır.
export function sheet(html, { label = 'Dialog' } = {}) {
  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  scrim.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(label)}"><div class="grip"></div>${html}</div>`;
  document.body.append(scrim);
  const prev = document.activeElement;
  const close = () => { scrim.remove(); document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  scrim.addEventListener('click', e => { if (e.target === scrim) close(); });
  setTimeout(() => (scrim.querySelector('input, textarea') || scrim.querySelector('button'))?.focus(), 50);
  return { el: scrim, close };
}

// Onay penceresi: Promise döner → true (onaylandı) / false
export function confirmSheet({ title, text, ok = 'Confirm', danger = false }) {
  return new Promise(resolve => {
    const s = sheet(`<h2>${esc(title)}</h2><p class="muted">${esc(text)}</p>
      <div class="acts"><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${esc(ok)}</button>
      <button class="btn btn-soft" data-no>Cancel</button></div>`, { label: title });
    $('[data-ok]', s.el).onclick = () => { s.close(); resolve(true); };
    $('[data-no]', s.el).onclick = () => { s.close(); resolve(false); };
  });
}

// Seçenek menüsü: items = [{label, icon, danger, run}]
export function actionMenu(title, items) {
  const s = sheet(`<h2 class="sr">${esc(title)}</h2>${items.map((it, i) =>
    `<button class="menu-item ${it.danger ? 'danger' : ''}" data-i="${i}">${icon(it.icon)}${esc(it.label)}</button>`).join('')}`, { label: title });
  $$('[data-i]', s.el).forEach(b => b.onclick = () => { s.close(); items[+b.dataset.i].run(); });
}

// Kısa titreşim (destekleyen telefonlarda)
export const buzz = (ms = 12) => { try { navigator.vibrate?.(ms); } catch (e) {} };
