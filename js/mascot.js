// Loopkeeper'ın maskotu: sayfa başlıklarının yanında oturan 3D turuncu yavru kedi (açılış videosundaki kedi).
// Canlı hali: arka planı şeffaf, döngüde oynayan kısa video (etrafına bakar, göz kırpar, kuyruk sallar).
// Video oynayamazsa ya da telefon şeffaflığı desteklemezse aynı karenin görseli gösterilir (göz kırpma ile).
// Dokununca zıplar; 10 sn dokunulmazsa gözlerini kapatıp uyuklar.
// v: 'sit' (oturan) veya 'paw' (pati sallayan, Stok sayfası)
export function mascot(v = 'sit') {
  const pose = v === 'paw' ? 'wave' : 'sit';
  const vid = n => VIDEO_OK === false ? '' : `<video class="m-vid" src="img/cat/${n}.webm" muted loop playsinline preload="auto" disablepictureinpicture disableremoteplayback${n === 'nap' ? '' : ' autoplay'}></video>`;
  return `<span class="mascot m-${v}" aria-hidden="true"><span class="m-awake"><img class="m-img" src="img/cat/${pose}.webp" alt="" draggable="false" decoding="async">${pose === 'sit' ? '<img class="m-blinkimg" src="img/cat/nap.webp" alt="" draggable="false" decoding="async">' : ''}${vid(pose)}</span><span class="m-asleep"><img class="m-img" src="img/cat/nap.webp" alt="" draggable="false" decoding="async">${vid('nap')}${ZZZ}</span></span>`;
}
// Telefonun şeffaf videoyu gerçekten şeffaf gösterip göstermediğini ilk oynayan videoda bir kez kontrol et
let VIDEO_OK = null;
function alphaWorks(v) {
  try {
    const c = document.createElement('canvas'); c.width = 8; c.height = 8;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(v, 0, 0, 8, 8);
    return x.getImageData(0, 0, 1, 1).data[3] < 40;   // sol üst köşe saydam olmalı
  } catch (e) { return false; }
}
document.addEventListener('playing', e => {
  const v = e.target; if (!(v instanceof HTMLVideoElement) || !v.classList.contains('m-vid')) return;
  if (VIDEO_OK === null) VIDEO_OK = alphaWorks(v);
  if (VIDEO_OK) v.closest('.m-awake, .m-asleep')?.classList.add('live');
  else document.querySelectorAll('.m-vid').forEach(x => { try { x.pause(); } catch (er) {} x.remove(); });
}, true);
document.addEventListener('error', e => { const v = e.target; if (v instanceof HTMLVideoElement && v.classList.contains('m-vid')) v.remove(); }, true);
function syncNapVideos(sleeping) {
  document.querySelectorAll('.mascot .m-vid').forEach(v => {
    const nap = !!v.closest('.m-asleep'); const want = sleeping ? nap : !nap;
    if (want) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } else v.pause();
  });
}
const ZZZ = `<svg class="m-zzz" viewBox="0 0 24 24"><g fill="#9b8bd6" font-family="Inter, system-ui, sans-serif" font-weight="800">
  <text class="z1" x="2" y="22" font-size="7">z</text><text class="z2" x="8" y="15" font-size="9">z</text><text class="z3" x="15" y="8" font-size="11">z</text></g></svg>`;
// 10 saniye dokunulmazsa kedi uyur; dokununca gerinerek uyanır
const IDLE_MS = 10000;
let idle = 0;
function wake() {
  const h = document.documentElement;
  if (h.classList.contains('m-sleeping')) { h.classList.remove('m-sleeping'); h.classList.add('m-waking'); setTimeout(() => h.classList.remove('m-waking'), 700); syncNapVideos(false); }
  clearTimeout(idle); idle = setTimeout(() => { h.classList.add('m-sleeping'); syncNapVideos(true); }, IDLE_MS);
}
['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(t => addEventListener(t, wake, { passive: true, capture: true }));
addEventListener('scroll', wake, { passive: true, capture: true });
addEventListener('hashchange', wake);
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
wake();
// Dokununca küçük bir zıplama
document.addEventListener('click', e => {
  const m = e.target.closest?.('.mascot'); if (!m) return;
  m.classList.remove('hop'); void m.offsetWidth; m.classList.add('hop');
});
