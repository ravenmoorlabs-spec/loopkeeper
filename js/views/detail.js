import { maybeTour } from '../tour.js';
// EKRAN: Proje detayı — sayaç, çalışma süresi, fotoğraflar, notlar ve bilgiler.
import { pcClass, confetti } from '../fx.js';
import { getProject, putProject, deleteProject, addPhoto, deletePhoto, photoUrl, uid } from '../db.js';
import { prefs as P2 } from '../db.js';
import { icon } from '../icons.js';
import { esc, $, $$, CRAFT, STATUS, pill, fmtDate, fmtDuration, timeAgo, coverArt, toast, sheet, confirmSheet, actionMenu, today } from '../ui.js';
import { totalTime, newProject } from '../model.js';
import { paneCounter, stopTimer } from './counterTab.js';
import { canAddProject } from '../pro.js';
import { importPattern, removePattern, getFile, canAddPattern } from '../patterns.js';
import { allYarns, putYarn } from '../db.js';
import { shareCard } from '../shareCard.js';
import { td } from '../i18n.js';
import { translateLine } from '../patternTr.js';
import { editWritten } from './steps.js';
import { yarnArt, displayName, fmtSkeins, fmtLen, weightLabel } from '../yarn.js';

const TABS = [['counter', 'Counter'], ['pattern', 'Pattern'], ['photos', 'Photos'], ['notes', 'Notes'], ['details', 'Details']];

