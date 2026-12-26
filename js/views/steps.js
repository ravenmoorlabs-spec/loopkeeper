import { maybeTour } from '../tour.js';
// EKRAN: Yazılı kalıp, adım adım. Kalıp metni satırlara bölünür; her satır tik atılarak ilerlenir.
// İstenirse her adım sıra sayacını da bir artırır. Bluetooth kumanda ve klavyeyle de çalışır.
import { getProject, putProject } from '../db.js';
import { icon } from '../icons.js';
import { esc, $, $$, toast, sheet, actionMenu, confirmSheet, buzz, NEXT_KEYS, BACK_KEYS } from '../ui.js';
import { advanceRows } from '../rows.js';
import { td, fmtNum } from '../i18n.js';
import { openPdf, getFile } from '../patterns.js';
import { translateLine } from '../patternTr.js';
import { prefs } from '../db.js';

// Metni adımlara böl: boş satırlar atılır, çok uzun satırlar cümle sonlarından bölünür
export function splitSteps(text) {
  const out = [];
  for (let line of String(text || '').replace(/\r/g, '').split('\n')) {
    line = line.replace(/\s+/g, ' ').trim();
    if (!line) continue;
    if (line.length <= 260) { out.push(line); continue; }
    let buf = '';
    for (const part of line.split(/(?<=[^\d\s][.;!?。])\s+/)) {
      if ((buf + ' ' + part).trim().length > 260 && buf) { out.push(buf.trim()); buf = part; } else buf = (buf + ' ' + part).trim();
    }
    if (buf) out.push(buf.trim());
  }
  return out.slice(0, 2000).map(s => s.slice(0, 600));
}

// PDF'teki yazıyı satırlar halinde çıkar (taranmış/fotoğraf PDF'lerde yazı olmayabilir)
export async function pdfText(fileId) {
  const f = await getFile(fileId); if (!f || f.type !== 'pdf') return '';
  const pdf = await openPdf(f.blob);
  const lines = [];
  for (let n = 1; n <= Math.min(pdf.numPages, 60); n++) {
    const page = await pdf.getPage(n);
    const tc = await page.getTextContent();
    let cur = null;
    for (const it of tc.items) {
      if (!('str' in it)) continue;
      const y = Math.round(it.transform[5]);
      if (!cur || Math.abs(cur.y - y) > 3) { if (cur) lines.push(cur.t); cur = { y, t: it.str }; }
      else cur.t += (it.str && !/^\s/.test(it.str) && !/\s$/.test(cur.t) ? ' ' : '') + it.str;
      if (it.hasEOL) { lines.push(cur.t); cur = null; }
    }
    if (cur) lines.push(cur.t);
    lines.push('');
  }
  pdf.destroy?.();
  return lines.join('\n');
}

// Metin girme / düzenleme penceresi. Kaydedince p.written güncellenir.
export function editWritten(p, save, { onDone } = {}) {
  const w = p.written || { name: '', text: '', at: 0, rows: true };
  const pdfs = (p.patterns || []).filter(m => m.type === 'pdf');
  const s = sheet(`
    <h2>${w.text ? 'Edit written pattern' : 'Written pattern'}</h2>
    <p class="muted">Paste the pattern text. Each line becomes a step you can tick off.</p>
    <input class="input" id="wName" maxlength="80" placeholder="Pattern name" value="${esc(w.name)}" style="margin-bottom:8px">
    <textarea class="textarea" id="wText" maxlength="200000" placeholder="Row 1: ch 21, sc in 2nd ch from hook…" style="min-height:200px">${esc(w.text)}</textarea>
    ${pdfs.length ? `<button class="btn btn-soft btn-block" id="wPdf" style="margin-top:8px">${icon('upload')}Get the text from my PDF</button>` : ''}
    <div class="acts"><button class="btn btn-primary" data-ok>Save</button><button class="btn btn-soft" data-no>Cancel</button></div>`, { label: 'Written pattern' });
  $('[data-no]', s.el).onclick = s.close;
  $('#wPdf', s.el)?.addEventListener('click', async () => {
    const pick = async m => {
      toast(td('Reading the PDF…'));
      try {
        const t = (await pdfText(m.id)).trim();
        if (!t) { toast(td('No text found in this PDF. It may be a scan; try typing or pasting the text.')); return; }
        $('#wText', s.el).value = t; if (!$('#wName', s.el).value) $('#wName', s.el).value = m.name;
      } catch (e) { toast(td('Could not read that file. Try a PDF or a photo.')); }
    };
    if (pdfs.length === 1) pick(pdfs[0]);
    else { s.el.hidden = true; actionMenu('Choose a PDF', pdfs.map(m => ({ label: m.name, icon: 'note', run: () => { s.el.hidden = false; pick(m); } }))); }
  });
  $('[data-ok]', s.el).onclick = async () => {
    const text = $('#wText', s.el).value;
    const steps = splitSteps(text);
    if (!steps.length) { toast(td('Paste or type the pattern first')); return; }
    const changed = text !== w.text;
    p.written = { ...w, name: $('#wName', s.el).value.trim() || td('Written pattern'), text, steps, at: changed ? Math.min(w.at || 0, steps.length) : (w.at || 0) };
    await save(); s.close(); onDone?.();
  };
}

