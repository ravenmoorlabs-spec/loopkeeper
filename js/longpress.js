// BASILI TUTMA MENÜSÜ: proje ve iplik kartlarına yarım saniye basılı tutunca kısa bir seçenek menüsü açılır.
// Normal dokunuş eskisi gibi kartı açar. Parmak kayarsa (kaydırma) menü açılmaz.
import { getProject, putProject, deleteProject, getYarn, putYarn, deleteYarnRaw, deletePhoto, allProjects, prefs } from './db.js';
import { esc, $$, toast, confirmSheet, sheet, buzz, today } from './ui.js';
import { icon } from './icons.js';
import { td } from './i18n.js';

const HOLD = 480, SLOP = 10;
const PROJECT = /^#\/project\/([^/]+)$/, YARN = /^#\/stash\/([^/]+)$/;
let t = null, start = null, card = null, fired = false;

const target = el => {
  const a = el.closest?.('#app a[href]'); if (!a) return null;
  const h = a.getAttribute('href');
  const pm = h.match(PROJECT); if (pm) return { a, kind: 'project', id: decodeURIComponent(pm[1]) };
  const ym = h.match(YARN); if (ym && !['new', 'shop'].includes(ym[1])) return { a, kind: 'yarn', id: decodeURIComponent(ym[1]) };
  return null;
};
const cancel = () => { clearTimeout(t); t = null; card?.a.classList.remove('lp-press'); card = null; };
const rerender = () => window.dispatchEvent(new Event('hashchange'));

addEventListener('pointerdown', e => {
  fired = false;
  if (e.button > 0 || !e.isPrimary) return;
  const c = target(e.target); if (!c) return;
  cancel(); card = c; start = [e.clientX, e.clientY];
  c.a.classList.add('lp-press');
  t = setTimeout(() => {
    const cc = card; cancel(); if (!cc) return;
    fired = true; buzz(20);
    prefs.set('lp-hint', true);
    (cc.kind === 'project' ? projectMenu : yarnMenu)(cc.id).catch(() => {});
  }, HOLD);
}, { passive: true });
addEventListener('pointermove', e => { if (t && start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > SLOP) cancel(); }, { passive: true });
['pointerup', 'pointercancel', 'blur'].forEach(ev => addEventListener(ev, () => { if (t) cancel(); }, { passive: true }));
addEventListener('scroll', () => { if (t) cancel(); }, { passive: true, capture: true });
// Menü açıldıysa parmağı kaldırınca gelen "tıklama" kartı açmasın
addEventListener('click', e => { if (fired) { fired = false; e.preventDefault(); e.stopPropagation(); } }, true);
addEventListener('dragstart', e => { if (e.target.closest?.('#app a[href]')) e.preventDefault(); }, true);

// Başlığı görünen seçenek menüsü (proje/iplik adı kullanıcının yazdığıdır: çevrilmez)
function menu(name, sub, items) {
  const s = sheet(`<div class="lp-head"><b translate="no">${esc(name)}</b>${sub ? `<span class="tiny">${esc(sub)}</span>` : ''}</div>${items.map((it, i) =>
    `<button class="menu-item ${it.danger ? 'danger' : ''}" data-i="${i}">${icon(it.icon)}${esc(it.label)}</button>`).join('')}`, { label: name });
  $$('[data-i]', s.el).forEach(b => b.onclick = () => { s.close(); items[+b.dataset.i].run(); });
}

async function projectMenu(id) {
  const p = await getProject(id); if (!p) return;
  const save = () => putProject(p);
  const D = await import('./views/detail.js');
  menu(td(p.name), '', [
    { label: 'Open counter', icon: 'plus', run: () => location.hash = `#/project/${p.id}/counter` },
    ...(p.status !== 'done' ? [{ label: 'Mark as finished', icon: 'check', run: async () => {
      (await import('./views/counterTab.js')).stopTimer(p);
      p.status = 'done'; p.finishDate = today(); await save(); rerender();
      setTimeout(() => D.finishedSheet(p, save), 350);
    } }] : [{ label: 'Mark as in progress', icon: 'play', run: async () => {
      p.status = 'active'; p.finishDate = ''; await save(); rerender(); toast('Marked as in progress');
    } }]),
    { label: 'Share project card', icon: 'share', run: async () => (await import('./shareCard.js')).shareCard(p) },
    { label: 'Duplicate', icon: 'copy', run: () => D.duplicateProject(p) },
    { label: 'Edit project', icon: 'edit', run: () => location.hash = `#/project/${p.id}/edit` },
    { label: 'Delete project', icon: 'trash', danger: true, run: async () => {
      const ok = await confirmSheet({ title: 'Delete this project?', text: `“${p.name}”, its counter, photos and notes will be removed for good.`, ok: 'Delete', danger: true });
      if (!ok) return;
      await deleteProject(p.id); toast('Project deleted'); rerender();
    } }
  ]);
}

async function yarnMenu(id) {
  const y = await getYarn(id); if (!y) return;
  const Y = await import('./yarn.js'), S = await import('./views/stash.js');
  const setSkeins = async n => { y.skeins = Math.max(0, Math.round(n * 100) / 100); await putYarn(y); rerender(); toast(Y.fmtSkeins(y.skeins)); };
  menu(td(Y.displayName(y)), Y.fmtSkeins(y.skeins), [
    { label: 'Use in project', icon: 'plus', run: async () => S.useInProject(y, await allProjects(), rerender) },
    { label: 'Add one skein', icon: 'plus', run: () => setSkeins(y.skeins + 1) },
    ...(y.skeins > 0 ? [{ label: 'Remove half a skein', icon: 'minus', run: () => setSkeins(y.skeins - (y.skeins % 1 ? y.skeins % 1 : y.skeins >= 1 ? .5 : y.skeins)) }] : []),
    { label: 'Add to shopping list', icon: 'cart', run: () => { S.shopAdd([Y.displayName(y), y.colorName, y.dyeLot ? 'lot ' + y.dyeLot : ''].filter(Boolean).join(' · ')); toast('Added to shopping list'); } },
    { label: 'Edit yarn', icon: 'edit', run: () => location.hash = `#/stash/${y.id}/edit` },
    { label: 'Delete yarn', icon: 'trash', danger: true, run: async () => {
      if (!(await confirmSheet({ title: 'Delete this yarn?', text: `“${Y.displayName(y)}” will be removed from your stash.`, ok: 'Delete', danger: true }))) return;
      if (y.photoId) await deletePhoto(y.photoId);
      await deleteYarnRaw(y.id); toast('Yarn deleted'); rerender();
    } }
  ]);
}

// İlk kez proje/iplik listesi görülünce bir kez ipucu ver
document.addEventListener('lks-routed', () => {
  if (prefs.get('lp-hint', false) || !prefs.get('onboarded', false)) return;
  if (!/^#\/(projects|stash)$/.test(location.hash)) return;
  if (!document.querySelector('#app a.pcard, #app a.ycard')) return;
  prefs.set('lp-hint', true);
  setTimeout(() => toast('Tip: press and hold a project or yarn for more options'), 700);
});
