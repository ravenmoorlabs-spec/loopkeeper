// Loopkeeper'ın maskotu: sayfa başlıklarının yanında oturan 3D turuncu yavru kedi (açılış videosundaki kedi).
// Canlı hali: arka planı şeffaf, döngüde oynayan kısa videolar.
//  - Uyanıkken: etrafına bakar, göz kırpar, kuyruk sallar (Stok sayfasında pati sallar).
//  - 10 sn dokunulmazsa: esner, bir tur döner, kıvrılıp yatar ve uyur; arada bir yuvarlanıp gerinir.
//  - Dokununca: hemen uyanıp oturur (kısa bir gerinme ile).
// Video oynayamazsa ya da telefon şeffaflığı desteklemezse aynı karelerin görselleri gösterilir.
// v: 'sit' (oturan) veya 'paw' (pati sallayan, Stok sayfası)
export function mascot(v = 'sit') {
  const pose = v === 'paw' ? 'wave' : 'sit';
  const live = VIDEO_OK !== false;
  const awakeVid = live ? `<video class="m-vid" src="img/cat/${pose}.webm" muted loop playsinline autoplay preload="auto" disablepictureinpicture disableremoteplayback></video>` : '';
  const sleepVids = live ? SLEEP.map(n => `<video class="m-sv" data-n="${n}" src="img/cat/${n}.webm" muted playsinline preload="auto" disablepictureinpicture disableremoteplayback${n === 'sleep' ? ' loop' : ''}></video>`).join('') : '';
  return `<span class="mascot m-${v}" aria-hidden="true"><span class="m-awake"><img class="m-img" src="img/cat/${pose}.webp" alt="" draggable="false" decoding="async">${pose === 'sit' ? '<img class="m-blinkimg" src="img/cat/nap.webp" alt="" draggable="false" decoding="async">' : ''}${awakeVid}${live ? '<canvas class="m-cv"></canvas>' : ''}</span><span class="m-asleep"><img class="m-curl" src="img/cat/curl.webp" alt="" draggable="false" decoding="async">${sleepVids}${live ? '<canvas class="m-cv"></canvas>' : ''}${ZZZ}</span></span>`;
}
const SLEEP = ['lie', 'sleep', 'roll'];   // yatma, uyuma döngüsü, yuvarlanıp gerinme
const ZZZ = `<svg class="m-zzz" viewBox="0 0 24 24"><g fill="#9b8bd6" font-family="Inter, system-ui, sans-serif" font-weight="800">
  <text class="z1" x="2" y="22" font-size="7">z</text><text class="z2" x="8" y="15" font-size="9">z</text><text class="z3" x="15" y="8" font-size="11">z</text></g></svg>`;

// Telefonun şeffaf videoyu gerçekten şeffaf gösterip göstermediğini ilk oynayan videoda bir kez kontrol et
let VIDEO_OK = null;
function alphaWorks(v) {
  try {
    const c = document.createElement('canvas'); c.width = 8; c.height = 8;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(v, 0, 0, 8, 8);
    return x.getImageData(0, 0, 1, 1).data[3] < 40;   // sol üst köşe saydam olmalı
  } catch (e) { return false; }
}
function dropVideos() { document.querySelectorAll('.mascot video').forEach(x => { try { x.pause(); } catch (er) {} x.remove(); }); }
document.addEventListener('playing', e => {
  const v = e.target; if (!(v instanceof HTMLVideoElement) || !v.classList.contains('m-vid')) return;
  if (VIDEO_OK === null) VIDEO_OK = alphaWorks(v);
  if (VIDEO_OK) startDraw(); else dropVideos();
}, true);

// ---------- Tuvale çizim ----------
// Videolar görünmez; her katmanın tuvaline o an oynayan videonun karesi çizilir. Tuval son kareyi tuttuğu için
// döngü başa dönerken ya da bir sahneden diğerine geçerken araya boş/eski kare girmez (yanıp sönme olmaz).
let drawing = false, pendingStart = null;
function target(layer) {
  return layer.classList.contains('m-awake') ? layer.querySelector('.m-vid') : layer.querySelector('.m-sv.cur');
}
function drawFrame() {
  if (!document.querySelector('.mascot video')) { drawing = false; return; }
  document.querySelectorAll('.mascot .m-awake, .mascot .m-asleep').forEach(layer => {
    const cv = layer.querySelector('.m-cv'), v = target(layer);
    if (!cv || !v || v.readyState < 2 || v.seeking || !v.videoWidth) return;
    if (cv.width !== v.videoWidth || cv.height !== v.videoHeight) { cv.width = v.videoWidth; cv.height = v.videoHeight; }
    const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(v, 0, 0);
    if (!layer.classList.contains('live')) layer.classList.add('live');
    if (pendingStart && layer.classList.contains('m-asleep') && v.dataset.n === pendingStart.n) { const f = pendingStart.fn; pendingStart = null; f?.(); }
  });
  requestAnimationFrame(drawFrame);
}
function startDraw() { if (!drawing && VIDEO_OK) { drawing = true; requestAnimationFrame(drawFrame); } }
document.addEventListener('error', e => { const v = e.target; if (v instanceof HTMLVideoElement && v.closest?.('.mascot')) v.remove(); }, true);

