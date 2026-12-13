// EKRANLAR: İplik stoku — liste, iplik detayı ve ekleme/düzenleme formu.
import { allYarns, getYarn, putYarn, deleteYarnRaw, allProjects, addPhoto, deletePhoto, photoUrl, prefs } from '../db.js';
import { icon } from '../icons.js';
import { esc, $, $$, toast, sheet, confirmSheet, actionMenu, tip } from '../ui.js';
import { WEIGHTS, weightLabel, PRESET_COLORS, newYarn, fmtLen, lenToInput, inputToLen, allocated, available, totalLen, totalGrams,
  fmtSkeins, displayName, pruneAllocations, canAddYarn, yarnArt, units } from '../yarn.js';

const swatch = y => y.photoId ? `<span data-ph="${esc(y.photoId)}">${yarnArt(y.color)}</span>` : yarnArt(y.color);
async function loadPhotos(root) {
  for (const el of $$('[data-ph]', root)) { const u = await photoUrl(el.dataset.ph, 'thumb'); if (u) el.innerHTML = `<img src="${u}" alt="">`; }
}

/* ================= LİSTE ================= */
export async function renderStash(root) {
  const yarns = await pruneAllocations(await allYarns());
  const state = { q: '', w: 'all', sort: prefs.get('stashSort', 'recent') };
  const skeins = yarns.reduce((s, y) => s + y.skeins, 0);
  const len = yarns.reduce((s, y) => s + totalLen(y), 0);
  const free = yarns.reduce((s, y) => s + available(y), 0);

  root.innerHTML = `
  <div class="page">
    <header class="page-head"><h1>Stash</h1>
      <button class="icon-btn" id="sortBtn" aria-label="Sort yarn">${icon('sort')}</button></header>
    ${yarns.length ? `
    <section class="summary">
      <div><b>${Math.round(skeins * 10) / 10}</b><span>skeins</span></div>
      <div><b>${fmtLen(len, true)}</b><span>in total</span></div>
      <div><b>${Math.round(free * 10) / 10}</b><span>skeins free</span></div>
    </section>
    <div class="stack">
      ${tip('stash', 'Open a yarn and tap <b>Use in project</b> to set skeins aside. You’ll always see what’s really free.')}
      <label class="search"><span class="sr">Search yarn</span>${icon('search')}
        <input class="input" id="q" type="search" placeholder="Search brand, colour, fibre…" autocomplete="off"></label>
      <div class="chips" id="wf"></div>
    </div>
    <div class="ygrid" id="grid"></div>` : `
    <div class="empty">
      <div class="yarn-hero">${yarnArt('#e8743b')}</div>
      <h2>Build your yarn stash</h2>
      <p>Keep every skein with its colour, weight, dye lot and length — and see what’s free for your next project.</p>
      <a class="btn btn-primary" href="#/stash/new">${icon('plus')}Add yarn</a>
    </div>`}
  </div>
  ${yarns.length ? `<a class="btn btn-primary fab" href="#/stash/new">${icon('plus')}Add yarn</a>` : ''}`;
  if (!yarns.length) return;

  const usedWeights = WEIGHTS.filter(([k]) => yarns.some(y => y.weight === k));
  const SORTS = { recent: ['Recently added', (a, b) => b.createdAt - a.createdAt], name: ['Brand (A–Z)', (a, b) => displayName(a).localeCompare(displayName(b))],
    most: ['Most skeins', (a, b) => b.skeins - a.skeins], color: ['Colour', (a, b) => a.color.localeCompare(b.color)] };
  const draw = async () => {
    $('#wf', root).innerHTML = [['all', 'All'], ...usedWeights].map(([k, l]) =>
      `<button class="chip ${state.w === k ? 'on' : ''}" data-w="${k}">${l} <b>${k === 'all' ? yarns.length : yarns.filter(y => y.weight === k).length}</b></button>`).join('');
    const q = state.q.trim().toLowerCase();
    const list = yarns.filter(y => state.w === 'all' || y.weight === state.w)
      .filter(y => !q || [y.brand, y.name, y.colorName, y.fiber, y.dyeLot, y.location].join(' ').toLowerCase().includes(q))
      .sort(SORTS[state.sort][1]);
    $('#grid', root).innerHTML = list.length ? list.map(y => {
      const used = allocated(y);
      return `<a class="ycard" href="#/stash/${esc(y.id)}">
        <div class="ycard-img">${swatch(y)}${used ? `<span class="ybadge">${used >= y.skeins ? 'All in use' : `${used} in use`}</span>` : ''}</div>
        <div class="ycard-body">
          <b>${esc(displayName(y))}</b>
          <span class="tiny">${esc(y.colorName || '')}${y.colorName ? ' · ' : ''}${weightLabel(y.weight)}</span>
          <span class="ycard-amt">${fmtSkeins(y.skeins)}${y.metersPerSkein ? ` · ${fmtLen(totalLen(y))}` : ''}</span>
        </div></a>`;
    }).join('') : `<p class="muted none">No yarn matches${q ? ` “${esc(state.q)}”` : ''}.</p>`;
    loadPhotos(root);
  };
  $('#q', root).oninput = e => { state.q = e.target.value; draw(); };
  $('#wf', root).onclick = e => { const b = e.target.closest('[data-w]'); if (b) { state.w = b.dataset.w; draw(); } };
  $('#sortBtn', root).onclick = () => actionMenu('Sort by', Object.entries(SORTS).map(([k, [l]]) => ({
    label: l + (state.sort === k ? '  ✓' : ''), icon: 'sort', run: () => { state.sort = k; prefs.set('stashSort', k); draw(); } })));
  draw();
}