export async function renderDetail(root, id, tab) {
  const p = await getProject(id);
  if (!p) { root.innerHTML = `<div class="page"><div class="empty"><h2>Project not found</h2><p>It may have been deleted.</p><a class="btn btn-primary" href="#/projects">Back to projects</a></div></div>`; return; }
  tab = TABS.some(t => t[0] === tab) ? tab : 'counter';

  // Kayıtları sırayla yap (hızlı dokunuşlarda veriler karışmasın)
  let chain = Promise.resolve();
  const save = () => (chain = chain.then(() => putProject(p)).catch(() => toast('Could not save')));

  root.innerHTML = `
  <div class="detail ${pcClass(p)}">
    <div class="hero" id="hero">${coverArt(p.name, p.craft)}
      <div class="hero-bar">
        <a class="icon-btn on-photo" href="#/projects" aria-label="Back to projects">${icon('back')}</a>
        <span class="grow"></span>
        <a class="icon-btn on-photo" href="#/project/${esc(p.id)}/edit" aria-label="Edit project">${icon('edit')}</a>
        <button class="icon-btn on-photo" id="more" aria-label="More actions">${icon('more')}</button>
      </div>
      <div class="hero-title">
        <div class="row wrap"><span class="glass-pill ${p.status}">${STATUS[p.status]?.label || ''}</span>
          <span class="glass-pill plain">${icon(CRAFT[p.craft]?.icon || 'yarn')}${CRAFT[p.craft]?.label || ''}</span>
          ${p.dueDate ? `<span class="glass-pill plain">${icon('calendar')}Due ${fmtDate(p.dueDate)}</span>` : ''}</div>
        <h1>${esc(p.name)}</h1>
      </div>
    </div>
    <div class="page detail-body">
      <nav class="tabs" role="tablist" aria-label="Project sections">${TABS.map(([k, l]) =>
        `<button role="tab" data-t="${k}" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}">${l}${k === 'photos' && p.photoIds.length ? ` <b>${p.photoIds.length}</b>` : ''}</button>`).join('')}</nav>
      <div class="split"><section id="pane"></section><aside id="side" class="side-pane" hidden></aside></div>
    </div>
  </div>`;

  if (p.coverId) photoUrl(p.coverId, 'full').then(u => { if (u) $('#hero', root).insertAdjacentHTML('afterbegin', `<img src="${u}" alt="">`); });

  let cleanup = () => {};
  const show = t => {
    cleanup(); cleanup = () => {};
    tab = t;
    $$('.tabs button', root).forEach(b => { const on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    const pane = $('#pane', root);
    cleanup = ({ counter: paneCounter, pattern: panePattern, photos: panePhotos, notes: paneNotes, details: paneDetails })[t](pane, p, save) || (() => {});
    drawSide();
  };
  // Tablette sayacın yanında kalıp
  const wide = matchMedia('(min-width: 900px)');
  const drawSide = () => {
    const side = $('#side', root); if (!side) return;
    const on = wide.matches && tab === 'counter';
    side.hidden = !on; root.querySelector('.split')?.classList.toggle('two', on);
    if (!on) { side.innerHTML = ''; return; }
    if (p.written?.steps?.length) {
      const w = p.written, at = Math.min(w.at || 0, w.steps.length - 1);
      side.innerHTML = `<div class="side-head">${icon('list')}<b translate="no">${esc(w.name || td('Pattern'))}</b><span class="grow"></span><a class="btn btn-soft small" href="#/project/${esc(p.id)}/steps">${icon('expand')}Open</a></div>
        <ol class="side-steps" translate="no">${w.steps.map((s, i) => { const y = P2.get('stepsTr', true) ? translateLine(s) : s;
          return `<li class="${i < at ? 'done' : i === at ? 'now' : ''}" data-i="${i}">${esc(y)}</li>`; }).join('')}</ol>
        <button class="btn btn-primary btn-block" id="sideNext">${icon('check')}Done, next step</button>`;
      side.querySelector('.now')?.scrollIntoView({ block: 'center' });
      side.onclick = async e => {
        const li = e.target.closest('[data-i]');
        if (li) { w.at = +li.dataset.i; await save(); drawSide(); return; }
        if (e.target.closest('#sideNext')) { w.at = Math.min(w.steps.length - 1, at + 1); await save(); drawSide(); }
      };
    } else panePattern(side, p, save);
  };
  wide.addEventListener?.('change', drawSide);
  $('.tabs', root).onclick = e => { const b = e.target.closest('[data-t]'); if (b) show(b.dataset.t); };

  // "Daha fazla" menüsü
  $('#more', root).onclick = () => actionMenu('Project actions', [
    { label: 'Edit project', icon: 'edit', run: () => location.hash = `#/project/${p.id}/edit` },
    ...(p.status !== 'done' ? [{ label: 'Mark as finished', icon: 'check', run: async () => {
      p.status = 'done'; p.finishDate = today(); stopTimer(p); await save();
      window.dispatchEvent(new Event('hashchange'));
      setTimeout(() => finishedSheet(p, save), 350);
    } }] : [{ label: 'Mark as in progress', icon: 'play', run: async () => {
      p.status = 'active'; p.finishDate = ''; await save(); window.dispatchEvent(new Event('hashchange'));
    } }]),
    { label: 'Share project card', icon: 'share', run: () => shareCard(p) },
    { label: 'Duplicate', icon: 'copy', run: () => duplicateProject(p) },
    { label: 'Delete project', icon: 'trash', danger: true, run: async () => {
      const ok = await confirmSheet({ title: 'Delete this project?', text: `“${p.name}”, its counter, photos and notes will be removed for good.`, ok: 'Delete', danger: true });
      if (!ok) return;
      await deleteProject(p.id); toast('Project deleted'); location.hash = '#/projects';
    } }
  ]);

  show(tab);
  return () => cleanup();
}

