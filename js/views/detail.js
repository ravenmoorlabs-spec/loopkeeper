// EKRAN: Proje detayı — sayaç, çalışma süresi, fotoğraflar, notlar ve bilgiler.
import { getProject, putProject, deleteProject, addPhoto, deletePhoto, photoUrl, prefs, uid } from '../db.js';
import { icon } from '../icons.js';
import { esc, $, $$, STATUS, CRAFT, pill, fmtDate, fmtDuration, fmtClock, timeAgo, coverArt, toast, sheet, confirmSheet, actionMenu, buzz, today } from '../ui.js';
import { totalTime, progress, touch, newProject } from '../model.js';

const TABS = [['counter', 'Counter'], ['photos', 'Photos'], ['notes', 'Notes'], ['details', 'Details']];

export async function renderDetail(root, id, tab) {
  const p = await getProject(id);
  if (!p) { root.innerHTML = `<div class="page"><div class="empty"><h2>Project not found</h2><p>It may have been deleted.</p><a class="btn btn-primary" href="#/projects">Back to projects</a></div></div>`; return; }
  tab = TABS.some(t => t[0] === tab) ? tab : 'counter';

  // Kayıtları sırayla yap (hızlı dokunuşlarda veriler karışmasın)
  let chain = Promise.resolve();
  const save = () => (chain = chain.then(() => putProject(p)).catch(() => toast('Could not save')));

  root.innerHTML = `
  <div class="detail">
    <div class="hero" id="hero">${coverArt(p.name, p.craft)}
      <div class="hero-bar">
        <a class="icon-btn on-photo" href="#/projects" aria-label="Back to projects">${icon('back')}</a>
        <span class="grow"></span>
        <a class="icon-btn on-photo" href="#/project/${esc(p.id)}/edit" aria-label="Edit project">${icon('edit')}</a>
        <button class="icon-btn on-photo" id="more" aria-label="More actions">${icon('more')}</button>
      </div>
    </div>
    <div class="page detail-body">
      <div class="title-block">
        <div class="row wrap">${pill(p.status)}<span class="craft">${icon(CRAFT[p.craft]?.icon || 'yarn')}${CRAFT[p.craft]?.label || ''}</span>
          ${p.dueDate ? `<span class="craft">${icon('calendar')}Due ${fmtDate(p.dueDate)}</span>` : ''}</div>
        <h1>${esc(p.name)}</h1>
      </div>
      <nav class="tabs" role="tablist" aria-label="Project sections">${TABS.map(([k, l]) =>
        `<button role="tab" data-t="${k}" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}">${l}${k === 'photos' && p.photoIds.length ? ` <b>${p.photoIds.length}</b>` : ''}</button>`).join('')}</nav>
      <section id="pane"></section>
    </div>
  </div>`;

  if (p.coverId) photoUrl(p.coverId, 'full').then(u => { if (u) $('#hero', root).insertAdjacentHTML('afterbegin', `<img src="${u}" alt="">`); });

  let cleanup = () => {};
  const show = t => {
    cleanup(); cleanup = () => {};
    tab = t;
    $$('.tabs button', root).forEach(b => { const on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    const pane = $('#pane', root);
    cleanup = ({ counter: paneCounter, photos: panePhotos, notes: paneNotes, details: paneDetails })[t](pane, p, save) || (() => {});
  };
  $('.tabs', root).onclick = e => { const b = e.target.closest('[data-t]'); if (b) show(b.dataset.t); };

  // "Daha fazla" menüsü
  $('#more', root).onclick = () => actionMenu('Project actions', [
    { label: 'Edit project', icon: 'edit', run: () => location.hash = `#/project/${p.id}/edit` },
    ...(p.status !== 'done' ? [{ label: 'Mark as finished', icon: 'check', run: async () => {
      p.status = 'done'; p.finishDate = today(); stopTimer(p); await save(); toast('Finished! Well done 🎉'); window.dispatchEvent(new Event('hashchange'));
    } }] : [{ label: 'Mark as in progress', icon: 'play', run: async () => {
      p.status = 'active'; p.finishDate = ''; await save(); window.dispatchEvent(new Event('hashchange'));
    } }]),
    { label: 'Duplicate', icon: 'copy', run: async () => {
      const copy = newProject({ ...structuredClone({ ...p, coverId: null, photoIds: [] }), id: uid(), name: p.name + ' (copy)',
        status: 'planned', timeSpent: 0, timerStart: null, lastWorkedAt: null, createdAt: Date.now(), finishDate: '',
        counter: { rows: 0, stitches: 0, goal: p.counter.goal, history: [] } });
      await putProject(copy); toast('Project duplicated'); location.hash = `#/project/${copy.id}`;
    } },
    { label: 'Delete project', icon: 'trash', danger: true, run: async () => {
      const ok = await confirmSheet({ title: 'Delete this project?', text: `“${p.name}”, its counter, photos and notes will be removed for good.`, ok: 'Delete', danger: true });
      if (!ok) return;
      await deleteProject(p.id); toast('Project deleted'); location.hash = '#/projects';
    } }
  ]);

  show(tab);
  return () => cleanup();
}

