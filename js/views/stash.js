import { mascot } from '../mascot.js';
import { isNative, N } from '../native.js';
import { parseLabel, imageToData } from '../label.js';
// EKRANLAR: İplik stoku — liste, iplik detayı ve ekleme/düzenleme formu.
import { td } from '../i18n.js';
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
    <header class="page-head"><h1 class="grow">Stash${mascot('paw')}</h1>
      <a class="icon-btn lbl cart" href="#/stash/shop">${icon('cart')}<span class="ib-lbl">Shopping list</span>${shopOpen() ? `<span class="badge">${shopOpen()}</span>` : ''}</a>
      <button class="icon-btn lbl" id="sortBtn">${icon('sort')}<span class="ib-lbl">Sort</span></button></header>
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
      <div class="empty-photo"><img src="img/photos/empty-stash.jpg" alt=""></div>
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
      .filter(y => !q || [y.brand, y.name, y.colorName, y.fiber, y.dyeLot, y.location].map(s => s ? s + ' ' + td(String(s)) : '').join(' ').toLowerCase().includes(q))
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
    const use = () => useInProject(y, projects, draw);
    $('#use', root).onclick = use; $('#use2', root)?.addEventListener('click', use);
    $('#more', root).onclick = () => actionMenu('Yarn', [
      { label: 'Edit yarn', icon: 'edit', run: () => location.hash = `#/stash/${y.id}/edit` },
      { label: 'Add to shopping list', icon: 'cart', run: () => { shopAdd([displayName(y), y.colorName, y.dyeLot ? 'lot ' + y.dyeLot : ''].filter(Boolean).join(' · ')); toast('Added to shopping list'); } },
      { label: 'Delete yarn', icon: 'trash', danger: true, run: async () => {
        if (!(await confirmSheet({ title: 'Delete this yarn?', text: `“${displayName(y)}” will be removed from your stash.`, ok: 'Delete', danger: true }))) return;
        if (y.photoId) await deletePhoto(y.photoId);
        await deleteYarnRaw(y.id); toast('Yarn deleted'); location.hash = '#/stash';
      } }
    ]);
  };
  draw();
}

