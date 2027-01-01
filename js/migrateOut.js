// VERİ TAŞIMA — ESKİ ADRES TARAFI (GitHub Pages). Android uygulaması 1.3.1 bu sayfayı bir kez açar:
// eski adresteki projeleri, fotoğrafları ve ayarları telefonun uygulama dosyasına yazar, sonra yeni adrese döner.
import { dump } from './lkdump.js';

const NEW_APP = 'https://loopkeeper.ravenmoorlabs.workers.dev/index.html';
const MSG = {
  tr: 'Verilerin yeni sürüme taşınıyor. Birkaç saniye sürer, lütfen uygulamayı kapatma.',
  en: 'Moving your projects to the new version. This takes a few seconds, please keep the app open.',
  de: 'Deine Projekte werden in die neue Version übertragen. Das dauert nur ein paar Sekunden.',
  es: 'Pasando tus proyectos a la nueva versión. Solo tarda unos segundos.',
  fr: 'Transfert de tes projets vers la nouvelle version. Cela prend quelques secondes.',
  it: 'Sto spostando i tuoi progetti nella nuova versione. Ci vuole qualche secondo.',
  pt: 'Movendo seus projetos para a nova versão. Leva só alguns segundos.',
  ru: 'Переносим ваши проекты в новую версию. Это займёт несколько секунд.',
  ja: 'プロジェクトを新しいバージョンに移しています。数秒で終わります。'
};
let lang = 'en';
try { lang = JSON.parse(localStorage.getItem('lks-lang') || 'null') || navigator.language || 'en'; } catch (e) {}
const msg = document.getElementById('msg');
msg.textContent = MSG[String(lang).slice(0, 2)] || MSG.en;

const C = window.Capacitor;
const N = C && typeof C.isNativePlatform === 'function' && C.isNativePlatform() ? (C.Plugins?.Loopkeeper || C.registerPlugin?.('Loopkeeper')) : null;

(async () => {
  // Tarayıcıda açıldıysa: taşınacak bir şey yok, normal uygulamaya git
  // Android uygulamasında köprü yoksa eski uygulamayı açma: yeni adrese dön (taşıma sonraki açılışta tekrar denenir)
  if (!N) { location.replace(/LoopkeeperAndroid/.test(navigator.userAgent) ? NEW_APP : './index.html'); return; }
  let state = 'failed';
  try {
    const { state: s } = await N.migrationState();
    if (s !== 'exporting') { location.replace(NEW_APP); return; }
    const r = await dump(data => N.migrationAppend({ data }));
    state = r.records > 0 || r.prefs > 0 ? 'ready' : 'empty';
  } catch (e) {
    state = 'failed';
  }
  try { await N.migrationSet({ state }); } catch (e) {}
  location.replace(NEW_APP);
})();
