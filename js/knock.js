// Vurarak sayma: telefon masada ya da kucakta dururken iki kez hafifçe vurmak bir sıra ekler.
// Telefonun hareket sensörünü (DeviceMotion) kullanır; internet ve izin gerekmez.
import { prefs } from './db.js';
import { isPro } from './pro.js';

const COUNT_SCREENS = '#plus, #stNext, .focus';
// Hassasiyet → tepe eşiği (m/s², yerçekimi hariç ivme)
const LEVELS = { high: 0.9, mid: 1.6, low: 2.6 };

export const knockSupported = () => typeof window.DeviceMotionEvent !== 'undefined';
export const knockOn = () => !!prefs.get('knock', false) && isPro();

let listening = false, testFn = null, gotEvent = false;
let g = null, noise = 0.15, peakAt = 0, lastHi = 0, hiStart = 0, quietUntil = 0, peaks = [], decide = 0;

function fire() {
  if (testFn) return testFn();
  if (document.querySelector('.scrim, .tour')) return;
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'AudioVolumeUp', bubbles: true, cancelable: true }));
}

function onMotion(e) {
  gotEvent = true;
  const now = performance.now();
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
  const thr = LEVELS[prefs.get('knockSens', 'mid')] || LEVELS.mid;
  // Bir vuruş, sinyal 70 ms susana kadar sürer. Sert vuruşun uzun titreşimi
  // ikinci/üçüncü vuruş sanılmasın (yoksa "sarsıntı" deyip hiç saymıyordu).
  const ringing = now - lastHi < 70;
  const hi = m >= thr * 0.7;
  if (hi && !ringing) hiStart = now;
  if (hi) lastHi = now;
  // genel hareket seviyesi (elde sallanma, yürüme). Tepe değeri kırpılır ki sert bir
  // vuruşun kendi titreşimi bunu şişirip vuruşu iptal etmesin; telefonun kendi titreşimi katılmaz.
  if (now >= quietUntil) noise += (Math.min(m, thr * 1.2) - noise) * 0.03;
  if (hi && lastHi - hiStart > 300) { peaks = []; return; }   // vuruş değil, süren hareket
  if (now < quietUntil) return;
  if (m < thr || ringing) return;
  peakAt = now;
  peaks = peaks.filter(t0 => now - t0 < 1500); peaks.push(now);
  if (noise > thr * 0.5) { peaks = []; return; }      // telefon elde sallanıyor
  const n = peaks.length, dt = n >= 2 ? peaks[n - 1] - peaks[n - 2] : 0;
  if (n >= 2 && dt >= 110 && dt <= 650) {
    clearTimeout(decide);
    // üçüncü bir vuruş gelirse bu bir sarsıntıdır; gelmezse say
    decide = setTimeout(() => {
      const t1 = performance.now();
      if (peaks.filter(t0 => t1 - t0 < 1000).length === 2 && noise < thr * 0.5) { quietUntil = t1 + 900; peaks = []; fire(); }
      else peaks = [];
    }, 320);
  }
}

function setListen(on) {
  if (on === listening) return;
  listening = on;
  if (on) { g = null; noise = 0.15; peaks = []; addEventListener('devicemotion', onMotion); }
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
      if (ms > 0) quietUntil = Math.max(quietUntil, performance.now() + ms + 250);
      return v(p);
    };
  } catch (e) {}
}

export function startKnock() {
  if (!knockSupported()) return;
  hushVibrate();
  let t;
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(check, 150); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('visibilitychange', check);
  addEventListener('lks-knock-pref', check);
  check();
}