/* ============ SEKME: KALIP ============ */
function panePattern(pane, p, save) {
  const urls = [];
  const draw = async () => {
    const list = p.patterns || [];
    pane.innerHTML = `
    <div class="stack">
      ${list.map(m => `
        <div class="pat">
          <a class="pat-thumb" href="#/project/${esc(p.id)}/pattern/${esc(m.id)}" data-fid="${esc(m.id)}" aria-label="Open ${esc(m.name)}"></a>
          <div class="pat-body">
            <b>${esc(m.name)}</b>
            <span class="tiny">${m.type === 'pdf' ? `PDF · ${m.pages} page${m.pages === 1 ? '' : 's'}` : 'Photo'}${m.markers?.length ? ` · ${m.markers.length} note${m.markers.length === 1 ? '' : 's'}` : ''}</span>
            <div class="row" style="margin-top:8px">
              <a class="btn btn-primary" href="#/project/${esc(p.id)}/pattern/${esc(m.id)}" style="min-height:42px">Open</a>
              <button class="btn btn-ghost" data-del="${esc(m.id)}" style="min-height:42px">Remove</button>
            </div>
          </div>
        </div>`).join('')}
      ${p.written?.steps?.length ? `
        <a class="pat pat-w" href="#/project/${esc(p.id)}/steps">
          <span class="pat-thumb pat-wic">${icon('list')}</span>
          <span class="pat-body"><b translate="no">${esc(p.written.name)}</b>
            <span class="tiny">${Math.min(p.written.at || 0, p.written.steps.length) >= p.written.steps.length ? 'All steps done!' : `Step ${Math.min(p.written.at || 0, p.written.steps.length) + 1} of ${p.written.steps.length}`}</span>
            <span class="st-mini"><span style="width:${Math.round(Math.min(p.written.at || 0, p.written.steps.length) / p.written.steps.length * 100)}%"></span></span>
          </span>${icon('chev', 'class="ic-more"')}</a>` : `
        <button class="empty-row pat-add-w" id="addWritten">${icon('list')}<span><b>Add a written pattern</b><br>
          <span class="tiny">Paste the text and tick off each step as you go.</span></span></button>`}
      ${(p.links || []).map(l => `
        <div class="pat pat-l">
          <span class="pat-thumb pat-wic">${icon('link')}</span>
          <div class="pat-body"><b translate="no">${esc(l.name || hostOf(l.url))}</b><span class="tiny" translate="no">${esc(hostOf(l.url))}</span>
            <div class="row" style="margin-top:8px">
              <a class="btn btn-primary" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" style="min-height:42px">Open</a>
              <button class="btn btn-ghost" data-unlink="${esc(l.id)}" style="min-height:42px">Remove</button></div></div>
        </div>`).join('')}
      <button class="empty-row pat-add-w" id="addLink">${icon('link')}<span><b>Add a pattern link</b><br>
        <span class="tiny">Save a pattern web page or video to open it from here.</span></span></button>
      <label class="empty-row pat-add">${icon('upload')}<span><b>${list.length ? 'Add another pattern' : 'Add your pattern'}</b><br>
        <span class="tiny">PDF or a photo of a paper pattern. Then follow along with a line highlighter, notes and the row counter.</span></span>
        <input type="file" accept="application/pdf,image/*" class="sr" id="patIn"></label>
    </div>`;
    for (const el of $$('[data-fid]', pane)) {
      const f = await getFile(el.dataset.fid);
      if (f?.thumb) { const u = URL.createObjectURL(f.thumb); urls.push(u); el.innerHTML = `<img src="${u}" alt="">`; }
    }
    $('.pat-add', pane).addEventListener('click', async e => {
      if (e.target.id === 'patIn') return;
      if (!(await canAddPattern())) { e.preventDefault(); location.hash = '#/pro/feature'; }
    });
    $('#patIn', pane).onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      toast('Adding pattern…');
      try { const m = await importPattern(p, f); await save(); location.hash = `#/project/${p.id}/pattern/${m.id}`; }
      catch (err) { toast('Could not read that file. Try a PDF or a photo.'); }
    };
    $('#addLink', pane).onclick = () => addLink(p, save, draw);
    maybeTour('pattern', pane);
    $$('[data-unlink]', pane).forEach(b => b.onclick = async () => {
      p.links = (p.links || []).filter(l => l.id !== b.dataset.unlink); await save(); draw();
    });
    $('#addWritten', pane)?.addEventListener('click', () => editWritten(p, save, { onDone: () => { location.hash = `#/project/${p.id}/steps`; } }));
    $$('[data-del]', pane).forEach(b => b.onclick = async () => {
      if (!(await confirmSheet({ title: 'Remove this pattern?', text: 'The file, highlighter position and notes will be removed.', ok: 'Remove', danger: true }))) return;
      await removePattern(p, b.dataset.del); await save(); toast('Pattern removed'); draw();
    });
  };
  draw();
  return () => urls.forEach(u => URL.revokeObjectURL(u));
}