/* ================= DETAY ================= */
export async function renderYarn(root, id) {
  const y = await getYarn(id);
  if (!y) { location.hash = '#/stash'; return; }
  await pruneAllocations([y]);
  const projects = await allProjects();
  const pname = pid => projects.find(p => p.id === pid)?.name || 'Project';

  const draw = () => {
    const used = allocated(y), free = available(y);
    root.innerHTML = `
    <div class="detail">
      <div class="hero yhero">${swatch(y)}
        <div class="hero-bar">
          <a class="icon-btn on-photo" href="#/stash" aria-label="Back to stash">${icon('back')}</a><span class="grow"></span>
          <a class="icon-btn on-photo" href="#/stash/${esc(y.id)}/edit" aria-label="Edit yarn">${icon('edit')}</a>
          <button class="icon-btn on-photo" id="more" aria-label="More">${icon('more')}</button>
        </div>
      </div>
      <div class="page detail-body">
        <div class="title-block">
          <div class="row wrap"><span class="pill st-planned">${weightLabel(y.weight)}</span>${y.colorName ? `<span class="craft"><i class="dot" style="background:${esc(y.color)}"></i>${esc(y.colorName)}</span>` : ''}</div>
          <h1>${esc(displayName(y))}</h1>
        </div>

        <div class="card qty">
          <div class="qty-main">
            <button class="round soft" id="dec" aria-label="Remove half a skein">${icon('minus')}</button>
            <div class="qty-num"><b>${Math.round(y.skeins * 100) / 100}</b><span class="tiny">skeins in stash</span></div>
            <button class="round" id="inc" aria-label="Add one skein">${icon('plus')}</button>
          </div>
          <div class="qty-bar" aria-label="${used} of ${y.skeins} skeins in use"><i style="width:${y.skeins ? Math.min(100, used / y.skeins * 100) : 0}%"></i></div>
          <div class="qty-legend"><span><i class="lg used"></i>${used} in use</span><span><i class="lg free"></i>${free} free</span>
            ${y.metersPerSkein ? `<span class="grow" style="text-align:right">${fmtLen(free * y.metersPerSkein)} free</span>` : ''}</div>
        </div>

        <section class="block">
          <div class="block-head"><h3>Used in</h3><button class="btn btn-ghost small" id="use">${icon('plus')}Use in project</button></div>
          ${(y.allocations || []).length ? `<div class="card list-card">${y.allocations.map((a, i) => `
            <div class="due-row"><span class="grow"><a href="#/project/${esc(a.projectId)}" class="ink"><b>${esc(pname(a.projectId))}</b></a><br>
              <span class="tiny">${fmtSkeins(a.skeins)}${y.metersPerSkein ? ` · ${fmtLen(a.skeins * y.metersPerSkein)}` : ''}</span></span>
              <button class="icon-btn" data-rm="${i}" aria-label="Release from project">${icon('close')}</button></div>`).join('')}</div>` :
            `<button class="empty-row" id="use2">${icon('projects')}<span><b>Not used yet</b><br><span class="tiny">Set skeins aside for a project so you know what’s really free</span></span></button>`}
        </section>

        <div class="card dl" style="margin-top:12px">${[
          ['yarn', 'Fibre', y.fiber], ['tag', 'Dye lot', y.dyeLot],
          ['sort', 'Per skein', [y.metersPerSkein ? fmtLen(y.metersPerSkein) : '', y.gramsPerSkein ? y.gramsPerSkein + ' g' : ''].filter(Boolean).join(' · ')],
          ['stats', 'Total', [y.metersPerSkein ? fmtLen(totalLen(y)) : '', y.gramsPerSkein ? Math.round(totalGrams(y)) + ' g' : ''].filter(Boolean).join(' · ')],
          ['stash', 'Stored in', y.location], ['note', 'Notes', y.notes]
        ].map(([ic, k, v]) => `<div class="dl-row">${icon(ic)}<span class="k">${k}</span><span class="v ${v ? '' : 'none'}">${esc(v || '—')}</span></div>`).join('')}</div>
      </div>
    </div>`;
    loadPhotos(root);

    const setSkeins = n => { y.skeins = Math.max(0, Math.round(n * 100) / 100); putYarn(y); draw(); };
    $('#inc', root).onclick = () => setSkeins(y.skeins + 1);
    $('#dec', root).onclick = () => setSkeins(y.skeins - (y.skeins % 1 ? y.skeins % 1 : y.skeins >= 1 ? .5 : y.skeins));
    $$('[data-rm]', root).forEach(b => b.onclick = async () => { y.allocations.splice(+b.dataset.rm, 1); await putYarn(y); toast('Released back to stash'); draw(); });
    const use = () => {
      const open = projects.filter(p => p.status !== 'done');
      if (!open.length) { toast('Create a project first'); return; }
      const s = sheet(`<h2>Use in a project</h2>
        <div class="stack">
          <label class="field"><span>Project</span><select class="input select" id="pp">${open.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label>
          <label class="field"><span>Skeins</span><input class="input" id="sk" type="number" inputmode="decimal" min="0.25" step="0.25" value="${Math.min(1, available(y)) || 1}"></label>
          <p class="tiny">${available(y)} skeins free in your stash</p>
        </div>
        <div class="acts"><button class="btn btn-primary" data-ok>Set aside</button><button class="btn btn-soft" data-no>Cancel</button></div>`, { label: 'Use in project' });
      $('[data-no]', s.el).onclick = s.close;
      $('[data-ok]', s.el).onclick = async () => {
        const pid = $('#pp', s.el).value, n = Math.max(0, parseFloat($('#sk', s.el).value) || 0);
        if (!n) return;
        const ex = y.allocations.find(a => a.projectId === pid);
        if (ex) ex.skeins = Math.round((ex.skeins + n) * 100) / 100; else y.allocations.push({ projectId: pid, skeins: n });
        await putYarn(y); s.close(); toast(allocated(y) > y.skeins ? 'Set aside — that’s more than you have in stash' : 'Set aside for project'); draw();
      };
    };
    $('#use', root).onclick = use; $('#use2', root)?.addEventListener('click', use);
    $('#more', root).onclick = () => actionMenu('Yarn', [
      { label: 'Edit yarn', icon: 'edit', run: () => location.hash = `#/stash/${y.id}/edit` },
      { label: 'Delete yarn', icon: 'trash', danger: true, run: async () => {
        if (!(await confirmSheet({ title: 'Delete this yarn?', text: `“${displayName(y)}” will be removed from your stash.`, ok: 'Delete', danger: true }))) return;
        if (y.photoId) await deletePhoto(y.photoId);
        await deleteYarnRaw(y.id); toast('Yarn deleted'); location.hash = '#/stash';
      } }
    ]);
  };
  draw();
}

