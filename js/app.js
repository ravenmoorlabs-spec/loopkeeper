// UYGULAMANIN GİRİŞ NOKTASI
// Adres çubuğundaki "#/..." kısmına bakar ve doğru ekranı açar (buna "yönlendirici" denir).
//   #/home                → ana sayfa paneli
//   #/projects            → proje listesi
//   #/settings            → ayarlar
//   #/welcome             → ilk açılış tanıtımı
//   #/pro                 → Loopkeeper Pro ödeme sayfası
//   #/new                 → yeni proje formu
//   #/project/ID          → proje detayı
//   #/project/ID/edit     → proje düzenleme
//   #/stash #/tools #/stats → sonraki aşamalardaki bölümler
import { startNative, isNative } from './native.js';
import { startKnock } from './knock.js';
import { startBadges, renderBadges } from './badges.js';
import { syncReminder } from './goal.js';
import { renderLibrary } from './views/library.js';
import { icon } from './icons.js';
import { $, $$ } from './ui.js';
import { migrateV1, migrateSampleFlag, seedIfEmpty, addCardiganSample, addSampleCounters, addSampleHistory, attachSamplePhotos } from './model.js';
import { renderList } from './views/list.js';
import { renderForm } from './views/form.js';
import { renderDetail } from './views/detail.js';
import { renderTools } from './views/tools.js';
import { renderStats } from './views/statsPage.js';
import { renderStash, renderYarn, renderYarnForm, renderShop } from './views/stash.js';
import { seedYarns } from './yarn.js';
import { renderHome } from './views/home.js';
import { renderSettings, applyTheme } from './views/settings.js';
import { renderWelcome } from './views/welcome.js';
import { prefs, allProjects, deleteProject, allYarns, deleteYarnRaw } from './db.js';
import { initI18n, startTranslator } from './i18n.js';
import { renderPaywall } from './views/paywall.js';
import { renderReader } from './views/reader.js';
import { renderSteps } from './views/steps.js';
import { renderShare } from './views/share.js';
import { renderWrapped } from './views/wrapped.js';
import { addSamplePattern } from './patterns.js';
import { canAddProject, refreshEntitlement } from './pro.js';

