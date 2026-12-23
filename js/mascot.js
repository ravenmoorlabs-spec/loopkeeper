// Loopkeeper'ın maskotu: sayfa başlıklarının yanında oturan 3D turuncu yavru kedi (açılış videosundaki kedi).
// Ara sıra göz kırpar, hafifçe sallanır; dokununca zıplar; 10 sn dokunulmazsa gözlerini kapatıp uyuklar.
// v: 'sit' (oturan) veya 'paw' (pati sallayan, Stok sayfası)
export function mascot(v = 'sit') {
  const pose = v === 'paw' ? 'wave' : 'sit';
  return `<span class="mascot m-${v}" aria-hidden="true"><span class="m-awake"><img class="m-img" src="img/cat/${pose}.webp" alt="" draggable="false" decoding="async">${pose === 'sit' ? '<img class="m-blinkimg" src="img/cat/nap.webp" alt="" draggable="false" decoding="async">' : ''}</span><span class="m-asleep"><img class="m-img" src="img/cat/nap.webp" alt="" draggable="false" decoding="async">${ZZZ}</span></span>`;
}
const ZZZ = `<svg class="m-zzz" viewBox="0 0 24 24"><g fill="#9b8bd6" font-family="Inter, system-ui, sans-serif" font-weight="800">
  <text class="z1" x="2" y="22" font-size="7">z</text><text class="z2" x="8" y="15" font-size="9">z</text><text class="z3" x="15" y="8" font-size="11">z</text></g></svg>`;
// 10 saniye dokunulmazsa kedi uyur; dokununca gerinerek uyanır
const IDLE_MS = 10000;
let idle = 0;
function wake() {
  const h = document.documentElement;
  if (h.classList.contains('m-sleeping')) { h.classList.remove('m-sleeping'); h.classList.add('m-waking'); setTimeout(() => h.classList.remove('m-waking'), 700); }
  clearTimeout(idle); idle = setTimeout(() => h.classList.add('m-sleeping'), IDLE_MS);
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