export async function renderSteps(root, id) {
  const p = await getProject(id);
  if (!p) { location.hash = '#/projects'; return; }
  if (!p.written?.steps?.length) { location.hash = `#/project/${id}/pattern`; return; }
  const w = p.written;
  w.rows ??= true;
  let saveT;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => putProject(p).catch(() => {}), 250); };

  root.innerHTML = `
  <div class="reader steps">
    <header class="rd-bar">
      <a class="icon-btn" href="#/project/${esc(p.id)}/pattern" aria-label="Close pattern">${icon('back')}</a>
      <div class="grow rd-title"><b translate="no">${esc(w.name)}</b><span class="tiny" id="stInd"></span></div>
      <button class="icon-btn lbl st-trb" id="stTr" aria-pressed="false">${icon('translate')}<span class="ib-lbl">Translate</span></button>
      <button class="icon-btn lbl" id="stMenu">${icon('more')}<span class="ib-lbl">Options</span></button>
    </header>
    <div class="st-prog"><span id="stBar"></span></div>
    <div class="rd-scroll st-scroll" id="stScroll"><ol class="st-list" id="stList" translate="no"></ol><div class="st-end" id="stEnd" hidden>🎉 <b>All steps done!</b></div></div>
    <div class="rd-dock">
      <label class="st-sync"><input type="checkbox" id="stRows" ${w.rows ? 'checked' : ''}><span>Each step also adds a row to the counter</span></label>
      <div class="rd-count">
        <button class="round sm soft" id="stBack" aria-label="Previous step">${icon('undo')}</button>
        <div class="rd-rows"><span class="tiny">Row</span><b id="stRowsN">${p.counter.rows}</b></div>
        <button class="btn btn-accent rd-plus" id="stNext">${icon('check')}Step done</button>
      </div>
    </div>
  </div>`;

  const list = $('#stList', root), scroll = $('#stScroll', root);
  // Kalıp çevirmeni: kısaltmaları ve sık kelimeleri uygulamanın diline aç (orijinal satır altta küçük kalır)
  let trOn = prefs.get('stepsTr', true);
  const trCache = new Map();
  const tl = t => { if (!trCache.has(t)) trCache.set(t, translateLine(t)); return trCache.get(t); };
  const draw = (reveal = true) => {
    const n = w.steps.length, at = Math.min(w.at, n);
    $('#stTr', root).classList.toggle('on', trOn); $('#stTr', root).setAttribute('aria-pressed', trOn);
    list.innerHTML = w.steps.map((t, i) => {
      const x = trOn ? tl(t) : t, diff = trOn && x !== t;
      return `<li class="st ${i < at ? 'done' : i === at ? 'cur' : ''}" data-i="${i}">
      <span class="st-n">${i < at ? icon('check') : i + 1}</span><span class="st-t">${esc(x)}${diff ? `<small class="st-o">${esc(t)}</small>` : ''}</span></li>`;
    }).join('');
    $('#stInd', root).textContent = at >= n ? td('All steps done!') : td(`Step ${at + 1} of ${n}`);
    $('#stBar', root).style.width = (at / n * 100) + '%';
    $('#stEnd', root).hidden = at < n;
    $('#stNext', root).disabled = at >= n; $('#stBack', root).disabled = at <= 0;
    $('#stRowsN', root).textContent = fmtNum(p.counter.rows);
    if (reveal) requestAnimationFrame(() => { const c = $('.st.cur', list) || $('#stEnd', root); if (c && !(first && at === 0)) c.scrollIntoView({ block: 'center', behavior: first ? 'auto' : 'smooth' }); first = false; });
    else first = false;
  };
  let first = true;
  const next = () => {
    if (w.at >= w.steps.length) return;
    w.at++;
    if (w.rows) advanceRows(p, 1);
    buzz(12); save(); draw();
    if (w.at >= w.steps.length) toast(td('All steps done!'));
  };
  const back = () => {
    if (w.at <= 0) return;
    w.at--;
    if (w.rows && p.counter.rows > 0) advanceRows(p, -1);
    buzz(25); save(); draw();
  };
  $('#stNext', root).onclick = next;
  $('#stBack', root).onclick = back;
  $('#stTr', root).onclick = () => { trOn = !trOn; prefs.set('stepsTr', trOn); draw(false); toast(td(trOn ? 'Showing the pattern in your language' : 'Showing the original pattern')); };
  $('#stRows', root).onchange = e => { w.rows = e.target.checked; save(); };
  // Bir adıma dokun: oraya git (önceki adımlar bitti sayılır; sıra sayacı değişmez)
  list.onclick = e => {
    const li = e.target.closest('.st'); if (!li) return;
    const i = +li.dataset.i;
    w.at = i === w.at ? i + 1 : i; save(); draw(false);
  };
  $('#stMenu', root).onclick = () => actionMenu('Pattern options', [
    { label: 'Edit text', icon: 'edit', run: () => editWritten(p, async () => putProject(p), { onDone: () => draw() }) },
    { label: 'Start again from step 1', icon: 'undo', run: async () => {
      if (!(await confirmSheet({ title: 'Start again?', text: 'All steps will be unticked. Your row counter stays the same.', ok: 'Start again' }))) return;
      w.at = 0; save(); draw();
    } },
    { label: 'Remove written pattern', icon: 'trash', danger: true, run: async () => {
      if (!(await confirmSheet({ title: 'Remove this pattern?', text: 'The text and your progress will be removed.', ok: 'Remove', danger: true }))) return;
      delete p.written; await putProject(p); location.hash = `#/project/${p.id}/pattern`;
    } }
  ]);
  const onKey = e => {
    if (document.querySelector('.scrim') || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (e.repeat || ((e.key === ' ' || e.key === 'Enter') && e.target.closest?.('button, a, label'))) return;
    if (NEXT_KEYS.has(e.key)) { e.preventDefault(); next(); }
    else if (BACK_KEYS.has(e.key)) { e.preventDefault(); back(); }
  };
  document.addEventListener('keydown', onKey);
  draw();
  maybeTour('steps', root);
  return () => { document.removeEventListener('keydown', onKey); clearTimeout(saveT); putProject(p).catch(() => {}); };
}