// "Projede kullan" penceresi (iplik ekranı ve basılı tutma menüsü kullanır)
export function useInProject(y, projects, onDone = () => {}) {
  const open = projects.filter(p => p.status !== 'done');
  if (!open.length) { toast('Create a project first'); return; }
  const s = sheet(`<h2>Use in a project</h2>
    <div class="stack">
      <label class="field"><span>Project</span><select class="input select" id="pp">${open.map(p => `<option value="${esc(p.id)}">${esc(td(p.name))}</option>`).join('')}</select></label>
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
    await putYarn(y); s.close(); toast(allocated(y) > y.skeins ? 'Set aside — that’s more than you have in stash' : 'Set aside for project'); onDone();
  };
}

/* ================= FORM ================= */
export async function renderYarnForm(root, id) {
  const editing = !!id;
  if (!editing && !(await canAddYarn())) { location.replace('#/pro/feature'); return; }
  const y = editing ? await getYarn(id) : newYarn();
  // Renk paleti aracından gelen renk
  if (!editing && prefs.get('draftColor', null)) { y.color = prefs.get('draftColor'); prefs.set('draftColor', null); }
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
      ${isNative ? `<label class="card scan-card" id="scanBox">${icon('scan')}<span class="grow"><b>Scan the label</b><br><span class="tiny" id="scanMsg">Take a photo of the yarn label and we’ll fill in the details</span></span>${icon('camera')}<input type="file" accept="image/*" capture="environment" id="scanIn" class="sr"></label>` : ''}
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

  $('#scanIn', root)?.addEventListener('change', async e => {
    const file = e.target.files[0]; if (!file) return;
    const box = $('#scanBox', root), msg = $('#scanMsg', root);
    box.classList.add('busy'); msg.textContent = td('Reading the label…');
    try {
      if (typeof N?.recognizeText !== 'function') throw Object.assign(new Error('old'), { code: 'UNIMPLEMENTED' });
      const r = await N.recognizeText({ data: await imageToData(file) });
      const d = parseLabel(r.text, r.lines || []);
      const set = (name, v) => { if (v != null && v !== '' && f[name]) { f[name].value = v; f[name].classList.add('filled'); } };
      set('brand', d.brand); set('name', d.name); set('colorName', d.colorName); set('dyeLot', d.dyeLot);
      set('grams', d.grams); if (d.meters) set('len', lenToInput(d.meters)); set('fiber', d.fiber); if (d.weight) set('weight', d.weight);
      if (d.needleText && !/mm/i.test(f.notes.value)) f.notes.value = (f.notes.value ? f.notes.value + '\n' : '') + td('Needles') + ': ' + d.needleText;
      if (!pending && !y.photoId) { pending = file; $('#prev', root).innerHTML = `<img src="${URL.createObjectURL(file)}" alt="">`; $('#phLbl', root).textContent = td('Change photo'); $('#phRm', root).hidden = false; }
      const n = ['brand', 'name', 'colorName', 'dyeLot', 'grams', 'meters', 'fiber', 'weight'].filter(k => d[k] != null).length;
      msg.textContent = n ? td('Filled in from the label. Check the details before saving.') : td('Couldn’t read the label. Try a sharper photo in good light.');
      if (n) $('#nameErr', root).hidden = true;
    } catch (err) {
      msg.textContent = err?.code === 'UNIMPLEMENTED' || /not implemented/i.test(err?.message || '') ? td('Update Loopkeeper from Google Play to scan labels') : td('Couldn’t read the label. Try a sharper photo in good light.');
    }
    box.classList.remove('busy'); e.target.value = '';
  });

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

/* ================= ALIŞVERİŞ LİSTESİ ================= */
// Liste küçük olduğu için tercihlerde saklanır: [{ id, text, done }]
const shopGet = () => { const l = prefs.get('shop', []); return Array.isArray(l) ? l.filter(x => x && typeof x.text === 'string').slice(0, 300) : []; };
const shopSet = l => prefs.set('shop', l.map(x => ({ id: String(x.id).slice(0, 20), text: String(x.text).slice(0, 120), done: !!x.done })));
const shopOpen = () => shopGet().filter(x => !x.done).length;
export function shopAdd(text) { const l = shopGet(); l.unshift({ id: Date.now().toString(36), text, done: false }); shopSet(l); }

export function renderShop(root) {
  const draw = () => {
    const l = shopGet(), open = l.filter(x => !x.done), done = l.filter(x => x.done);
    const row = x => `<label class="shop-row ${x.done ? 'done' : ''}"><input type="checkbox" data-id="${esc(x.id)}" ${x.done ? 'checked' : ''}><i class="cb"></i><span class="grow">${esc(x.text)}</span>
      <button class="icon-btn" data-del="${esc(x.id)}" aria-label="Remove">${icon('close')}</button></label>`;
    root.innerHTML = `
    <div class="page">
      <header class="page-head"><a class="icon-btn" href="#/stash" aria-label="Back to stash">${icon('back')}</a>
        <div class="grow"><h1 class="h-sm">Shopping list</h1><p class="sub">${open.length} to buy</p></div></header>
      <form class="shop-add" id="add"><input class="input" id="txt" maxlength="120" placeholder="Add yarn, needles, buttons…" autocomplete="off"><button class="btn btn-primary" aria-label="Add">${icon('plus')}</button></form>
      ${l.length ? `<div class="card list-card shop">${open.map(row).join('')}${done.length ? `<p class="set-h" style="margin:14px 0 4px">Bought</p>${done.map(row).join('')}` : ''}</div>
        ${done.length ? `<button class="btn btn-ghost btn-block" id="clear" style="margin-top:8px">Clear bought items</button>` : ''}`
        : `<div class="empty"><div class="empty-photo"><img src="img/photos/empty-shop.jpg" alt=""></div><h2>Nothing to buy yet</h2><p>Add items here, or open a yarn and choose “Add to shopping list”.</p></div>`}
    </div>`;
    $('#add', root).onsubmit = e => { e.preventDefault(); const v = $('#txt', root).value.trim(); if (!v) return; shopAdd(v); draw(); $('#txt', root).focus(); };
    $$('[data-id]', root).forEach(cb => cb.onchange = () => { const l2 = shopGet(); const it = l2.find(x => x.id === cb.dataset.id); if (it) it.done = cb.checked; shopSet(l2); draw(); });
    $$('[data-del]', root).forEach(b => b.onclick = e => { e.preventDefault(); shopSet(shopGet().filter(x => x.id !== b.dataset.del)); draw(); });
    $('#clear', root)?.addEventListener('click', () => { shopSet(shopGet().filter(x => !x.done)); draw(); });
  };
  draw();
}
