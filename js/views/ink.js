// KALIP ÜZERİNE ÇİZİM: kalem, fosforlu kalem, silgi ve geri al.
// Çizgiler sayfaya göre 0–1 arası oranlarla saklanır (meta.drawings), böylece yakınlaştırmada da doğru yerde kalır.
import { icon } from '../icons.js';
import { $, $$, buzz } from '../ui.js';
import { uid } from '../db.js';

export const INK = [
  { id: 'red', c: '#e5484d' }, { id: 'blue', c: '#3e63dd' }, { id: 'green', c: '#30a46c' }, { id: 'black', c: '#1d1d1f' }
];
export const HL = [{ id: 'yellow', c: '#ffd60a' }, { id: 'pink', c: '#ff8fab' }, { id: 'aqua', c: '#5ee6d0' }];
const MAX_STROKES = 600, MAX_PTS = 1500;

// Bir sayfanın çizgilerini SVG olarak çizer
export function drawInk(pageEl, strokes, n, ratio) {
  pageEl.querySelector('.rd-ink')?.remove();
  const mine = strokes.filter(s => s.page === n);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'rd-ink'); svg.setAttribute('viewBox', `0 0 1000 ${Math.round(1000 * ratio)}`);
  svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = mine.map(pathFor).join('');
  pageEl.appendChild(svg);
  return svg;
}
function pathFor(s) {
  const p = s.pts; if (p.length < 2) return '';
  let d = `M${(p[0] * 1000).toFixed(1)} ${(p[1] * 1000).toFixed(1)}`;
  for (let i = 2; i < p.length; i += 2) d += `L${(p[i] * 1000).toFixed(1)} ${(p[i + 1] * 1000).toFixed(1)}`;
  if (p.length === 2) d += 'l.1 0';
  const hl = s.tool === 'hl';
  return `<path d="${d}" stroke="${s.color}" stroke-width="${hl ? 16 : 4}" stroke-opacity="${hl ? .4 : 1}" fill="none" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" ${hl ? 'style="mix-blend-mode:multiply"' : ''}/>`;
}

