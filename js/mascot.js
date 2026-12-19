// Loopkeeper'ın maskotu: sayfa başlıklarının yanında oturan turuncu yavru kedi.
// Kuyruğunu sallar, göz kırpar, ara sıra kulağını oynatır; dokununca zıplar.
export function mascot(v = 'sit') {
  return `<span class="mascot m-${v}" aria-hidden="true"><svg class="m-awake" viewBox="0 0 56 46">
    <ellipse cx="26" cy="44" rx="19" ry="2.4" fill="currentColor" opacity=".10"/>
    <path class="m-tail" d="M36 40c9 0 13-7 11-15-1-4 2-6 4-3" fill="none" stroke="#f2a65a" stroke-width="4.6" stroke-linecap="round"/>
    <path d="M14 43c-2-13 3-23 13-23s15 10 13 23z" fill="#f2a65a"/>
    <path d="M21 43c0-8 2-14 6-14s6 6 6 14z" fill="#fde3c4"/>
    <path d="M33 27c2 2 3 5 2 8M36 31c1 2 2 4 1 7" fill="none" stroke="#d9823b" stroke-width="1.6" stroke-linecap="round"/>
    <g class="m-head">
      <path class="m-earl" d="M13 12l2-10 7 7z" fill="#f2a65a"/><path class="m-earr" d="M33 9l5-9 2 11z" fill="#f2a65a"/>
      <path d="M15.4 9.5l1.1-5 3.4 3.3zM34.8 8l2.6-4.4 1 5.2z" fill="#ffb3c6"/>
      <ellipse cx="27" cy="17" rx="13.5" ry="11.5" fill="#f2a65a"/>
      <path d="M23 7.5q4 2 8 0M24 11q3 1.4 6 0" fill="none" stroke="#d9823b" stroke-width="1.4" stroke-linecap="round"/>
      <ellipse cx="27" cy="22" rx="7" ry="4.6" fill="#fde3c4"/>
      <g class="m-eyes" fill="#3b2a2a"><ellipse cx="21.5" cy="16.5" rx="2" ry="2.5"/><ellipse cx="32.5" cy="16.5" rx="2" ry="2.5"/></g>
      <circle cx="22.2" cy="15.6" r=".65" fill="#fff"/><circle cx="33.2" cy="15.6" r=".65" fill="#fff"/>
      <path d="M25.6 20.3h2.8l-1.4 1.6z" fill="#ff8fab"/>
      <path d="M27 21.9v1.2q-1.7 1.7-3 .4M27 23.1q1.7 1.7 3 .4" fill="none" stroke="#b5654a" stroke-width=".9" stroke-linecap="round"/>
      <path d="M19 21l-7-1M19 23l-7 1.6M35 21l7-1M35 23l7 1.6" stroke="#c98b6a" stroke-width=".7" stroke-linecap="round"/>
      <ellipse cx="18.5" cy="21" rx="2.4" ry="1.4" fill="#ff9eb0" opacity=".5"/><ellipse cx="35.5" cy="21" rx="2.4" ry="1.4" fill="#ff9eb0" opacity=".5"/>
    </g>
    ${v === 'paw' ? `<g class="m-pawball"><circle cx="8" cy="39" r="5.5" fill="#ffb3c6"/><path d="M3.8 37c3 0 6 2 7.4 5M5.5 34.5c2.6 1 4.5 3.5 5 6.4" fill="none" stroke="#e0607e" stroke-width="1.1" stroke-linecap="round"/></g>
    <path class="m-paw" d="M18 36q-4 1-6.5 3" stroke="#f2a65a" stroke-width="4" stroke-linecap="round" fill="none"/>` : ''}
    <path d="M20 43q0-4 3.2-4t3.2 4zM28 43q0-4 3.2-4t3.2 4z" fill="#fde3c4"/>
  </svg>${SLEEP}</span>`;
}
// Uyuyan hali: kıvrılmış yatan kedi, kapalı gözler, nefes alan gövde, uçuşan z'ler
const SLEEP = `<svg class="m-asleep" viewBox="0 0 56 46">
    <ellipse cx="29" cy="44" rx="23" ry="2.4" fill="currentColor" opacity=".10"/>
    <g class="m-breath">
      <ellipse cx="32" cy="35" rx="20" ry="9.5" fill="#f2a65a"/>
      <path d="M28 26.5q2 4 0 8M35 26q2 4 0 8.5M42 27.5q1.6 3.5 0 7" fill="none" stroke="#d9823b" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M50 37c4 5-2 9-14 9-9 0-16-1-21-3" fill="none" stroke="#f2a65a" stroke-width="4.6" stroke-linecap="round"/>
      <path d="M50 37c3 4-1 7.5-6 8.3" fill="none" stroke="#d9823b" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>
    </g>
    <g class="m-sleephead">
      <path d="M6 30l0-10 8 5zM18 24l5-8 2 10z" fill="#f2a65a"/>
      <path d="M7.6 27.5l.2-5 3.8 2.5zM19.8 23.5l2.4-4 1 4.8z" fill="#ffb3c6"/>
      <ellipse cx="15" cy="35" rx="11.5" ry="9.5" fill="#f2a65a"/>
      <ellipse cx="13" cy="39" rx="6.5" ry="4" fill="#fde3c4"/>
      <path d="M8 34q2.2 1.6 4.4 0M16.5 34q2.2 1.6 4.4 0" fill="none" stroke="#3b2a2a" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M12 37.6h2.4l-1.2 1.3z" fill="#ff8fab"/>
      <ellipse cx="7.5" cy="38.5" rx="2.2" ry="1.3" fill="#ff9eb0" opacity=".5"/>
      <path d="M19 41q-4 3.5-10 2" fill="none" stroke="#fde3c4" stroke-width="3.6" stroke-linecap="round"/>
    </g>
    <g class="m-zzz" fill="#9b8bd6" font-family="Inter, system-ui, sans-serif" font-weight="800">
      <text class="z1" x="24" y="22" font-size="7">z</text><text class="z2" x="30" y="15" font-size="9">z</text><text class="z3" x="38" y="7" font-size="11">z</text>
    </g>
  </svg>`;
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
