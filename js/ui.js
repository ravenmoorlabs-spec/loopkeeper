// ARAYÜZ YARDIMCILARI: Her ekranın kullandığı ortak parçalar
import { locale, td } from './i18n.js';
// (güvenli metin, bildirimler, alttan açılan pencereler, tarih/süre biçimleri).
import { icon } from './icons.js';
import { prefs } from './db.js';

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
  return new Date(y, m - 1, d).toLocaleDateString(locale(), { month: 'short', day: 'numeric', year: 'numeric' });
}
export function timeAgo(t) {
  if (!t) return td('Not started');
  const s = (Date.now() - t) / 1000;
  if (s < 60) return td('Just now');
  // Tarayıcının kendi çevirisi: "2 saat önce", "dün", "vor 3 Tagen"… her dilde doğru
  let rtf; try { rtf = new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' }); } catch (e) { rtf = null; }
  const cap = x => x.charAt(0).toLocaleUpperCase(locale()) + x.slice(1);
  if (s < 3600) return rtf ? cap(rtf.format(-Math.floor(s / 60), 'minute')) : `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return rtf ? cap(rtf.format(-Math.floor(s / 3600), 'hour')) : `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  if (d < 30) return rtf ? cap(rtf.format(-d, 'day')) : (d === 1 ? 'Yesterday' : `${d} days ago`);
  return new Date(t).toLocaleDateString(locale(), { month: 'short', day: 'numeric' });
}
// Dile göre birim: tr "2 sa 15 dk", en "2 hr 15 min", de "2 Std. 15 Min."
function unit(n, u, digits = 0) {
  try { return new Intl.NumberFormat(locale(), { style: 'unit', unit: u, unitDisplay: 'short', maximumFractionDigits: digits }).format(n); }
  catch (e) { return n + (u === 'hour' ? ' h' : ' min'); }
}
// milisaniye → "2 sa 15 dk"
export function fmtDuration(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return unit(0, 'minute');
  const h = Math.floor(m / 60);
  return h ? (m % 60 ? `${unit(h, 'hour')} ${unit(m % 60, 'minute')}` : unit(h, 'hour')) : unit(m, 'minute');
}
// milisaniye → kısa özet: "45 dk", "3,5 sa", "12 sa"
export function fmtHours(ms) {
  const h = ms / 3600000;
  if (h < 1) return unit(Math.round(ms / 60000), 'minute');
  return unit(h < 10 ? Math.round(h * 10) / 10 : Math.round(h), 'hour', 1);
}
// milisaniye → "1:05:09" (çalışan saat görünümü)
export function fmtClock(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
  return (h ? h + ':' : '') + String(m).padStart(h ? 2 : 1, '0') + ':' + String(x).padStart(2, '0');
}

/* ---------- Fotoğrafı olmayan projeler için kapak ---------- */
// Proje adından sabit bir renk seçer; yumuşak geçişli zemin, ince örgü dokusu ve baş harfler çizer
const PALETTES = [['#e9765a', '#b9442c'], ['#5b7fb8', '#2f4f86'], ['#6c9c88', '#3b6b58'], ['#d3a24a', '#9a6d1c'], ['#9b6a8c', '#663f5b'], ['#6b7080', '#3c404c']];
export function coverArt(name = '', craft = 'crochet') {
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [a, b] = PALETTES[h % PALETTES.length];
  const initials = esc((name.trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('') || '·').toUpperCase());
  const id = 'g' + h.toString(36);
  const tex = craft === 'knit'
    ? Array.from({ length: 12 }, (_, i) => `<path d="M${i * 20 - 10} -10 l10 12 l10 -12 M${i * 20 - 10} 14 l10 12 l10 -12 M${i * 20 - 10} 38 l10 12 l10 -12 M${i * 20 - 10} 62 l10 12 l10 -12 M${i * 20 - 10} 86 l10 12 l10 -12 M${i * 20 - 10} 110 l10 12 l10 -12 M${i * 20 - 10} 134 l10 12 l10 -12"/>`).join('')
    : Array.from({ length: 9 }, (_, r) => Array.from({ length: 11 }, (_, c) => `<circle cx="${c * 20 + (r % 2) * 10}" cy="${r * 18}" r="7"/>`).join('')).join('');
  return `<svg viewBox="0 0 200 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
    <rect width="200" height="140" fill="url(#${id})"/>
    <g fill="none" stroke="#fff" stroke-width="1.4" opacity=".14">${tex}</g>
    <text x="100" y="86" text-anchor="middle" fill="#fff" font-family="Inter, system-ui, sans-serif" font-weight="700" font-size="44" letter-spacing="-1.5" opacity=".96">${initials}</text>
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
// Bluetooth sayfa çevirici / kamera deklanşörü / medya kumandası tuşları (sayaç için)
export const NEXT_KEYS = new Set([' ', 'Enter', 'ArrowUp', 'ArrowRight', 'PageDown', 'AudioVolumeUp', 'MediaTrackNext', 'MediaPlayPause', 'MediaPlay']);
export const BACK_KEYS = new Set(['ArrowDown', 'ArrowLeft', 'PageUp', 'AudioVolumeDown', 'MediaTrackPrevious', 'Backspace']);

// Android geri tuşu: açık pencere/menü varsa önce onu kapatsın, sayfadan çıkmasın
const layers = [];
let curState = history.state, lastUrl = location.href;
export function backLayer(onBack) {
  const id = Math.random().toString(36).slice(2);
  history.pushState({ lksLayer: id }, ''); curState = history.state;
  const L = { id, onBack }; layers.push(L);
  // Uygulama içinden kapandığında: bu geçmiş kaydını "boş" işaretle
  return () => {
    const i = layers.indexOf(L); if (i < 0) return; layers.splice(i, 1);
    if (history.state?.lksLayer === id) { history.replaceState({ lksDead: 1 }, ''); curState = history.state; }
  };
}
addEventListener('popstate', () => {
  const left = curState; curState = history.state;
  const same = location.href === lastUrl; lastUrl = location.href;
  const top = layers[layers.length - 1];
  if (top && history.state?.lksLayer !== top.id) { layers.pop(); top.onBack(); return; }
  // Boş kalmış bir kayıttan geri gelindiyse kullanıcı fark etmeden bir adım daha geri git
  if (same && (left?.lksDead || left?.lksLayer) && !history.state?.lksLayer) history.back();
});

export function sheet(html, { label = 'Dialog' } = {}) {
  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  scrim.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(label)}"><div class="grip"></div>${html}</div>`;
  document.body.append(scrim);
  const prev = document.activeElement;
  let release = () => {};
  const close = () => { if (!scrim.isConnected) return; scrim.remove(); document.removeEventListener('keydown', onKey); release(); prev?.focus?.(); };
  release = backLayer(close);
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  scrim.addEventListener('click', e => { if (e.target === scrim) close(); });
  setTimeout(() => (scrim.querySelector('input, textarea') || scrim.querySelector('button'))?.focus(), 50);
  return { el: scrim, close };
}

// Onay penceresi: Promise döner → true (onaylandı) / false
export function confirmSheet({ title, text, ok = 'Confirm', cancel = 'Cancel', danger = false }) {
  return new Promise(resolve => {
    const s = sheet(`<h2>${esc(title)}</h2><p class="muted">${esc(text)}</p>
      <div class="acts"><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${esc(ok)}</button>
      <button class="btn btn-soft" data-no>${esc(cancel)}</button></div>`, { label: title });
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
export const buzz = (ms = 12) => { if (!prefs.get('haptics', true)) return; try { navigator.vibrate?.(ms); } catch (e) {} };

/* ---------- İpucu kartı (bir kez gösterilir, kapatılabilir) ---------- */
export function tip(key, html) {
  if (prefs.get('tip-' + key, false)) return '';
  return `<div class="tip" data-tip="${key}"><span class="tip-ic">${icon('info')}</span><p>${html}</p>
    <button class="icon-btn tip-x" data-tip-close="${key}" aria-label="Dismiss tip">${icon('close')}</button></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-tip-close]'); if (!b) return;
  prefs.set('tip-' + b.dataset.tipClose, true);
  (b.closest('.tip') || b.closest('.rd-tip'))?.remove();
});