/* Çizim modunu açar. Dönen nesne: { close } */
export function startInk({ root, pagesEl, meta, ratioOf, onChange }) {
  meta.drawings ||= [];
  let tool = 'pen', color = INK[0].c, hlColor = HL[0].c;
  const undo = [];      // geri alma: [{ add: stroke } | { removed: [strokes] }]

  const bar = document.createElement('div');
  bar.className = 'ink-bar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Drawing tools');
  bar.innerHTML = `
    <div class="ink-row">
      <button class="ink-t on" data-tool="pen" aria-label="Pen">${icon('pen')}</button>
      <button class="ink-t" data-tool="hl" aria-label="Highlighter">${icon('marker')}</button>
      <button class="ink-t" data-tool="erase" aria-label="Eraser">${icon('eraser')}</button>
      <span class="ink-sep"></span>
      <span class="ink-colors" id="inkColors"></span>
      <span class="grow"></span>
      <button class="ink-t" id="inkUndo" aria-label="Undo stroke" disabled>${icon('undo')}</button>
      <button class="btn btn-primary ink-done" id="inkDone">Done</button>
    </div>`;
  $('.rd-dock', root).prepend(bar);
  root.classList.add('inking');

  const drawColors = () => {
    const list = tool === 'hl' ? HL : tool === 'pen' ? INK : [];
    const cur = tool === 'hl' ? hlColor : color;
    $('#inkColors', bar).innerHTML = list.map(x => `<button class="ink-c ${x.c === cur ? 'on' : ''}" data-c="${x.c}" style="--c:${x.c}" aria-label="${x.id}"></button>`).join('');
  };
  drawColors();
  bar.onclick = e => {
    const t = e.target.closest('[data-tool]'), c = e.target.closest('[data-c]');
    if (t) { tool = t.dataset.tool; $$('[data-tool]', bar).forEach(x => x.classList.toggle('on', x === t)); drawColors(); }
    if (c) { if (tool === 'hl') hlColor = c.dataset.c; else color = c.dataset.c; drawColors(); }
  };
  const setUndo = () => { $('#inkUndo', bar).disabled = !undo.length; };
  $('#inkUndo', bar).onclick = () => {
    const u = undo.pop(); if (!u) return;
    if (u.add) meta.drawings = meta.drawings.filter(s => s !== u.add);
    else meta.drawings.push(...u.removed);
    redrawAll(); onChange(); setUndo();
  };

  const redraw = n => { const el = pagesEl.querySelector(`.rd-page[data-n="${n}"]`); if (el) drawInk(el, meta.drawings, n, ratioOf(n)); };
  const redrawAll = () => $$('.rd-page', pagesEl).forEach(el => redraw(+el.dataset.n));

  // Dokunma / kalem hareketleri
  let cur = null, curPage = 0, curEl = null, removed = [];
  const pos = (e, el) => { const r = el.getBoundingClientRect(); return [+((e.clientX - r.left) / r.width).toFixed(4), +((e.clientY - r.top) / r.height).toFixed(4)]; };
  const eraseAt = (x, y, n, el) => {
    const r = ratioOf(n), tol = 18 / el.clientWidth;      // ~18 px
    const keep = [];
    for (const s of meta.drawings) {
      let hit = false;
      if (s.page === n) for (let i = 0; i < s.pts.length; i += 2) {
        if (Math.hypot(s.pts[i] - x, (s.pts[i + 1] - y) * r) < tol) { hit = true; break; }
      }
      if (hit) removed.push(s); else keep.push(s);
    }
    if (keep.length !== meta.drawings.length) { meta.drawings = keep; redraw(n); buzz(8); }
  };
  const down = e => {
    const el = e.target.closest('.rd-page'); if (!el || e.button > 0) return;
    e.preventDefault(); e.stopPropagation();
    curEl = el; curPage = +el.dataset.n; el.setPointerCapture?.(e.pointerId);
    const [x, y] = pos(e, el);
    if (tool === 'erase') { removed = []; eraseAt(x, y, curPage, el); return; }
    if (meta.drawings.length >= MAX_STROKES) return;
    cur = { id: uid(), page: curPage, tool: tool === 'hl' ? 'hl' : 'pen', color: tool === 'hl' ? hlColor : color, pts: [x, y] };
    meta.drawings.push(cur); redraw(curPage);
  };
  const move = e => {
    if (!curEl) return;
    e.preventDefault();
    const [x, y] = pos(e, curEl);
    if (tool === 'erase') return eraseAt(x, y, curPage, curEl);
    if (!cur || cur.pts.length >= MAX_PTS * 2) return;
    const n = cur.pts.length;
    if (Math.hypot(x - cur.pts[n - 2], y - cur.pts[n - 1]) < .002) return;
    cur.pts.push(x, y);
    // Highlighter düz yatay çizgi çeker (satır işaretlemek için daha düzgün)
    if (cur.tool === 'hl') { const y0 = cur.pts[1]; cur.pts = [cur.pts[0], y0, x, y0]; }
    const path = curEl.querySelector('.rd-ink path:last-child');
    if (path) { const tmp = document.createElement('div'); tmp.innerHTML = `<svg>${pathFor(cur)}</svg>`; path.setAttribute('d', tmp.querySelector('path').getAttribute('d')); }
    else redraw(curPage);
  };
  const up = () => {
    if (!curEl) return;
    if (tool === 'erase') { if (removed.length) { undo.push({ removed }); onChange(); } }
    else if (cur) { undo.push({ add: cur }); onChange(); }
    cur = null; curEl = null; removed = []; setUndo();
    if (undo.length > 100) undo.shift();
  };
  const block = e => { e.stopPropagation(); };
  pagesEl.addEventListener('pointerdown', down);
  pagesEl.addEventListener('pointermove', move);
  pagesEl.addEventListener('pointerup', up); pagesEl.addEventListener('pointercancel', up);
  pagesEl.addEventListener('click', block, true);

  const close = () => {
    pagesEl.removeEventListener('pointerdown', down); pagesEl.removeEventListener('pointermove', move);
    pagesEl.removeEventListener('pointerup', up); pagesEl.removeEventListener('pointercancel', up);
    pagesEl.removeEventListener('click', block, true);
    bar.remove(); root.classList.remove('inking');
  };
  $('#inkDone', bar).onclick = () => { close(); onClose?.(); };
  let onClose = null;
  return { close, onClose: f => { onClose = f; } };
}
