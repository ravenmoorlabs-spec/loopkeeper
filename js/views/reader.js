// EKRAN: Kalıp okuyucu — PDF ya da fotoğraf kalıbını tam ekran açar.
// Özellikler: sayfaları tembel çizme, yakınlaştırma, satır vurgulayıcı (sürükle / dokun / ileri-geri),
// sayfa üstüne notlar, alttaki sıra sayacı (hatırlatmalar ve bağlı sayaçlarla senkron).
import { getProject, putProject, prefs, uid } from '../db.js';
import { icon } from '../icons.js';
import { esc, $, $$, toast, sheet, confirmSheet, actionMenu, buzz, NEXT_KEYS, BACK_KEYS } from '../ui.js';
import { normalize, nextAfter, hitsAt, restore } from '../counters.js';
import { advanceRows } from '../rows.js';
import { openPdf, renderPage, getFile, removePattern } from '../patterns.js';
import { voiceButton } from './focus.js';
import { t, td } from '../i18n.js';
import { startInk, drawInk } from './ink.js';
import { isPro } from '../pro.js';

const SIZES = { s: 26, m: 40, l: 60 };       // vurgulayıcı yüksekliği (px, %100 yakınlaştırmada)
const ZOOMS = [1, 1.4, 2, 3];

export async function renderReader(root, projectId, fileId) {
  const p = await getProject(projectId);
  const meta = p && normalize(p).patterns?.find(x => x.id === fileId);
  const file = meta && await getFile(fileId);
  if (!p || !meta || !file) { location.hash = `#/project/${projectId || ''}`; return; }
  meta.markers ||= []; meta.ruler ||= { page: 1, y: .1, size: 'm', on: true }; meta.col ||= { x: .5, on: false };

  let saveT;
  const save = (now) => { clearTimeout(saveT); saveT = setTimeout(() => putProject(p).catch(() => toast('Could not save')), now ? 0 : 400); };

  root.innerHTML = `
  <div class="reader">
    <header class="rd-bar">
      <a class="icon-btn" href="#/project/${esc(p.id)}/pattern" aria-label="Close pattern">${icon('back')}</a>
      <div class="grow rd-title"><b>${esc(meta.name)}</b><span class="tiny" id="pageInd">Page 1 of ${meta.pages}</span></div>
      <button class="icon-btn lbl" id="zoomOut">${icon('minus')}<span class="ib-lbl">Zoom out</span></button>
      <button class="icon-btn lbl" id="zoomIn">${icon('plus')}<span class="ib-lbl">Zoom in</span></button>
      <button class="icon-btn lbl" id="menu">${icon('more')}<span class="ib-lbl">Options</span></button>
    </header>
    <div class="rd-key" id="key" hidden><button class="rd-key-h" id="keyToggle" aria-expanded="true">${icon('pin')}<b>Chart key</b><span class="grow"></span>${icon('chev')}</button><div class="rd-key-body"><canvas id="keyCv"></canvas></div></div>
    <div class="rd-scroll" id="scroll"><div class="rd-pages" id="pages"></div></div>
    <div class="rd-hint" id="hint" hidden>Tap anywhere on the pattern to place your note</div>
    ${prefs.get('tip-reader', false) ? '' : `<div class="rd-tip" id="rdTip">${icon('info')}<p>Drag the <b>yellow line</b> to the row you’re on, or tap the pattern to move it. It steps down with every <b>+ Row</b>.</p><button class="icon-btn" data-tip-close="reader" aria-label="Dismiss tip">${icon('close')}</button></div>`}
    <div class="rd-dock">
      <div class="rd-alert" id="alert" aria-live="assertive"></div>
      <span class="rd-next tiny" id="next"></span>
      <div class="rd-tools">
        <button class="rd-tool" id="lineUp" aria-label="Highlighter up one line">${icon('back', 'style="rotate:90deg"')}<span>Up</span></button>
        <button class="rd-tool" id="lineDown" aria-label="Highlighter down one line">${icon('back', 'style="rotate:-90deg"')}<span>Down</span></button>
        <button class="rd-tool ${meta.ruler.on ? 'on' : ''}" id="rulerBtn" aria-pressed="${meta.ruler.on}">${icon('marker')}<span>Line</span></button>
        <button class="rd-tool" id="noteBtn" aria-pressed="false">${icon('note')}<span>Note</span></button>
        <button class="rd-tool" id="drawBtn">${icon('pen')}<span>Draw</span></button>
        <button class="rd-tool" id="rdMic" aria-label="${t('voice.label')}" aria-pressed="false">${icon('mic')}<span>Voice</span></button>
      </div>
      <div class="rd-count">
        <button class="round sm soft" id="minus" aria-label="Remove one row">${icon('minus')}</button>
        <div class="rd-rows"><span class="tiny">Row</span><b id="rows">${p.counter.rows}</b>${p.counter.goal ? `<span class="tiny">/ ${p.counter.goal}</span>` : ''}</div>
        <button class="btn btn-accent rd-plus" id="plus">${icon('plus')}Row</button>
      </div>
    </div>
  </div>`;

  const scroll = $('#scroll', root), pagesEl = $('#pages', root);
  let pdf = null, imgUrl = null, sizes = [];        // sizes: her sayfanın en/boy oranı
  if (meta.type === 'pdf') {
    try { pdf = await openPdf(file.blob); } catch (e) { toast('Could not open this PDF'); return; }
    for (let i = 1; i <= pdf.numPages; i++) { const vp = (await pdf.getPage(i)).getViewport({ scale: 1 }); sizes.push(vp.height / vp.width); }
  } else {
    imgUrl = URL.createObjectURL(file.blob); sizes = [meta.ratio || 1.4];
  }

  /* ---------- Sayfaları yerleştir ve çiz ---------- */
  let zoom = meta.zoom || 1, pageW = 0;
  const rendered = new Map();       // sayfa no → çizildiği genişlik
  const layout = () => {
    pageW = Math.floor((scroll.clientWidth - 16) * zoom);
    pagesEl.style.width = (pageW + 16) + 'px';
    pagesEl.innerHTML = sizes.map((r, i) => `
      <div class="rd-page" data-n="${i + 1}" style="width:${pageW}px;height:${Math.round(pageW * r)}px">
        ${meta.type === 'image' ? `<img src="${imgUrl}" alt="Pattern page">` : '<canvas></canvas><span class="rd-loading">Loading page…</span>'}
      </div>`).join('');
    rendered.clear();
    drawOverlay();
    $$('.rd-page', pagesEl).forEach(el => drawInk(el, meta.drawings, +el.dataset.n, sizes[+el.dataset.n - 1]));
    if (pdf) observe();
  };
  let io = null;
  const observe = () => {
    io?.disconnect();
    io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) drawPage(+e.target.dataset.n);
    }, { root: scroll, rootMargin: '800px 0px' });
    $$('.rd-page', pagesEl).forEach(el => io.observe(el));
  };
  const drawPage = async n => {
    if (rendered.get(n) === pageW) return;
    rendered.set(n, pageW);
    const el = pagesEl.querySelector(`.rd-page[data-n="${n}"]`); if (!el) return;
    const canvas = el.querySelector('canvas');
    try { await renderPage(pdf, n, canvas, pageW); el.querySelector('.rd-loading')?.remove(); } catch (e) { rendered.delete(n); }
  };

  /* ---------- Vurgulayıcı ve notlar ---------- */
  const pageEl = n => pagesEl.querySelector(`.rd-page[data-n="${n}"]`);
  const bandH = () => Math.round(SIZES[meta.ruler.size || 'm'] * zoom);
  function drawOverlay() {
    $$('.rd-band, .rd-pin, .rd-col', pagesEl).forEach(x => x.remove());
    // Dikey sütun işaretçisi (şemada hangi ilmekte olduğunu göstermek için), vurgulayıcıyla aynı sayfada
    if (meta.col.on) {
      const el = pageEl(meta.ruler.page) || pageEl(1);
      if (el) {
        const col = document.createElement('div');
        col.className = 'rd-col';
        col.style.width = Math.round(bandH() * .8) + 'px';
        col.style.left = Math.round(meta.col.x * el.clientWidth - bandH() * .4) + 'px';
        col.innerHTML = `<span class="rd-cgrip" aria-hidden="true" style="top:${Math.round(meta.ruler.y * el.clientHeight + bandH() / 2 - 14)}px"></span>`;
        el.append(col);
        bindColDrag(col, el);
      }
    }
    if (meta.ruler.on) {
      const el = pageEl(meta.ruler.page) || pageEl(1);
      if (el) {
        const band = document.createElement('div');
        band.className = 'rd-band';
        band.style.top = Math.round(meta.ruler.y * el.clientHeight) + 'px';
        band.style.height = bandH() + 'px';
        band.innerHTML = '<span class="rd-grip" aria-hidden="true"></span>';
        el.append(band);
        bindDrag(band, el);
      }
    }
    meta.markers.forEach((m, i) => {
      const el = pageEl(m.page); if (!el) return;
      const pin = document.createElement('button');
      pin.className = 'rd-pin'; pin.dataset.id = m.id; pin.textContent = i + 1;
      pin.setAttribute('aria-label', td('Note') + ': ' + td(m.text)); pin.setAttribute('translate', 'no');
      pin.style.left = (m.x * 100) + '%'; pin.style.top = (m.y * 100) + '%';
      el.append(pin);
    });
  }
  const moveBand = (page, y, reveal) => {
    meta.ruler.page = page; meta.ruler.y = Math.max(0, Math.min(.98, y)); meta.ruler.on = true;
    $('#rulerBtn', root).classList.add('on');
    drawOverlay(); save();
    if (reveal) $('.rd-band', pagesEl)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  // Bir satır aşağı / yukarı (sayfa bitince sonraki sayfaya geçer)
  const stepLine = dir => {
    const el = pageEl(meta.ruler.page); if (!el) return;
    const dy = bandH() / el.clientHeight;
    let { page, y } = meta.ruler; y += dir * dy;
    if (y > 1 - dy * .6 && page < sizes.length) { page++; y = .04; }
    else if (y < 0 && page > 1) { page--; y = 1 - dy * 1.2; }
    moveBand(page, y, true);
  };
  function bindDrag(band, el) {
    let startY = 0, startTop = 0, dragging = false;
    band.addEventListener('pointerdown', e => {
      dragging = true; startY = e.clientY; startTop = band.offsetTop;
      band.setPointerCapture(e.pointerId); band.classList.add('drag'); e.preventDefault();
    });
    band.addEventListener('pointermove', e => {
      if (!dragging) return;
      const top = Math.max(0, Math.min(el.clientHeight - band.offsetHeight, startTop + e.clientY - startY));
      band.style.top = top + 'px';
    });
    const end = () => { if (!dragging) return; dragging = false; band.classList.remove('drag'); meta.ruler.y = band.offsetTop / el.clientHeight; save(); };
    band.addEventListener('pointerup', end); band.addEventListener('pointercancel', end);
  }

  function bindColDrag(col, el) {
    let sx = 0, sl = 0, dragging = false;
    col.addEventListener('pointerdown', e => { dragging = true; sx = e.clientX; sl = col.offsetLeft; col.setPointerCapture(e.pointerId); col.classList.add('drag'); e.preventDefault(); e.stopPropagation(); });
    col.addEventListener('pointermove', e => {
      if (!dragging) return;
      col.style.left = Math.max(-col.offsetWidth / 2, Math.min(el.clientWidth - col.offsetWidth / 2, sl + e.clientX - sx)) + 'px';
    });
    const end = () => { if (!dragging) return; dragging = false; col.classList.remove('drag'); meta.col.x = (col.offsetLeft + col.offsetWidth / 2) / el.clientWidth; save(); };
    col.addEventListener('pointerup', end); col.addEventListener('pointercancel', end);
    col.addEventListener('click', e => e.stopPropagation());
  }
  // Sütunu bir ilmek sağa/sola kaydır
  const stepCol = dir => {
    const el = pageEl(meta.ruler.page) || pageEl(1); if (!el || !meta.col.on) return;
    meta.col.x = Math.max(0, Math.min(1, meta.col.x + dir * (bandH() * .8) / el.clientWidth)); drawOverlay(); save();
  };

  // Sayfaya dokunma: not modundaysa not ekle, değilse vurgulayıcıyı oraya taşı
  let noteMode = false;
  const setNoteMode = on => { noteMode = on; $('#noteBtn', root).classList.toggle('on', on); $('#noteBtn', root).setAttribute('aria-pressed', on); $('#hint', root).hidden = !on; };
  pagesEl.addEventListener('click', e => {
    const pin = e.target.closest('.rd-pin');
    if (pin) return openNote(meta.markers.find(m => m.id === pin.dataset.id));
    if (e.target.closest('.rd-band')) return;
    const el = e.target.closest('.rd-page'); if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    if (noteMode) { setNoteMode(false); return editNote({ id: uid(), page: +el.dataset.n, x, y, text: '' }, true); }
    moveBand(+el.dataset.n, y - bandH() / 2 / r.height);
  });
  const editNote = (m, isNew) => {
    const s = sheet(`<h2>${isNew ? 'New note' : 'Edit note'}</h2>
      <textarea class="textarea" maxlength="300" placeholder="e.g. Switch to colour B here" style="min-height:110px">${esc(m.text)}</textarea>
      <div class="acts"><button class="btn btn-primary" data-ok>Save note</button><button class="btn btn-soft" data-no>Cancel</button></div>`, { label: 'Note' });
    $('[data-no]', s.el).onclick = s.close;
    $('[data-ok]', s.el).onclick = () => {
      const t = $('textarea', s.el).value.trim(); if (!t) { s.close(); return; }
      m.text = t; if (isNew) meta.markers.push(m);
      save(); drawOverlay(); s.close(); toast('Note saved');
    };
  };
  const openNote = m => {
    if (!m) return;
    const s = sheet(`<h2>Note ${meta.markers.indexOf(m) + 1}</h2><p class="note-text">${esc(m.text)}</p>
      <div class="acts"><button class="btn btn-soft" data-edit>${icon('edit')}Edit</button><button class="btn btn-danger" data-del>${icon('trash')}Delete note</button></div>`, { label: 'Note' });
    $('[data-edit]', s.el).onclick = () => { s.close(); editNote(m, false); };
    $('[data-del]', s.el).onclick = () => { meta.markers = meta.markers.filter(x => x !== m); save(); drawOverlay(); s.close(); };
  };

  /* ---------- Alttaki sıra sayacı ---------- */
  const drawCount = (hits = hitsAt(p, p.counter.rows)) => {
    $('#rows', root).textContent = p.counter.rows;
    $('#alert', root).innerHTML = hits.map(h => `<div class="alert slim">${icon('info')}<div><b>Row ${p.counter.rows}: ${esc(h.r.text)}</b></div></div>`).join('');
    const nx = nextAfter(p, p.counter.rows);
    $('#next', root).textContent = nx ? `Next: ${nx.r.text} · row ${nx.row}` : '';
  };
  $('#plus', root).onclick = () => {
    const { hits, started } = advanceRows(p, 1);
    if (started) toast('Marked as in progress');
    if (meta.follow && meta.ruler.on) stepLine(1);
    buzz(hits.length ? [60, 80, 60] : 12); drawCount(hits); save(true);
  };
  $('#minus', root).onclick = () => {
    if (!p.counter.rows) return;
    advanceRows(p, -1);
    if (meta.follow && meta.ruler.on) stepLine(-1);
    buzz(30); drawCount(); save(true);
  };

  const stopMic = voiceButton($('#rdMic', root), {
    onNext: () => $('#plus', root).click(), onBack: () => $('#minus', root).click(),
    onUndo: () => { const h = p.counter.history.pop(); if (!h) return; restore(p, h); drawCount(); save(true); }
  });

  /* ---------- Araçlar ve menü ---------- */
  $('#lineDown', root).onclick = () => stepLine(1);
  $('#lineUp', root).onclick = () => stepLine(-1);
  $('#rulerBtn', root).onclick = e => {
    meta.ruler.on = !meta.ruler.on; e.currentTarget.classList.toggle('on', meta.ruler.on); e.currentTarget.setAttribute('aria-pressed', meta.ruler.on);
    drawOverlay(); save();
  };
  $('#noteBtn', root).onclick = () => setNoteMode(!noteMode);

  /* ---------- Çizim ---------- */
  meta.drawings ||= [];
  $('#drawBtn', root).onclick = () => {
    setNoteMode(false); keyMode(false);
    const ink = startInk({ root: $('.reader', root), pagesEl, meta, ratioOf: n => sizes[n - 1], onChange: () => save() });
    $('#drawBtn', root).classList.add('on');
    ink.onClose(() => $('#drawBtn', root).classList.remove('on'));
  };

  /* ---------- Sabit sembol/anahtar şeridi (Pro) ---------- */
  let picking = false, sel = null;
  const keyMode = on => {
    picking = on; $('.reader', root).classList.toggle('picking', on);
    $('#hint', root).hidden = !on && !noteMode; if (on) $('#hint', root).textContent = 'Drag over the chart key or legend to pin it';
    else { $('#hint', root).textContent = 'Tap anywhere on the pattern to place your note'; sel?.remove(); sel = null; }
  };
  pagesEl.addEventListener('pointerdown', e => {
    if (!picking) return; const el = e.target.closest('.rd-page'); if (!el) return;
    e.preventDefault(); e.stopPropagation(); el.setPointerCapture?.(e.pointerId);
    const r = el.getBoundingClientRect(), y0 = (e.clientY - r.top) / r.height;
    sel?.remove(); sel = document.createElement('div'); sel.className = 'rd-sel'; el.appendChild(sel);
    const upd = ev => { const y = Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height)); const a = Math.min(y0, y), b = Math.max(y0, y); sel.style.top = a * 100 + '%'; sel.style.height = Math.max(.01, b - a) * 100 + '%'; sel.dataset.a = a; sel.dataset.b = b; };
    upd(e);
    const mv = ev => upd(ev);
    const fin = () => {
      el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', fin);
      const a = +sel.dataset.a, b = +sel.dataset.b;
      if (b - a < .02) { toast('Drag a bit further to select the key'); sel.remove(); sel = null; return; }
      meta.key = { page: +el.dataset.n, y: +a.toFixed(4), h: +(b - a).toFixed(4), open: true }; save(); keyMode(false); drawKey(); toast('Chart key pinned');
    };
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', fin);
  }, true);
  pagesEl.addEventListener('click', e => { if (picking) e.stopPropagation(); }, true);
  async function drawKey() {
    const box = $('#key', root);
    if (!meta.key || !isPro()) { box.hidden = true; return; }
    box.hidden = false; box.classList.toggle('closed', !meta.key.open); $('#keyToggle', root).setAttribute('aria-expanded', !!meta.key.open);
    const W = box.clientWidth || scroll.clientWidth, src = document.createElement('canvas');
    try {
      if (pdf) await renderPage(pdf, meta.key.page, src, W);
      else { const im = new Image(); im.src = imgUrl; await im.decode(); src.width = im.naturalWidth; src.height = im.naturalHeight; src.getContext('2d').drawImage(im, 0, 0); }
    } catch (e) { box.hidden = true; return; }
    const sy = meta.key.y * src.height, sh = Math.max(1, meta.key.h * src.height);
    const cv = $('#keyCv', root); cv.width = src.width; cv.height = Math.round(sh);
    cv.getContext('2d').drawImage(src, 0, sy, src.width, sh, 0, 0, src.width, sh);
  }
  $('#keyToggle', root).onclick = () => { meta.key.open = !meta.key.open; save(); drawKey(); };
  const setZoom = z => {
    const frac = scroll.scrollTop / Math.max(1, scroll.scrollHeight);
    zoom = z; meta.zoom = z; layout(); save();
    scroll.scrollTop = frac * scroll.scrollHeight;
    $('#zoomOut', root).disabled = zoom === ZOOMS[0]; $('#zoomIn', root).disabled = zoom === ZOOMS[ZOOMS.length - 1];
  };
  $('#zoomIn', root).onclick = () => setZoom(ZOOMS[Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + 1)]);
  $('#zoomOut', root).onclick = () => setZoom(ZOOMS[Math.max(0, ZOOMS.indexOf(zoom) - 1)]);
  // İki parmakla büyüt/küçült → yakınlaştırma adımları
  let pinch0 = 0, pinchZ = 0;
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  scroll.addEventListener('touchstart', e => { if (e.touches.length === 2) { pinch0 = dist(e.touches); pinchZ = zoom; } }, { passive: true });
  scroll.addEventListener('touchmove', e => {
    if (e.touches.length !== 2 || !pinch0) return;
    const r = dist(e.touches) / pinch0, i = ZOOMS.indexOf(pinchZ);
    const want = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, i + (r > 1.3 ? (r > 2 ? 2 : 1) : r < 0.75 ? (r < 0.5 ? -2 : -1) : 0)))];
    if (want !== zoom) setZoom(want);
  }, { passive: true });
  scroll.addEventListener('touchend', e => { if (e.touches.length < 2) pinch0 = 0; }, { passive: true });
  $('#menu', root).onclick = () => actionMenu('Pattern options', [
    { label: `Highlighter size: ${({ s: 'Small', m: 'Medium', l: 'Large' })[meta.ruler.size || 'm']}`, icon: 'edit', run: () => {
      const order = ['s', 'm', 'l']; meta.ruler.size = order[(order.indexOf(meta.ruler.size || 'm') + 1) % 3]; drawOverlay(); save(); toast('Highlighter size changed');
    } },
    { label: meta.col.on ? 'Column marker: on' : 'Column marker: off', icon: 'columns', run: () => {
      meta.col.on = !meta.col.on; drawOverlay(); save();
      toast(meta.col.on ? 'Drag the column marker to the stitch you are working' : 'Column marker hidden');
    } },
    { label: meta.follow ? 'Highlighter follows rows: on' : 'Highlighter follows rows: off', icon: 'link', run: () => {
      meta.follow = !meta.follow; save(); toast(meta.follow ? 'Highlighter moves with each row' : 'Highlighter stays put');
    } },
    { label: meta.key ? 'Pin a different chart key' : 'Pin chart key at the top', icon: 'pin', run: () => {
      if (!isPro()) { location.hash = '#/pro/feature'; return; }
      setNoteMode(false); keyMode(true);
    } },
    ...(meta.key ? [{ label: 'Remove pinned key', icon: 'close', run: () => { meta.key = null; save(); drawKey(); } }] : []),
    ...(meta.drawings.length ? [{ label: 'Clear all drawings', icon: 'eraser', danger: true, run: async () => {
      if (!(await confirmSheet({ title: 'Clear all drawings?', text: 'Every pen and highlighter mark on this pattern will be removed.', ok: 'Clear', danger: true }))) return;
      meta.drawings = []; save(); layout();
    } }] : []),
    { label: 'Rename pattern', icon: 'note', run: () => {
      const s = sheet(`<h2>Rename pattern</h2><input class="input" maxlength="60" value="${esc(meta.name)}">
        <div class="acts"><button class="btn btn-primary" data-ok>Save</button><button class="btn btn-soft" data-no>Cancel</button></div>`, { label: 'Rename' });
      $('[data-no]', s.el).onclick = s.close;
      $('[data-ok]', s.el).onclick = () => { const v = $('input', s.el).value.trim(); if (v) { meta.name = v; $('.rd-title b', root).textContent = v; save(); } s.close(); };
    } },
    { label: 'Delete pattern', icon: 'trash', danger: true, run: async () => {
      if (!(await confirmSheet({ title: 'Delete this pattern?', text: 'The file, highlighter position and notes will be removed.', ok: 'Delete', danger: true }))) return;
      await removePattern(p, meta.id); await putProject(p); toast('Pattern deleted'); location.hash = `#/project/${p.id}/pattern`;
    } }
  ]);

  // Hangi sayfadayız?
  const onScroll = () => {
    const mid = scroll.scrollTop + scroll.clientHeight / 2;
    let n = 1; for (const el of $$('.rd-page', pagesEl)) if (el.offsetTop <= mid) n = +el.dataset.n;
    $('#pageInd', root).textContent = `Page ${n} of ${sizes.length}`;
  };
  scroll.addEventListener('scroll', onScroll, { passive: true });

  // Ekran döndürülünce / boyut değişince yeniden yerleştir
  let lastW = scroll.clientWidth;
  const ro = new ResizeObserver(() => { if (Math.abs(scroll.clientWidth - lastW) > 4) { lastW = scroll.clientWidth; layout(); } });
  ro.observe(scroll);

  // Ekranı açık tut
  let lock = null;
  const acquire = async () => { try { if (prefs.get('keepAwake', true) && !lock && 'wakeLock' in navigator && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch (e) {} };
  const onVis = () => { if (document.visibilityState === 'visible') acquire(); };
  document.addEventListener('visibilitychange', onVis); acquire();

  layout(); drawCount(); drawKey();
  $('#zoomOut', root).disabled = zoom === ZOOMS[0]; $('#zoomIn', root).disabled = zoom === ZOOMS[ZOOMS.length - 1];
  // Kaldığın satıra git
  requestAnimationFrame(() => { const b = $('.rd-band', pagesEl); if (b) scroll.scrollTop = b.offsetTop + b.parentElement.offsetTop - scroll.clientHeight / 3; });

  // Bluetooth kumanda / klavye: ileri-geri = sıra, sağ-sol oklar = sütun işaretçisi açıksa bir ilmek kaydır
  const onKey = e => {
    if (document.querySelector('.scrim, .ink-bar') || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (e.repeat || ((e.key === ' ' || e.key === 'Enter') && e.target.closest?.('button, a'))) return;
    if (meta.col.on && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); stepCol(e.key === 'ArrowRight' ? 1 : -1); return; }
    if (NEXT_KEYS.has(e.key)) { e.preventDefault(); $('#plus', root)?.click(); }
    else if (BACK_KEYS.has(e.key)) { e.preventDefault(); $('#minus', root)?.click(); }
  };
  document.addEventListener('keydown', onKey);

  return () => {
    document.removeEventListener('keydown', onKey);
    clearTimeout(saveT); putProject(p).catch(() => {}); stopMic();
    io?.disconnect(); ro.disconnect(); scroll.removeEventListener('scroll', onScroll);
    document.removeEventListener('visibilitychange', onVis); try { lock?.release(); } catch (e) {}
    if (imgUrl) URL.revokeObjectURL(imgUrl); pdf?.destroy?.();
  };
}