/* ============ SEKME: SAYAÇ ============ */
function stopTimer(p) {
  if (p.timerStart) { p.timeSpent += Date.now() - p.timerStart; p.timerStart = null; }
}

function paneCounter(pane, p, save) {
  const c = p.counter;
  pane.innerHTML = `
  <div class="stack">
    <div class="card counter">
      <div class="counter-top"><span class="label">Rows</span>
        <button class="btn btn-ghost small" id="setRows">${icon('edit')}Set</button></div>
      <output class="big" id="rows" aria-live="polite">${c.rows}</output>
      <div class="goal" id="goalLine"></div>
      <button class="tap" id="plus" aria-label="Add one row">${icon('plus')}<span>Row</span></button>
      <div class="ctl">
        <button class="btn btn-soft" id="minus" aria-label="Remove one row">${icon('minus')}1</button>
        <button class="btn btn-soft" id="undo">${icon('undo')}Undo</button>
        <button class="btn btn-soft" id="reset">${icon('reset')}Reset</button>
      </div>
    </div>

    <div class="card">
      <div class="card-head"><h3 class="grow">Stitches</h3><span class="tiny">Resets each new row</span></div>
      <div class="mini">
        <button class="round soft" id="stMinus" aria-label="Remove one stitch">${icon('minus')}</button>
        <output class="mid" id="st">${c.stitches}</output>
        <button class="round" id="stPlus" aria-label="Add one stitch">${icon('plus')}</button>
      </div>
    </div>

    <div class="card timer">
      <div class="card-head"><h3 class="grow">Work timer</h3><span class="tiny" id="total"></span></div>
      <div class="row">
        <output class="clock" id="clock">0:00</output>
        <button class="btn ${p.timerStart ? 'btn-dark' : 'btn-primary'}" id="timerBtn">${p.timerStart ? icon('pause') + 'Pause' : icon('play') + 'Start'}</button>
      </div>
    </div>

    <label class="card toggle">
      ${icon('screen')}<span class="grow"><b>Keep screen on</b><br><span class="tiny">While this project is open</span></span>
      <input type="checkbox" id="awake" ${prefs.get('keepAwake', true) ? 'checked' : ''}><i></i>
    </label>
  </div>`;

  const draw = () => {
    $('#rows', pane).textContent = c.rows;
    $('#st', pane).textContent = c.stitches;
    $('#undo', pane).disabled = !c.history.length;
    const pct = progress(p);
    $('#goalLine', pane).innerHTML = pct === null ? `<button class="link" id="addGoal">Set a row goal</button>` :
      `<div class="meter"><i style="width:${pct}%"></i></div><p class="tiny">${c.rows >= c.goal ? '<b class="ink">Goal reached!</b>' : `${c.goal - c.rows} rows to go`} · ${pct}% of ${c.goal}</p>`;
    const g = $('#addGoal', pane); if (g) g.onclick = askGoal;
  };

  const setRows = (n, buzzMs = 12) => {
    c.history.push([c.rows, c.stitches]); if (c.history.length > 100) c.history.shift();
    c.rows = Math.max(0, n); c.stitches = 0;
    if (touch(p)) toast('Marked as in progress');
    save(); draw(); buzz(buzzMs);
  };
  $('#plus', pane).onclick = () => setRows(c.rows + 1);
  $('#minus', pane).onclick = () => setRows(c.rows - 1, 30);
  $('#undo', pane).onclick = () => { const h = c.history.pop(); if (!h) return; [c.rows, c.stitches] = h; save(); draw(); };
  $('#reset', pane).onclick = async () => {
    if (await confirmSheet({ title: 'Reset rows to 0?', text: 'You can still undo this.', ok: 'Reset' })) setRows(0, 40);
  };
  $('#stPlus', pane).onclick = () => { c.stitches++; touch(p); save(); draw(); buzz(8); };
  $('#stMinus', pane).onclick = () => { c.stitches = Math.max(0, c.stitches - 1); save(); draw(); };

  // Sayıyı elle girme / hedef koyma
  const askNumber = (title, value, onOk) => {
    const s = sheet(`<h2>${esc(title)}</h2><input class="input" type="number" inputmode="numeric" min="0" max="99999" value="${value || ''}">
      <div class="acts"><button class="btn btn-primary" data-ok>Save</button><button class="btn btn-soft" data-no>Cancel</button></div>`, { label: title });
    const inp = $('input', s.el);
    const ok = () => { onOk(Math.max(0, parseInt(inp.value) || 0)); s.close(); };
    $('[data-ok]', s.el).onclick = ok;
    inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
    $('[data-no]', s.el).onclick = s.close;
  };
  const askGoal = () => askNumber('Row goal', c.goal, n => { c.goal = n; save(); draw(); });
  $('#setRows', pane).onclick = () => askNumber('Set row count', c.rows, n => setRows(n));

  // Çalışma süresi sayacı
  const tick = () => {
    const run = p.timerStart ? Date.now() - p.timerStart : 0;
    $('#clock', pane).textContent = fmtClock(run);
    $('#clock', pane).classList.toggle('live', !!p.timerStart);
    $('#total', pane).textContent = 'Total ' + fmtDuration(totalTime(p));
  };
  $('#timerBtn', pane).onclick = e => {
    if (p.timerStart) { stopTimer(p); toast('Session saved'); }
    else { p.timerStart = Date.now(); touch(p); }
    e.currentTarget.className = 'btn ' + (p.timerStart ? 'btn-dark' : 'btn-primary');
    e.currentTarget.innerHTML = p.timerStart ? icon('pause') + 'Pause' : icon('play') + 'Start';
    save(); tick();
  };
  const iv = setInterval(tick, 500);

  // Ekranı açık tut (Wake Lock)
  let lock = null;
  const want = () => $('#awake', pane)?.checked;
  const acquire = async () => { try { if (want() && !lock && 'wakeLock' in navigator && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch (e) {} };
  const release = () => { try { lock?.release(); } catch (e) {} lock = null; };
  const onVis = () => { if (document.visibilityState === 'visible') acquire(); };
  $('#awake', pane).onchange = e => { prefs.set('keepAwake', e.target.checked); e.target.checked ? acquire() : release(); };
  document.addEventListener('visibilitychange', onVis);
  acquire();

  draw(); tick();
  return () => { clearInterval(iv); release(); document.removeEventListener('visibilitychange', onVis); };
}

/* ============ SEKME: FOTOĞRAFLAR ============ */
function panePhotos(pane, p, save) {
  const draw = async () => {
    pane.innerHTML = `
    <div class="photo-grid">
      <label class="ph-add">${icon('camera')}<span>Add photos</span><input type="file" accept="image/*" multiple class="sr" id="phIn"></label>
      ${p.photoIds.map(pid => `<button class="ph" data-id="${esc(pid)}" aria-label="Open photo">${pid === p.coverId ? `<span class="ph-badge">Cover</span>` : ''}</button>`).join('')}
    </div>
    ${p.photoIds.length ? '' : '<p class="muted center">Snap your progress — the first photo becomes the cover.</p>'}`;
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
  <a class="btn btn-soft btn-block" style="margin-top:12px" href="#/project/${esc(p.id)}/edit">${icon('edit')}Edit details</a>`;
}