/* ============ SEKME: FOTOĞRAFLAR ============ */
function panePhotos(pane, p, save) {
  const draw = async () => {
    pane.innerHTML = `
    <div class="photo-grid">
      <label class="ph-add">${icon('camera')}<span>Add photos</span><input type="file" accept="image/*" multiple class="sr" id="phIn"></label>
      ${p.photoIds.map(pid => `<button class="ph" data-id="${esc(pid)}" aria-label="Open photo">${pid === p.coverId ? `<span class="ph-badge">Cover</span>` : ''}</button>`).join('')}
    </div>
    ${p.photoIds.length ? '' : '<p class="muted center">Snap your progress — the first photo becomes the cover.</p>'}
    ${p.photoIds.length >= 2 ? `<button class="card story-btn" id="phStory">${icon('play')}<span class="grow"><b>Progress video</b><br><span class="tiny">Turn your photos into a short video or a collage to share</span></span>${icon('chev')}</button>` : ''}`;
    for (const el of $$('.ph', pane)) {
      const u = await photoUrl(el.dataset.id, 'thumb');
      if (u) el.insertAdjacentHTML('afterbegin', `<img src="${u}" alt="">`);
    }
    $('#phIn', pane).onchange = async e => {
      const files = [...e.target.files].slice(0, 20);
      if (!files.length) return;
      toast(`Adding ${files.length} photo${files.length > 1 ? 's' : ''}…`);
      try {
        for (const f of files) {
          const ph = await addPhoto(p.id, f);
          p.photoIds.push(ph.id);
          if (!p.coverId) p.coverId = ph.id;
        }
        await save(); toast('Photos added'); draw(); refreshTabCount(p); setHero(p);
      } catch (err) { toast('Could not add that photo'); }
    };
    $$('.ph', pane).forEach(b => b.onclick = () => viewer(b.dataset.id));
    $('#phStory', pane)?.addEventListener('click', () => story(p));
  };

  const viewer = async pid => {
    const u = await photoUrl(pid, 'full');
    const s = sheet(`<img class="viewer" src="${u}" alt="Project photo">
      <div class="acts">
        ${pid !== p.coverId ? `<button class="btn btn-soft" data-cover>${icon('star')}Set as cover</button>` : '<p class="tiny center">This is the cover photo</p>'}
        <button class="btn btn-danger" data-del>${icon('trash')}Delete photo</button>
      </div>`, { label: 'Photo' });
    $('[data-cover]', s.el)?.addEventListener('click', async () => { p.coverId = pid; await save(); s.close(); toast('Cover updated'); setHero(p); draw(); });
    $('[data-del]', s.el).onclick = async () => {
      s.close();
      if (!(await confirmSheet({ title: 'Delete this photo?', text: 'This can’t be undone.', ok: 'Delete', danger: true }))) return;
      p.photoIds = p.photoIds.filter(x => x !== pid);
      if (p.coverId === pid) p.coverId = p.photoIds[0] || null;
      await deletePhoto(pid); await save(); toast('Photo deleted'); draw(); refreshTabCount(p); setHero(p);
    };
  };
  draw();
}
// Üstteki büyük kapak görselini günceller
async function setHero(p) {
  const hero = document.getElementById('hero'); if (!hero) return;
  hero.querySelector('img')?.remove();
  const u = p.coverId ? await photoUrl(p.coverId, 'full') : '';
  if (u) hero.insertAdjacentHTML('afterbegin', `<img src="${u}" alt="">`);
}
function refreshTabCount(p) {
  const b = document.querySelector('.tabs [data-t="photos"]');
  if (b) b.innerHTML = 'Photos' + (p.photoIds.length ? ` <b>${p.photoIds.length}</b>` : '');
}

/* ============ SEKME: NOTLAR ============ */
function paneNotes(pane, p, save) {
  pane.innerHTML = `
  <div class="stack">
    <textarea class="textarea notes" id="notes" maxlength="20000" placeholder="Stitch counts, changes, reminders…" aria-label="Project notes">${esc(p.notes)}</textarea>
    <p class="tiny" id="saved">Saves automatically</p>
  </div>`;
  let t;
  $('#notes', pane).oninput = e => {
    p.notes = e.target.value; clearTimeout(t);
    $('#saved', pane).textContent = 'Saving…';
    t = setTimeout(async () => { await save(); $('#saved', pane).textContent = 'Saved'; }, 500);
  };
  return () => { if (t) { clearTimeout(t); save(); } };
}

