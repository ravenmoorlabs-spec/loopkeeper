// Loopkeeper'ın maskotu: sayfa başlıklarının yanında oturan turuncu yavru kedi.
// Kuyruğunu sallar, göz kırpar, ara sıra kulağını oynatır; dokununca zıplar.
export function mascot(v = 'sit') {
  return `<span class="mascot m-${v}" aria-hidden="true"><svg viewBox="0 0 56 46">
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
  </svg></span>`;
}
// Dokununca küçük bir zıplama
document.addEventListener('click', e => {
  const m = e.target.closest?.('.mascot'); if (!m) return;
  m.classList.remove('hop'); void m.offsetWidth; m.classList.add('hop');
});
