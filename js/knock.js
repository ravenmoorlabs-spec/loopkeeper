// Vurarak sayma: telefon masada ya da kucakta dururken iki kez hafifçe vurmak bir sıra ekler.
// Telefonun hareket sensörünü (DeviceMotion) kullanır; internet ve izin gerekmez.
import { prefs } from './db.js';
import { isPro } from './pro.js';

const COUNT_SCREENS = '#plus, #stNext, .focus';
// Hassasiyet → tepe eşiği (m/s², yerçekimi hariç ivme)
// (gerçek telefon kaydına göre: masada taban ~0,1; vuruşlar tek örnekte 0,6–3 arası görünür)
const LEVELS = { high: 0.5, mid: 0.8, low: 1.5 };

export const knockSupported = () => typeof window.DeviceMotionEvent !== 'undefined';
export const knockOn = () => !!prefs.get('knock', false) && isPro();

let listening = false, testFn = null, gotEvent = false;
let g = null, noise = 0.15, peakAt = 0, env = 0, calmSince = 0, touchedAt = 0, trace = [], quietUntil = 0, peaks = [], decide = 0;

function fire() {
  if (testFn) return testFn();
  if (document.querySelector('.scrim, .tour')) return;
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'AudioVolumeUp', bubbles: true, cancelable: true }));
}

// Tanı bilgisi (Ayarlar'daki deneme alanında gösterilir)
let nEv = 0, t0Ev = 0, maxM = 0;
/** Son ~10 sn'lik sensör kaydı (ayarlardan kopyalanabilir, sorun çözmek için) */
export const knockTrace = () => trace.join(',');
export const knockDiag = () => ({ hz: t0Ev ? Math.round(nEv * 1000 / Math.max(1, performance.now() - t0Ev)) : 0, max: maxM, noise, thr: LEVELS[prefs.get('knockSens', 'mid')] || LEVELS.mid });

function onMotion(e) {
  gotEvent = true;
  const now = performance.now();
  if (!t0Ev) t0Ev = now; nEv++;
  let x, y, z;
  const a = e.acceleration;
  if (a && a.x != null) { x = a.x; y = a.y; z = a.z; }
  else {
    const b = e.accelerationIncludingGravity; if (!b || b.x == null) return;
    // yerçekimini yavaşça izleyip çıkar (yüksek geçiren süzgeç)
    if (!g) g = { x: b.x, y: b.y, z: b.z };
    g.x += (b.x - g.x) * 0.1; g.y += (b.y - g.y) * 0.1; g.z += (b.z - g.z) * 0.1;
    x = b.x - g.x; y = b.y - g.y; z = b.z - g.z;
  }
  const m = Math.hypot(x, y, z);
  maxM = Math.max(maxM * 0.995, m);
  trace.push(Math.round(m * 10)); if (trace.length > 600) trace.shift();
  const thr = LEVELS[prefs.get('knockSens', 'mid')] || LEVELS.mid;
  // Vuruşun başlangıcı: sinyal aniden, son anlardaki titreşimin en az iki katına sıçrar.
  // Masanın uzun titreşimi yavaşça söner, bu yüzden yeni vuruş sanılmaz; ama hemen
  // ardından gelen ikinci vuruş titreşimin üstüne çıktığı için yakalanır.
  const prevEnv = env;
  env = Math.max(m, env * 0.8);
  const wasCalm = !!calmSince && now - calmSince >= 300;
  const busy = Math.max(thr * 0.8, 0.6);         // bunun üstü "hareket var" sayılır
  if (m < busy * 0.6) calmSince = calmSince || now; else if (m >= busy) calmSince = 0;
  // genel hareket seviyesi (elde sallanma, yürüme). Tepe kırpılır ki sert vuruş kendini iptal etmesin;
  // telefonun kendi titreşimi ve ekran açılışı katılmaz.
  if (now >= quietUntil) noise += (Math.min(m, thr * 1.2) - noise) * 0.03;
  if (now < quietUntil || now - touchedAt < 700) return;   // ekrana dokunurken / kaydırırken sayma
  // Sensör saniyede ~60 kez ölçer, kısa bir vuruşun tepesini çoğu zaman ıskalar.
  // İlk vuruş bulunduysa ikincisi için daha düşük bir eşik yeter.
  peaks = peaks.filter(t0 => now - t0 < 700);     // eski tek vuruş yeni çifte karışmasın
  const need = peaks.length === 1 ? thr * 0.45 : thr;   // üçüncü (sarsıntı) için yine tam eşik
  if (m < need || m < prevEnv * 1.8 || now - peakAt < 90) return;
  // ilk vuruştan önce telefon en az 0,3 sn sakin olmalı (eldeyken / yere konurken sayma)
  if (!peaks.length && !wasCalm) { peakAt = now; return; }
  peakAt = now; peaks.push(now);
  if (noise > thr * 0.5) { peaks = []; return; }      // telefon elde sallanıyor
  const n = peaks.length, dt = n >= 2 ? peaks[n - 1] - peaks[n - 2] : 0;
  if (n >= 2 && dt >= 110 && dt <= 650) {
    clearTimeout(decide);
    // üçüncü bir vuruş gelirse bu bir sarsıntıdır; gelmezse say
    decide = setTimeout(() => {
      const t1 = performance.now();
      if (peaks.filter(t0 => t1 - t0 < 1000).length === 2 && noise < thr * 0.5) { quietUntil = t1 + 350; peaks = []; fire(); }
      else peaks = [];
    }, 320);
  }
}

function setListen(on) {
  if (on === listening) return;
  listening = on;
  if (on) { g = null; noise = 0.15; peaks = []; env = 0; calmSince = 0; quietUntil = Math.max(quietUntil, performance.now() + 1500); nEv = 0; t0Ev = 0; maxM = 0; addEventListener('devicemotion', onMotion); }
  else removeEventListener('devicemotion', onMotion);
}

const check = () => setListen(knockSupported() && document.visibilityState === 'visible' &&
  (!!testFn || (knockOn() && !!document.querySelector(COUNT_SCREENS))));

/** Ayarlardaki deneme alanı: vuruşları sayaca değil bu fonksiyona yollar. */
export function knockTest(fn) {
  testFn = fn; gotEvent = false; check();
  return () => { testFn = null; check(); };
}
/** Sensör gerçekten veri gönderiyor mu? (açtıktan ~1,5 sn sonra sor) */
export const knockAlive = () => gotEvent;

// Uygulamanın kendi titreşimi (sayaç, rozet kutlaması) vuruş sanılmasın
function hushVibrate() {
  const v = navigator.vibrate?.bind(navigator);
  if (!v || navigator.__lkHush) return;
  navigator.__lkHush = true;
  try {
    navigator.vibrate = p => {
      const ms = Array.isArray(p) ? p.reduce((a, b) => a + (+b || 0), 0) : (+p || 0);
      // vurarak sayma açıkken sayma ekranında titreşim yok: titreşim sensörü şaşırtır
      if (listening && ms > 0) return true;
      if (ms > 0) quietUntil = Math.max(quietUntil, performance.now() + ms + 250);
      return v(p);
    };
  } catch (e) {}
}

export function startKnock() {
  if (!knockSupported()) return;
  hushVibrate();
  addEventListener('pointerdown', () => { touchedAt = performance.now(); }, { capture: true, passive: true });
  addEventListener('scroll', () => { touchedAt = performance.now(); }, { capture: true, passive: true });
  let t;
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(check, 150); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('visibilitychange', check);
  addEventListener('lks-knock-pref', check);
  check();
}
