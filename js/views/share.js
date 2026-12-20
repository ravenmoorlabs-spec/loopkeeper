// EKRAN: Android "Paylaş" menüsünden gelenler (PDF, fotoğraf, bağlantı veya kalıp metni) → bir projeye ekle.
import { allProjects, putProject, uid } from '../db.js';
import { icon } from '../icons.js';
import { esc, $, $$, toast, CRAFT } from '../ui.js';
import { newProject } from '../model.js';
import { canAddProject } from '../pro.js';
import { importPattern, canAddPattern } from '../patterns.js';
import { splitSteps } from './steps.js';
import { td } from '../i18n.js';

const base = () => new URL('./', location.href).href;
export async function readShared() {
  if (!('caches' in window)) return null;
  const c = await caches.open('lk-share');
  const m = await c.match(base() + '__share/meta');
  if (!m) return null;
  const meta = await m.json();
  meta.fileObjs = [];
  for (const k of meta.files || []) {
    const r = await c.match(k); if (!r) continue;
    const blob = await r.blob();
    meta.fileObjs.push(new File([blob], decodeURIComponent(r.headers.get('x-name') || 'Pattern'), { type: blob.type || r.headers.get('content-type') || '' }));
  }
  return meta;
}
export async function clearShared() { try { await caches.delete('lk-share'); } catch (e) {} }

const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };

export async function renderShare(root) {
  const s = await readShared();
  if (!s || (!s.fileObjs.length && !s.url && !s.text)) { location.replace('#/home'); return; }
  // Bağlantı: url alanı ya da metnin içindeki ilk web adresi
  const link = s.url || (s.text.match(/https?:\/\/[^\s<>"']+/) || [])[0] || '';
  const plain = link ? s.text.replace(link, '').trim() : s.text.trim();
  const kind = s.fileObjs.length ? 'file' : link ? 'link' : 'text';
  const name = (s.title || (s.fileObjs[0]?.name || '').replace(/\.[^.]+$/, '') || hostOf(link) || td('Written pattern')).slice(0, 60);
  const projects = (await allProjects()).filter(p => p.status !== 'done').sort((a, b) => (b.lastWorkedAt || b.createdAt) - (a.lastWorkedAt || a.createdAt));

  root.innerHTML = `
  <div class="page">
    <header class="page-head"><a class="icon-btn" href="#/home" id="shClose" aria-label="Cancel">${icon('close')}</a><div class="grow"><h1>Add to Loopkeeper</h1></div></header>
    <div class="card sh-what">
      <span class="sh-ic">${icon(kind === 'file' ? (s.fileObjs[0].type === 'application/pdf' ? 'note' : 'image') : kind === 'link' ? 'link' : 'list')}</span>
      <div class="grow"><b translate="no">${esc(name)}</b><br><span class="tiny">${kind === 'file'
        ? (s.fileObjs.length > 1 ? `${s.fileObjs.length} files` : s.fileObjs[0].type === 'application/pdf' ? 'PDF pattern' : 'Photo pattern')
        : kind === 'link' ? `<span translate="no">${esc(hostOf(link))}</span>` : 'Written pattern'}</span></div>
    </div>
    <h3 class="sh-h">Add it to which project?</h3>
    <div class="card list-card sh-list" role="radiogroup">
      <label class="sh-p"><input type="radio" name="shp" value="__new" ${projects.length ? '' : 'checked'}><span class="sh-new">${icon('plus')}</span><span class="grow"><b>New project</b><br><span class="tiny" translate="no">${esc(name)}</span></span></label>
      ${projects.map((p, i) => `<label class="sh-p"><input type="radio" name="shp" value="${esc(p.id)}" ${i === 0 ? 'checked' : ''}>
        <span class="sh-craft">${icon(p.craft === 'knit' ? 'needles' : 'hook')}</span><span class="grow"><b translate="no">${esc(p.name)}</b><br><span class="tiny">${CRAFT[p.craft]?.label || ''}</span></span></label>`).join('')}
    </div>
    <button class="btn btn-primary btn-block" id="shAdd" style="margin-top:16px">${icon('check')}Add</button>
  </div>`;

  $('#shClose', root).onclick = () => clearShared();
  $('#shAdd', root).onclick = async () => {
    const pick = $('input[name=shp]:checked', root)?.value;
    if (!pick) return;
    if (kind === 'file' && !(await canAddPattern())) { location.hash = '#/pro/feature'; return; }
    let p;
    if (pick === '__new') {
      if (!(await canAddProject())) { location.hash = '#/pro/projects'; return; }
      p = newProject({ name, status: 'planned' });
    } else p = (await allProjects()).find(x => x.id === pick);
    if (!p) return;
    $('#shAdd', root).disabled = true;
    try {
      let go = `#/project/${p.id}/pattern`;
      if (kind === 'file') {
        toast(td('Adding pattern…'));
        let first = null;
        for (const f of s.fileObjs) { try { const m = await importPattern(p, f, s.fileObjs.length === 1 && s.title ? s.title : undefined); first ||= m; } catch (e) {} }
        if (!first) { toast(td('Could not read that file. Try a PDF or a photo.')); $('#shAdd', root).disabled = false; return; }
        if (!p.pattern) p.pattern = first.name;
        go = `#/project/${p.id}/pattern/${first.id}`;
      } else if (kind === 'link') {
        (p.links ||= []).push({ id: uid(), url: link.slice(0, 2000), name: (s.title || plain.split('\n')[0] || '').slice(0, 80), addedAt: Date.now() });
        toast(td('Link saved'));
      } else {
        const text = p.written?.text ? p.written.text + '\n\n' + plain : plain;
        p.written = { name: p.written?.name || name, text, steps: splitSteps(text), at: p.written?.at || 0, rows: p.written?.rows ?? true };
        go = `#/project/${p.id}/steps`;
      }
      await putProject(p);
      await clearShared();
      location.replace(go);
    } catch (e) { toast(td('Something went wrong')); $('#shAdd', root).disabled = false; }
  };
}