/* ================= FORM ================= */
export async function renderYarnForm(root, id) {
  const editing = !!id;
  if (!editing && !(await canAddYarn())) { location.replace('#/pro/feature'); return; }
  const y = editing ? await getYarn(id) : newYarn();
  if (!y) { location.hash = '#/stash'; return; }
  let pending = null, removePhoto = false;
  const U = units() === 'imperial' ? 'yd' : 'm';

  root.innerHTML = `
  <div class="page form-page">
    <header class="page-head">
      <a class="icon-btn" href="${editing ? `#/stash/${esc(y.id)}` : '#/stash'}" aria-label="Cancel">${icon('close')}</a>
      <h1 class="h-sm">${editing ? 'Edit yarn' : 'Add yarn'}</h1>
      <button class="btn btn-primary" id="save" style="min-height:44px">Save</button>
    </header>
    <form id="f" class="stack" novalidate>
      <div class="cover-pick">
        <div class="cover-prev yprev" id="prev">${yarnArt(y.color)}</div>
        <div class="cover-acts">
          <label class="btn btn-soft">${icon('camera')}<span id="phLbl">${y.photoId ? 'Change photo' : 'Add a photo'}</span><input type="file" accept="image/*" id="phIn" class="sr"></label>
          <button type="button" class="btn btn-ghost" id="phRm" ${y.photoId ? '' : 'hidden'}>Remove photo</button>
        </div>
      </div>

      <div class="field"><span>Colour</span>
        <div class="swatches" id="sw">${PRESET_COLORS.map(c => `<button type="button" class="swb ${c === y.color ? 'on' : ''}" data-c="${c}" style="background:${c}" aria-label="Colour ${c}"></button>`).join('')}
          <label class="swb custom" aria-label="Pick any colour">${icon('plus')}<input type="color" id="cc" value="${esc(y.color)}" class="sr"></label></div></div>

      <div class="grid2">
        <label class="field"><span>Brand</span><input class="input" name="brand" maxlength="40" value="${esc(y.brand)}" placeholder="e.g. Hearthside"></label>
        <label class="field"><span>Yarn name</span><input class="input" name="name" maxlength="50" value="${esc(y.name)}" placeholder="e.g. Merino DK"></label>
      </div>
      <p class="err" id="nameErr" hidden>Add a brand or a yarn name.</p>
      <label class="field"><span>Colour name</span><input class="input" name="colorName" maxlength="40" value="${esc(y.colorName)}" placeholder="e.g. Rust, 1023"></label>

      <label class="field"><span>Weight</span><select class="input select" name="weight">${WEIGHTS.map(([k, l]) => `<option value="${k}" ${y.weight === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>

      <div class="grid2">
        <label class="field"><span>Skeins</span><input class="input" name="skeins" type="number" inputmode="decimal" min="0" step="0.25" value="${y.skeins}"></label>
        <label class="field"><span>Grams per skein</span><input class="input" name="grams" type="number" inputmode="numeric" min="0" value="${y.gramsPerSkein || ''}" placeholder="100"></label>
      </div>
      <label class="field"><span>Length per skein (${U})</span><input class="input" name="len" type="number" inputmode="numeric" min="0" value="${lenToInput(y.metersPerSkein)}" placeholder="From the label, e.g. 200"></label>

      <div class="grid2">
        <label class="field"><span>Fibre</span><input class="input" name="fiber" maxlength="60" value="${esc(y.fiber)}" placeholder="e.g. 100% wool"></label>
        <label class="field"><span>Dye lot</span><input class="input" name="dyeLot" maxlength="30" value="${esc(y.dyeLot)}" placeholder="Optional"></label>
      </div>
      <label class="field"><span>Stored in</span><input class="input" name="location" maxlength="60" value="${esc(y.location)}" placeholder="e.g. Blue box, shelf 2"></label>
      <label class="field"><span>Notes</span><textarea class="textarea" name="notes" maxlength="2000" style="min-height:100px">${esc(y.notes)}</textarea></label>
      <button class="btn btn-primary btn-block" type="submit">${editing ? 'Save changes' : 'Add to stash'}</button>
    </form>
  </div>`;

  const f = $('#f', root);
  const preview = () => { if (!pending && (!y.photoId || removePhoto)) $('#prev', root).innerHTML = yarnArt(y.color); };
  if (y.photoId) photoUrl(y.photoId, 'full').then(u => { if (u) $('#prev', root).innerHTML = `<img src="${u}" alt="">`; });
  const pick = c => { y.color = c; $$('.swb', root).forEach(b => b.classList.toggle('on', b.dataset.c === c)); preview(); };
  $('#sw', root).onclick = e => { const b = e.target.closest('[data-c]'); if (b) pick(b.dataset.c); };
  $('#cc', root).oninput = e => pick(e.target.value);
  $('#phIn', root).onchange = e => {
    const file = e.target.files[0]; if (!file) return;
    pending = file; removePhoto = false;
    $('#prev', root).innerHTML = `<img src="${URL.createObjectURL(file)}" alt="">`; $('#phLbl', root).textContent = 'Change photo'; $('#phRm', root).hidden = false;
  };
  $('#phRm', root).onclick = () => { pending = null; removePhoto = true; preview(); $('#phLbl', root).textContent = 'Add a photo'; $('#phRm', root).hidden = true; };

  const save = async e => {
    e?.preventDefault();
    if (!f.brand.value.trim() && !f.name.value.trim()) { $('#nameErr', root).hidden = false; f.brand.focus(); return; }
    Object.assign(y, {
      brand: f.brand.value.trim(), name: f.name.value.trim(), colorName: f.colorName.value.trim(), weight: f.weight.value,
      skeins: Math.max(0, parseFloat(f.skeins.value) || 0), gramsPerSkein: Math.max(0, parseFloat(f.grams.value) || 0),
      metersPerSkein: inputToLen(f.len.value), fiber: f.fiber.value.trim(), dyeLot: f.dyeLot.value.trim(),
      location: f.location.value.trim(), notes: f.notes.value
    });
    $('#save', root).disabled = true;
    try {
      if (removePhoto && y.photoId) { await deletePhoto(y.photoId); y.photoId = null; }
      if (pending) { if (y.photoId) await deletePhoto(y.photoId); y.photoId = (await addPhoto('yarn:' + y.id, pending)).id; }
      y.sample = false;
      await putYarn(y); toast(editing ? 'Yarn saved' : 'Added to stash'); location.hash = `#/stash/${y.id}`;
    } catch (err) { $('#save', root).disabled = false; toast('Could not save'); }
  };
  f.onsubmit = save; $('#save', root).onclick = save;
}