// ---------- Uyku sahnesi ----------
const H = document.documentElement;
let state = 'awake', rollT = 0, seq = 0;
const vids = n => [...document.querySelectorAll(`.mascot .m-sv[data-n="${n}"]`)];
const awakeVids = () => [...document.querySelectorAll('.mascot .m-vid')];
const canAnimate = () => VIDEO_OK === true && vids('lie').length > 0;
// Bir sahneyi baştan oynat. Tuval, yeni sahnenin ilk karesi hazır olana kadar önceki kareyi gösterir; bitince onEnd
function go(n, { onStart, onEnd } = {}) {
  const my = ++seq, vs = vids(n);
  if (!vs.length) { onStart?.(); onEnd?.(); return; }
  pendingStart = onStart ? { n, fn: onStart } : null;
  document.querySelectorAll('.mascot .m-sv').forEach(x => { const on = x.dataset.n === n; x.classList.toggle('cur', on); if (!on) x.pause(); });
  vs.forEach((v, i) => {
    try { v.currentTime = 0; } catch (e) {}
    v.onended = i === 0 && onEnd ? () => { if (my === seq) onEnd(); } : null;
    const p = v.play(); if (p && p.catch) p.catch(() => { if (my === seq) { pendingStart = null; onStart?.(); onEnd?.(); } });
  });
  startDraw();
}
function scheduleRoll() {
  clearTimeout(rollT);
  rollT = setTimeout(() => {
    if (state !== 'asleep') return;
    go('roll', { onEnd: () => { if (state === 'asleep') { go('sleep'); scheduleRoll(); } } });
  }, 14000 + Math.random() * 12000);
}
function fallAsleep() {
  if (state !== 'awake') return;
  if (!canAnimate()) { state = 'asleep'; H.classList.add('m-sleeping', 'm-static', 'm-zz'); return; }
  state = 'lying';
  go('lie', {
    onStart: () => { H.classList.add('m-sleeping'); awakeVids().forEach(v => v.pause()); },
    onEnd: () => { if (state !== 'lying') return; state = 'asleep'; H.classList.add('m-zz'); go('sleep'); scheduleRoll(); }
  });
}
function awake() {
  state = 'awake'; seq++; clearTimeout(rollT);
  H.classList.remove('m-sleeping', 'm-static', 'm-zz');
  const my = seq;   // uyku karesi, yumuşak geçiş bitene kadar görünür kalsın
  setTimeout(() => { if (state === 'awake' && my === seq) document.querySelectorAll('.mascot .m-sv').forEach(v => { v.classList.remove('cur'); v.pause(); }); }, 400);
  awakeVids().forEach(v => { const p = v.play(); if (p && p.catch) p.catch(() => {}); });
}
function wakeUp(instant) {
  clearTimeout(rollT);
  if (state === 'awake') return;
  // Uyanınca doğrudan oturan haline geçer: yumuşak geçiş + küçük bir gerinme
  if (!instant) { H.classList.add('m-waking'); setTimeout(() => H.classList.remove('m-waking'), 700); }
  awake();
}
// 10 saniye dokunulmazsa kedi uyur; dokununca kalkar
const IDLE_MS = 10000;
let idle = 0;
function poke(instant) {
  wakeUp(instant === true);
  clearTimeout(idle); idle = setTimeout(fallAsleep, IDLE_MS);
}
['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(t => addEventListener(t, poke, { passive: true, capture: true }));
addEventListener('scroll', poke, { passive: true, capture: true });
addEventListener('hashchange', () => poke(true));   // yeni sayfadaki kedi uyanık başlasın
document.addEventListener('visibilitychange', () => { if (!document.hidden) poke(true); });
poke(true);
// Dokununca küçük bir zıplama
document.addEventListener('click', e => {
  const m = e.target.closest?.('.mascot'); if (!m) return;
  m.classList.remove('hop'); void m.offsetWidth; m.classList.add('hop');
});