/* ============ SEKME: BİLGİLER ============ */
function paneDetails(pane, p) {
  const rows = [
    [p.craft === 'knit' ? 'needles' : 'hook', p.craft === 'knit' ? 'Needles' : 'Hook', p.tool],
    ['yarn', 'Yarn', p.yarn],
    ['link', 'Pattern', p.pattern],
    ['calendar', 'Started', fmtDate(p.startDate)],
    ['calendar', 'Due', fmtDate(p.dueDate)],
    ['check', 'Finished', fmtDate(p.finishDate)],
    ['clock', 'Time spent', fmtDuration(totalTime(p))],
    ['clock', 'Last worked', timeAgo(p.lastWorkedAt)],
    ['tag', 'Tags', (p.tags || []).join(', ')]
  ];
  pane.innerHTML = `
  <div class="card dl">${rows.map(([ic, k, v]) => `<div class="dl-row">${icon(ic)}<span class="k">${k}</span><span class="v ${v ? '' : 'none'}">${esc(v || '—')}</span></div>`).join('')}</div>
  <section class="block" style="margin-top:16px"><div class="block-head"><h3>Yarn from your stash</h3><a class="btn btn-ghost small" href="#/stash">${icon('stash')}Stash</a></div><div id="yarns"></div></section>
  <a class="btn btn-soft btn-block" style="margin-top:12px" href="#/project/${esc(p.id)}/edit">${icon('edit')}Edit details</a>`;
  // Bu projeye ayrılmış iplikler
  allYarns().then(ys => {
    const mine = ys.map(y => ({ y, a: (y.allocations || []).find(a => a.projectId === p.id) })).filter(x => x.a);
    const el = pane.querySelector('#yarns'); if (!el) return;
    el.innerHTML = mine.length ? `<div class="card list-card">${mine.map(({ y, a }) => `
      <a class="due-row" href="#/stash/${esc(y.id)}"><span class="ysw">${yarnArt(y.color)}</span>
        <span class="grow"><b>${esc(displayName(y))}</b><br><span class="tiny">${esc(y.colorName || weightLabel(y.weight))} · ${fmtSkeins(a.skeins)}${y.metersPerSkein ? ' · ' + fmtLen(a.skeins * y.metersPerSkein) : ''}</span></span>
        ${icon('chev', 'class="ic-more"')}</a>`).join('')}</div>`
      : `<a class="empty-row" href="#/stash">${icon('yarn')}<span><b>No yarn linked yet</b><br><span class="tiny">Open a yarn in your stash and tap “Use in project”</span></span></a>`;
  });
}


/* ============ PROJE BİTİNCE: kullanılan ipliği stoktan düş + kartı paylaş ============ */
// Projeyi kopyalar (sayaç sıfırdan, fotoğraf ve kalıp dosyaları olmadan) ve kopyayı açar
export async function duplicateProject(p) {
  if (!(await canAddProject())) { location.hash = '#/pro/projects'; return; }
  const copy = newProject({ ...structuredClone({ ...p, coverId: null, photoIds: [] }), id: uid(), name: p.name + ' (copy)',
    status: 'planned', timeSpent: 0, timerStart: null, lastWorkedAt: null, createdAt: Date.now(), finishDate: '',
    counter: { rows: 0, stitches: 0, goal: p.counter.goal, history: [] },
    counters: (p.counters || []).map(k => ({ ...k, id: uid(), value: 0, reps: 0 })), reminders: (p.reminders || []).map(r => ({ ...r, id: uid() })),
    // Kopya her zaman kullanıcının kendi projesidir; kalıp dosyaları ve geçmiş aktivite kopyalanmaz
    sample: false, patterns: [], log: {}, startDate: '', dueDate: '' });
  await putProject(copy); toast('Project duplicated'); location.hash = `#/project/${copy.id}`;
}

