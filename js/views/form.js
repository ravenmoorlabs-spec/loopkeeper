// EKRAN: Yeni proje oluşturma ve projeyi düzenleme formu.
import { PROJECT_COLORS } from '../fx.js';
import { getProject, putProject, addPhoto, deletePhoto, photoUrl } from '../db.js';
import { icon } from '../icons.js';
import { esc, $, $$, STATUS, CRAFT, today, toast, coverArt } from '../ui.js';
import { newProject } from '../model.js';

export async function renderForm(root, id) {
  const editing = !!id;
  const p = editing ? await getProject(id) : newProject({ startDate: today() });
  if (!p) { location.hash = '#/projects'; return; }
  let pendingCover = null;          // seçilen ama henüz kaydedilmemiş kapak fotoğrafı
  let removeCover = false;

  root.innerHTML = `
  <div class="page form-page">
    <header class="page-head">
      <a class="icon-btn" href="${editing ? `#/project/${esc(p.id)}` : '#/projects'}" aria-label="Cancel">${icon('close')}</a>
      <h1 class="h-sm">${editing ? 'Edit project' : 'New project'}</h1>
      <button class="btn btn-primary" id="save" style="min-height:44px">Save</button>
    </header>

    ${editing ? '' : `<a class="lib-link lib-link-new" href="#/library">${icon('book')}<span class="grow"><b>Start from a ready pattern</b><br><span class="tiny">100 patterns with stitch counts for your yarn</span></span>${icon('chev')}</a>`}
    <form id="f" class="stack" novalidate>
      <div class="cover-pick">
        <div class="cover-prev" id="coverPrev">${coverArt(p.name || 'New', p.craft)}</div>
        <div class="cover-acts">
          <label class="btn btn-soft">${icon('camera')}<span id="coverLbl">${p.coverId ? 'Change photo' : 'Add cover photo'}</span>
            <input type="file" accept="image/*" id="coverIn" class="sr"></label>
          <button type="button" class="btn btn-ghost" id="coverRm" ${p.coverId ? '' : 'hidden'}>Remove</button>
        </div>
      </div>

      <label class="field"><span>Project name *</span>
        <input class="input" name="name" maxlength="60" value="${esc(p.name)}" placeholder="e.g. Sunday cardigan" required></label>
      <p class="err" id="nameErr" hidden>Give your project a name.</p>

      <div class="field"><span>Craft</span>
        <div class="seg" id="craft">${Object.entries(CRAFT).map(([k, c]) =>
          `<button type="button" data-v="${k}" class="${p.craft === k ? 'on' : ''}">${c.label}</button>`).join('')}</div></div>

      <div class="field"><span>Colour</span>
        <div class="swatches" id="pcolor">${['', ...Object.keys(PROJECT_COLORS)].map(k =>
          `<button type="button" data-c="${k}" class="sw ${k ? 'pc-' + k : 'sw-none'} ${(p.color || '') === k ? 'on' : ''}" aria-pressed="${(p.color || '') === k}" aria-label="${k ? 'Colour' : 'None'}"></button>`).join('')}</div></div>

      <div class="field"><span>Status</span>
        <div class="seg seg-4" id="status">${Object.entries(STATUS).map(([k, s]) =>
          `<button type="button" data-v="${k}" class="${p.status === k ? 'on' : ''}">${s.label.replace('In progress', 'Active')}</button>`).join('')}</div></div>

      <div class="grid2">
        <label class="field"><span id="toolLbl">${p.craft === 'knit' ? 'Needles' : 'Hook'}</span>
          <input class="input" name="tool" maxlength="40" value="${esc(p.tool)}" placeholder="${p.craft === 'knit' ? '4 mm circular' : '5 mm'}"></label>
        <label class="field"><span>Row goal</span>
          <input class="input" name="goal" type="number" inputmode="numeric" min="0" max="99999" value="${p.counter.goal || ''}" placeholder="Optional"></label>
      </div>

      <label class="field"><span>Yarn</span>
        <input class="input" name="yarn" maxlength="80" value="${esc(p.yarn)}" placeholder="Brand, weight, colour"></label>

      <label class="field"><span>Pattern</span>
        <input class="input" name="pattern" maxlength="120" value="${esc(p.pattern)}" placeholder="Pattern name or designer"></label>

      <div class="grid2">
        <label class="field"><span>Started</span><input class="input" name="startDate" type="date" value="${esc(p.startDate)}"></label>
        <label class="field"><span>Due</span><input class="input" name="dueDate" type="date" value="${esc(p.dueDate)}"></label>
      </div>

      <label class="field"><span>Tags</span>
        <input class="input" name="tags" maxlength="120" value="${esc((p.tags || []).join(', '))}" placeholder="gift, blanket, winter"></label>
      <p class="tiny" style="margin-top:-6px">Separate tags with commas.</p>

      <label class="field"><span>Notes</span>
        <textarea class="textarea" name="notes" maxlength="20000" placeholder="Stitch counts, changes, reminders…">${esc(p.notes)}</textarea></label>

      <button class="btn btn-primary btn-block" type="submit">${editing ? 'Save changes' : 'Create project'}</button>
    </form>
  </div>`;

  const f = $('#f', root);
  // Segment seçiciler (el işi türü ve durum)
  $('#pcolor', root).onclick = e => {
    const b = e.target.closest('[data-c]'); if (!b) return;
    p.color = b.dataset.c;
    $$('#pcolor .sw', root).forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
  };
  for (const segId of ['craft', 'status']) {
    $('#' + segId, root).onclick = e => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      $$('button', b.parentElement).forEach(x => x.classList.toggle('on', x === b));
      p[segId] = b.dataset.v;
      if (segId === 'craft') {
        $('#toolLbl', root).textContent = p.craft === 'knit' ? 'Needles' : 'Hook';
        if (!pendingCover && (!p.coverId || removeCover)) $('#coverPrev', root).innerHTML = coverArt(f.name.value || 'New', p.craft);
      }
    };
  }

  // Kapak fotoğrafı önizleme
  if (p.coverId) photoUrl(p.coverId, 'full').then(u => { if (u) $('#coverPrev', root).innerHTML = `<img src="${u}" alt="">`; });
  $('#coverIn', root).onchange = e => {
    const file = e.target.files[0]; if (!file) return;
    pendingCover = file; removeCover = false;
    $('#coverPrev', root).innerHTML = `<img src="${URL.createObjectURL(file)}" alt="">`;
    $('#coverLbl', root).textContent = 'Change photo';
    $('#coverRm', root).hidden = false;
  };
  $('#coverRm', root).onclick = () => {
    pendingCover = null; removeCover = true;
    $('#coverPrev', root).innerHTML = coverArt(f.name.value || 'New', p.craft);
    $('#coverLbl', root).textContent = 'Add cover photo';
    $('#coverRm', root).hidden = true;
  };

  // Kaydet
  const save = async e => {
    e?.preventDefault();
    const name = f.name.value.trim();
    if (!name) { $('#nameErr', root).hidden = false; f.name.classList.add('bad'); f.name.focus(); return; }
    $('#save', root).disabled = true;
    // Örnek bir proje yeniden adlandırılırsa artık kullanıcının kendi projesi sayılır
    if (editing && p.sample && name !== p.name) p.sample = false;
    p.name = name;
    p.tool = f.tool.value.trim();
    p.yarn = f.yarn.value.trim();
    p.pattern = f.pattern.value.trim();
    p.startDate = f.startDate.value;
    p.dueDate = f.dueDate.value;
    p.notes = f.notes.value;
    p.tags = [...new Set(f.tags.value.split(',').map(t => t.trim().toLowerCase()).filter(Boolean))].slice(0, 12);
    p.counter.goal = Math.max(0, parseInt(f.goal.value) || 0);
    if (p.status === 'done' && !p.finishDate) p.finishDate = today();
    if (p.status !== 'done') p.finishDate = '';
    try {
      if (removeCover && p.coverId) {
        p.photoIds = p.photoIds.filter(x => x !== p.coverId);
        await deletePhoto(p.coverId); p.coverId = null;
      }
      if (pendingCover) {
        const ph = await addPhoto(p.id, pendingCover);
        p.coverId = ph.id; p.photoIds = [ph.id, ...p.photoIds];
      }
      await putProject(p);
      toast(editing ? 'Changes saved' : 'Project created');
      location.hash = `#/project/${p.id}`;
    } catch (err) {
      $('#save', root).disabled = false;
      toast('Could not save. Try a smaller photo.');
    }
  };
  f.onsubmit = save;
  $('#save', root).onclick = save;
  // Ad yazıldıkça kapak önizlemesindeki baş harfler de değişsin (fotoğraf yoksa)
  f.name.oninput = () => {
    $('#nameErr', root).hidden = true; f.name.classList.remove('bad');
    if (!pendingCover && (!p.coverId || removeCover)) $('#coverPrev', root).innerHTML = coverArt(f.name.value || 'New', p.craft);
  };
}