import { NAV_ICONS, NAV_PEEK } from './navicons.js';
import './swipe.js';
import './longpress.js';
// Açılış videosu: her açılışta baştan sona (4 sn) oynar.
// Uygulama hazır olunca ve video bitince kapanır; dokununca hemen kapanır; testlerde gösterilmez.
// Video oynatılamazsa (eski uygulama sürümü, sorunlu cihaz) son kare görsel olarak kısa süre gösterilir.
const SPLASH_AT = performance.now();
const INTRO = 'img/splash/intro2.mp4', INTRO_END = 'img/splash/intro2-end.jpg';
let appReady = false, introDone = false, startIntro = () => {};
// Açılış videosunun ne yaptığını kısa bir kayıtta tutar (Ayarlar > sürüme 5 dokunuş > tanılama ekranında görünür)
const splog = [];
function slog(m) { try { window.LKLOG?.log('splash', m); } catch (e) {} splog.push(Math.round(performance.now() - SPLASH_AT) + 'ms ' + m); try { localStorage.setItem('lk-splash-log', splog.slice(-30).join('\n')); } catch (e) {} }
(() => {
  const sp = document.getElementById('splash'); if (!sp) return;
  // Uygulama kendini yenilediyse (ör. dil değişimi) animasyonu ikinci kez gösterme
  let skip = false; try { skip = sessionStorage.getItem('lks-skip-splash') === '1'; sessionStorage.removeItem('lks-skip-splash'); } catch (e) {}
  if (navigator.webdriver || skip) { sp.remove(); return; }
  sp.addEventListener('click', () => { slog('tap'); closeSplash(sp); });
  setTimeout(() => { if (sp.isConnected && !sp.classList.contains('out')) { slog('safety-close'); closeSplash(sp); } }, 10000);   // açılışta bir sorun olsa bile ekranı kapatmasın
  const v = sp.querySelector('video');
  const finish = why => { if (introDone) return; slog('done ' + why); introDone = true; tryCloseSplash(); };
  if (!v) { setTimeout(() => finish('novideo'), 2350); return; }
  let still = false, stall = 0;
  const showStill = why => { if (still || introDone) return; still = true; slog('still ' + why); clearTimeout(stall); try { v.pause(); } catch (e) {} v.poster = INTRO_END; v.removeAttribute('src'); v.load(); setTimeout(() => finish('still'), 1600); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { showStill('reduced-motion'); return; }
  // Her açılışta video baştan sona oynar (ip yazıyı yazarken görünsün); dokununca hemen kapanır
  const from = 0;
  slog('full sw=' + !!(navigator.serviceWorker && navigator.serviceWorker.controller));
  ['loadedmetadata', 'canplay', 'playing', 'waiting', 'stalled', 'ended'].forEach(e => v.addEventListener(e, () => slog(e + ' t=' + v.currentTime.toFixed(2)), { once: e !== 'waiting' }));
  v.addEventListener('playing', () => clearTimeout(stall));
  v.addEventListener('ended', () => finish('ended'));
  v.addEventListener('error', () => showStill('error ' + (v.error && v.error.code)));
  // İlk kare (poster) hemen görünür. Video, uygulama arka planda hazırlanırken oynarsa takılıp ileri atlıyor;
  // bu yüzden önce uygulama hazırlanır, video ondan sonra baştan, akıcı şekilde oynar.
  let meta = false, started = false;
  const start = () => {
    if (started || still || !meta || !appReady) return; started = true;
    requestAnimationFrame(() => setTimeout(() => {
      slog('play');
      if (from) { try { v.currentTime = from; } catch (e) {} }
      stall = setTimeout(() => showStill('timeout rs=' + v.readyState), 3000);   // 3 sn içinde başlayamazsa son kareye geç
      const p = v.play(); if (p && p.catch) p.catch(e => showStill('play ' + (e && e.name)));
    }, 60));
  };
  startIntro = start;
  v.addEventListener('loadedmetadata', () => { meta = true; start(); }, { once: true });
  stall = setTimeout(() => showStill('noload rs=' + v.readyState), 6000);
  v.preload = 'auto'; v.src = INTRO;
})();
function closeSplash(sp) {
  if (!sp.isConnected || sp.classList.contains('out')) return; sp.classList.add('out');
  setTimeout(() => { const v = sp.querySelector('video'); if (v) { try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {} } sp.remove(); }, 500);
}
function tryCloseSplash() { const sp = document.getElementById('splash'); if (sp && appReady && introDone) closeSplash(sp); }
function hideSplash() { if (!appReady) slog('app ready'); appReady = true; startIntro(); tryCloseSplash(); }
const NAV = [['home', 'Home'], ['projects', 'Projects'], ['stash', 'Stash'], ['tools', 'Tools'], ['stats', 'Stats']];
const root = $('#app');
let cleanup = null;

function drawNav(active) {
  $('#nav').innerHTML = NAV.map(([k, l]) =>
    `<a href="#/${k}" class="${k === active ? 'on' : ''}" ${k === active ? 'aria-current="page"' : ''}>${k === active ? NAV_PEEK : ''}${NAV_ICONS[k] || icon(k)}<span>${l}</span></a>`).join('');
}

// Adresteki parçaları güvenle çözer (bozuk adres uygulamayı çökertmesin)
const dec = v => { try { return decodeURIComponent(v || ''); } catch (e) { return ''; } };

// Bir ekran hata verirse boş sayfa yerine anlaşılır bir mesaj göster
function showError() {
  root.innerHTML = `<div class="page"><div class="empty">
    <h2>Something went wrong</h2><p>This screen couldn’t load. Your projects are safe.</p>
    <a class="btn btn-primary" href="#/home">Back to home</a></div></div>`;
}

async function route() {
  try { await routeInner(); } catch (err) { console.warn('Route failed', err); showError(); }
  document.dispatchEvent(new Event('lks-routed'));
  warmImages();
}
// Bölüm görsellerini boşta önceden yükle: kaydırınca resimler sonradan "pat" diye belirmesin
let warmed = false;
function warmImages() {
  if (warmed) return; warmed = true;
  const go = () => ['empty-projects', 'empty-stash', 'tool-planner', 'tool-gauge', 'tool-spread', 'tool-substitute', 'tool-sizes', 'tool-convert']
    .forEach(n => { const i = new Image(); i.decoding = 'async'; i.src = `img/photos/${n}.jpg`; i.decode?.().catch(() => {}); });
  (window.requestIdleCallback || (f => setTimeout(f, 1500)))(go, { timeout: 4000 });
}

async function routeInner() {
  if (typeof cleanup === 'function') { try { cleanup(); } catch (e) {} }
  cleanup = null;
  if (!prefs.get('onboarded', false) && location.hash !== '#/welcome') { location.replace('#/welcome'); return; }
  const [, a = 'home', b, c, d] = (location.hash || '#/home').split('/');
  const section = a === 'project' || a === 'new' ? 'projects' : a === 'settings' ? 'home' : a === 'wrapped' || a === 'badges' ? 'stats' : a === 'library' ? 'tools' : a;
  drawNav(section);
  $('#nav').hidden = a === 'new' || c === 'edit' || a === 'welcome' || a === 'pro' || (a === 'stash' && (b === 'new' || c === 'edit')) || (c === 'pattern' && !!d) || c === 'steps' || a === 'share';
  // Ücretsiz planda proje sınırına gelindiyse ödeme sayfasına yönlendir
  if (a === 'new' && !(await canAddProject())) { location.replace('#/pro/projects'); return; }
  document.body.classList.toggle('no-nav', $('#nav').hidden);

  if (a === 'new') await renderForm(root, null);
  else if (a === 'project' && c === 'edit') await renderForm(root, dec(b));
  else if (a === 'project' && c === 'pattern' && d) cleanup = await renderReader(root, dec(b), dec(d));
  else if (a === 'project' && c === 'steps') cleanup = await renderSteps(root, dec(b));
  else if (a === 'share') await renderShare(root);
  else if (a === 'wrapped') await renderWrapped(root, b);
  else if (a === 'badges') await renderBadges(root);
  else if (a === 'library') renderLibrary(root, b ? dec(b) : null);
  else if (a === 'project' && b) cleanup = await renderDetail(root, dec(b), c);
  else if (a === 'stash' && b === 'new') await renderYarnForm(root, null);
  else if (a === 'stash' && b === 'shop') renderShop(root);
  else if (a === 'stash' && b && c === 'edit') await renderYarnForm(root, dec(b));
  else if (a === 'stash' && b) await renderYarn(root, dec(b));
  else if (a === 'stash') await renderStash(root);
  else if (a === 'tools') renderTools(root, b);
  else if (a === 'stats') await renderStats(root);
  else if (a === 'projects') await renderList(root);
  else if (a === 'settings') await renderSettings(root);
  else if (a === 'welcome') renderWelcome(root);
  else if (a === 'pro') await renderPaywall(root, b);
  else await renderHome(root);

  // Yeni bir sayfaya geçildiyse en üste kaydır (aynı sayfa yenilendiyse yerinde kal)
  const path = location.hash;
  if (path !== lastPath) window.scrollTo(0, 0);
  lastPath = path;
}
let lastPath = '';

window.addEventListener('hashchange', route);
// Beklenmeyen hatalar: uygulamayı kilitlemesin
window.addEventListener('unhandledrejection', e => { console.warn('Unhandled', e.reason); });
// Chrome'un otomatik doldurma önerileri (adres, isim…) uygulamada çıkmasın
const noAuto = n => n.querySelectorAll?.('input:not([autocomplete]), textarea:not([autocomplete])').forEach(i => i.setAttribute('autocomplete', 'off'));
noAuto(document);
new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches('input, textarea') && !n.hasAttribute('autocomplete')) n.setAttribute('autocomplete', 'off'); noAuto(n); } }))).observe(document.documentElement, { childList: true, subtree: true });
// Uzun basınca çıkan tarayıcı menüsünü (yeni sekmede aç, bağlantıyı kopyala…) kapat; yazı alanlarında açık kalsın
document.addEventListener('contextmenu', e => {
  if (!e.target.closest?.('input, textarea, [contenteditable], .selectable, pre')) e.preventDefault();
});