export async function finishedSheet(p, save) {
  setTimeout(() => confetti(null, { count: 44, spread: 1.3 }), 120);   // bitirdin! kutlama
  const ys = await allYarns();
  const mine = ys.map(y => ({ y, a: (y.allocations || []).find(a => a.projectId === p.id) })).filter(x => x.a && x.a.skeins > 0);
  return new Promise(resolve => {
    const s = sheet(`
      <div class="fin-head"><span class="fin-ic">🎉</span><h2>Finished! Well done</h2></div>
      ${mine.length ? `
        <p class="muted">Update your stash with the yarn this project used:</p>
        <div class="fin-yarns">${mine.map(({ y, a }, i) => `
          <label class="fin-y"><input type="checkbox" data-i="${i}" checked>
            <span class="ysw">${yarnArt(y.color)}</span>
            <span class="grow"><b translate="no">${esc(displayName(y))}</b><br><span class="tiny">${fmtSkeins(a.skeins)}</span></span>
          </label>`).join('')}</div>` : ''}
      <div class="acts">
        <button class="btn btn-primary" data-share>${icon('share')}Share project card</button>
        <button class="btn btn-soft" data-done>${mine.length ? 'Update stash' : 'Done'}</button>
      </div>`, { label: 'Finished' });
    const apply = async () => {
      let n = 0;
      for (const el of $$('.fin-y input:checked', s.el)) {
        const { y, a } = mine[+el.dataset.i];
        y.skeins = Math.max(0, Math.round((y.skeins - a.skeins) * 100) / 100);
        y.allocations = (y.allocations || []).filter(x => x !== a);
        await putYarn(y); n++;
      }
      if (n) toast(n === 1 ? 'Stash updated: 1 yarn' : `Stash updated: ${n} yarns`);
    };
    $('[data-done]', s.el).onclick = async () => { await apply(); s.close(); resolve(); };
    $('[data-share]', s.el).onclick = async () => { await apply(); s.close(); resolve(); shareCard(p); };
  });
}

const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
// Kalıp bağlantısı ekle (web sayfası, video, Ravelry…). Uygulama içinde değil, tarayıcıda açılır.
export function addLink(p, save, done, preset = {}) {
  const s = sheet(`<h2>Add a pattern link</h2>
    <input class="input" id="lUrl" type="url" inputmode="url" placeholder="https://…" value="${esc(preset.url || '')}" style="margin-bottom:8px">
    <input class="input" id="lName" maxlength="80" placeholder="Name (optional)" value="${esc(preset.name || '')}">
    <div class="acts"><button class="btn btn-primary" data-ok>Save link</button><button class="btn btn-soft" data-no>Cancel</button></div>`, { label: 'Pattern link' });
  $('[data-no]', s.el).onclick = s.close;
  $('[data-ok]', s.el).onclick = async () => {
    let url = $('#lUrl', s.el).value.trim();
    if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
    try { const u = new URL(url); if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) throw 0; } catch (e) { toast('Enter a web address, like ravelry.com/patterns/…'); return; }
    (p.links ||= []).push({ id: uid(), url, name: $('#lName', s.el).value.trim(), addedAt: Date.now() });
    await save(); s.close(); toast('Link saved'); done?.();
  };
}


// İlerleme videosu / kolaj
async function story(p) {
  const S = await import('../story.js');
  const { shareBlob } = await import('../shareCard.js');
  const s = sheet(`<h2>Progress video</h2>
    <div class="story-prev"><canvas id="stCv"></canvas></div>
    <div class="story-bar" id="stBar" hidden><i></i><span class="tiny" id="stMsg">Recording your video…</span></div>
    <div class="acts">
      ${S.canRecord() ? `<button class="btn btn-primary" id="stVid">${icon('play')}Save video</button>` : ''}
      <button class="btn btn-soft" id="stCol">${icon('image')}Save collage</button>
    </div>`, { label: 'Progress video' });
  let stop = await S.preview($('#stCv', s.el), p);
  const obs = new MutationObserver(() => { if (!s.el.isConnected) { stop(); obs.disconnect(); } });
  obs.observe(document.body, { childList: true });
  const file = ext => `${(p.name || 'project').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 40) || 'project'} - Loopkeeper.${ext}`;
  $('#stCol', s.el).onclick = async () => { toast(td('Preparing your card…')); shareBlob(await S.makeCollage(p), file('jpg'), p.name); };
  $('#stVid', s.el)?.addEventListener('click', async e => {
    const btn = e.currentTarget; btn.disabled = true; stop();
    const bar = $('#stBar', s.el); bar.hidden = false;
    try {
      const v = await S.makeVideo(p, f => { const i = bar.querySelector('i'); if (i) i.style.width = Math.round(f * 100) + '%'; });
      bar.hidden = true; btn.disabled = false;
      await shareBlob(v.blob, file(v.ext), p.name);
    } catch (err) { bar.hidden = true; btn.disabled = false; toast('Could not make the video. Try the collage instead.'); }
    if (s.el.isConnected) stop = await S.preview($('#stCv', s.el), p);
  });
}
