// UYGULAMANIN GİRİŞ NOKTASI
// Adres çubuğundaki "#/..." kısmına bakar ve doğru ekranı açar (buna "yönlendirici" denir).
//   #/projects            → proje listesi
//   #/new                 → yeni proje formu
//   #/project/ID          → proje detayı
//   #/project/ID/edit     → proje düzenleme
//   #/stash #/tools #/stats → sonraki aşamalardaki bölümler
import { icon } from './icons.js';
import { $, $$ } from './ui.js';
import { migrateV1, seedIfEmpty, addCardiganSample, addSampleCounters, attachSamplePhotos } from './model.js';
import { renderList } from './views/list.js';
import { renderForm } from './views/form.js';
import { renderDetail } from './views/detail.js';
import { renderSoon } from './views/soon.js';

const NAV = [['projects', 'Projects'], ['stash', 'Stash'], ['tools', 'Tools'], ['stats', 'Stats']];
const root = $('#app');
let cleanup = null;

function drawNav(active) {
  $('#nav').innerHTML = NAV.map(([k, l]) =>
    `<a href="#/${k}" class="${k === active ? 'on' : ''}" ${k === active ? 'aria-current="page"' : ''}>${icon(k)}<span>${l}</span></a>`).join('');
}

async function route() {
  if (typeof cleanup === 'function') { try { cleanup(); } catch (e) {} }
  cleanup = null;
  const [, a = 'projects', b, c] = (location.hash || '#/projects').split('/');
  const section = a === 'project' || a === 'new' ? 'projects' : a;
  drawNav(section);
  $('#nav').hidden = a === 'new' || c === 'edit';
  document.body.classList.toggle('no-nav', $('#nav').hidden);

  if (a === 'new') await renderForm(root, null);
  else if (a === 'project' && c === 'edit') await renderForm(root, decodeURIComponent(b));
  else if (a === 'project' && b) cleanup = await renderDetail(root, decodeURIComponent(b), c);
  else if (['stash', 'tools', 'stats'].includes(a)) renderSoon(root, a);
  else await renderList(root);

  // Yeni bir sayfaya geçildiyse en üste kaydır (aynı sayfa yenilendiyse yerinde kal)
  const path = location.hash;
  if (path !== lastPath) window.scrollTo(0, 0);
  lastPath = path;
}
let lastPath = '';

window.addEventListener('hashchange', route);

(async () => {
  await migrateV1();
  await seedIfEmpty();
  await addCardiganSample();
  await addSampleCounters();
  route();
  // Örnek fotoğrafları arka planda ekle, bitince ekranı yenile
  if (await attachSamplePhotos()) route();
})();

// İnternetsiz çalışma (service worker)
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