// Sayfa kaydırılınca üst başlığın altına ince çizgi
window.addEventListener('scroll', () => document.body.classList.toggle('scrolled', scrollY > 6), { passive: true });

applyTheme();

// Önceki sürümlerin eklediği örnek projeleri ve örnek stoğu bir kez temizler
async function clearSamplesOnce() {
  if (prefs.get('samples-cleared-v1', false)) return;
  try {
    for (const p of await allProjects()) if (p.sample) await deleteProject(p.id);
    for (const y of await allYarns()) if (y.sample) await deleteYarnRaw(y.id);
    prefs.set('samples-cleared-v1', true);
  } catch (e) { /* bir dahaki açılışta tekrar dener */ }
}

(async () => {
  // Verilerin tarayıcı tarafından silinmemesi için kalıcı depolama iste
  try { await navigator.storage?.persist?.(); } catch (e) {}
  // Android 1.3.1: eski adresteki (GitHub) verileri bu adrese taşı. Yönlendirme olursa burada dur.
  if (isNative) {
    try {
      const { runMigration } = await import('./migrate.js');
      if (await runMigration() === 'redirected') return;
    } catch (e) {}
  }
  await initI18n();
  startTranslator();
  await migrateV1();
  await migrateSampleFlag();
  // Uygulama boş açılır. Örnek veriler sadece demo modunda (ekran görüntüleri ve testler için) eklenir.
  const demo = prefs.get('demo', false);
  if (demo) {
    await seedIfEmpty();
    await addCardiganSample();
    await addSampleCounters();
    await addSampleHistory();
    await seedYarns();
  } else await clearSamplesOnce();
  route();
  hideSplash();
  if (demo) {
    // Örnek fotoğrafları arka planda ekle, bitince ekranı yenile
    if (await attachSamplePhotos()) route();
    addSamplePattern();
  }
  // Google Play'deki Pro durumunu kontrol et (Play sürümünde)
  refreshEntitlement();
  // Android uygulamasında: widget/bildirim sayacı ve "Paylaş" ile gelenler
  startNative();
  startKnock();
  startBadges();
  syncReminder();
})();

// İnternetsiz çalışma (service worker)
if ('serviceWorker' in navigator) {
  // Dosyalar telefondaki önbellekten anında gelir. Yeni sürüm yayınlanınca arka planda iner;
  // uygulama kullanılırken sayfa yenilenmez, kullanıcı uygulamadan çıkıp geri döndüğünde sessizce yeni sürüme geçilir.
  const hadController = !!navigator.serviceWorker.controller;
  let pendingReload = false, wasHidden = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { window.LKLOG?.log('sw', 'controllerchange (new version ready)'); if (hadController) pendingReload = true; });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
    r.update().catch(() => {});
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { wasHidden = true; return; }
      if (pendingReload && wasHidden) { try { sessionStorage.setItem('lks-skip-splash', '1'); } catch (e) {}; location.reload(); return; }
      r.update().catch(() => {});
    });
  }).catch(() => {});
}
