// Alt çubuk için renkli, sevimli simgeler (çıkartma tarzı, koyu kahve kontur)
const O = '#5a3b36';            // kontur rengi
const svg = body => `<svg class="nicon" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="${O}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;

export const NAV_ICONS = {
  // Bacalı, kalp pencereli küçük ev
  home: svg(`
    <path d="M33 10v7l-4-3v-4z" fill="#c98a6b"/>
    <circle cx="34" cy="6" r="2.2" fill="#eef1f4" stroke-width="1.3"/><circle cx="37.5" cy="4" r="1.6" fill="#eef1f4" stroke-width="1.2"/>
    <path d="M8 23 24 9l16 14" fill="#f08a76"/>
    <path d="M11.5 21.5V40h25V21.5L24 11z" fill="#ffe3cf"/>
    <path d="M6.5 24.5 24 9l17.5 15.5" fill="none"/>
    <path d="M20 40v-8a4 4 0 0 1 8 0v8z" fill="#f6b5a4"/>
    <path d="M17.4 23.3c-1.6-1.6-4.2.1-2.9 2.3l2.9 2.9 2.9-2.9c1.3-2.2-1.3-3.9-2.9-2.3z" fill="#ff6f91" stroke-width="1.4"/>
    <rect x="28.5" y="22.5" width="5" height="5" rx="1.2" fill="#bfe6f5" stroke-width="1.6"/>
    <path d="M8 40h32" />
    <circle cx="11" cy="38" r="2.4" fill="#9ed58f" stroke-width="1.4"/><circle cx="37" cy="38" r="2.4" fill="#9ed58f" stroke-width="1.4"/>`),

  // Şişlerde örülen pembe parça
  projects: svg(`
    <path d="M9 41 33 7" stroke="#c98a6b" stroke-width="3.2"/><path d="M9 41 33 7" stroke-width="1"/>
    <path d="M39 41 15 7" stroke="#c98a6b" stroke-width="3.2"/><path d="M39 41 15 7" stroke-width="1"/>
    <circle cx="33.5" cy="6.5" r="2.4" fill="#ff8fab" stroke-width="1.4"/><circle cx="14.5" cy="6.5" r="2.4" fill="#ff8fab" stroke-width="1.4"/>
    <path d="M12 21h24l-2 16H14z" fill="#ffb3c6"/>
    <path d="M17 24l2 3 2-3M23 24l2 3 2-3M29 24l2 3 2-3M17 29.5l2 3 2-3M23 29.5l2 3 2-3M29 29.5l2 3 2-3" stroke="#e0607e" stroke-width="1.5"/>
    <path d="M24 37c0 3 2 4 4 4.5" stroke="#e0607e" stroke-width="1.6"/>`),

  // Yumak dolu hasır sepet
  stash: svg(`
    <circle cx="16" cy="19" r="7" fill="#c9b6f2"/><path d="M11 16c3 0 7 2 8 7M13 13c3 1 6 4 6 8" stroke-width="1.3"/>
    <circle cx="31" cy="17" r="8" fill="#ffd166"/><path d="M25 15c4-1 9 1 11 5M27 11c3 2 5 6 5 10" stroke-width="1.3"/>
    <circle cx="24" cy="23" r="6" fill="#9ed8c2"/><path d="M19.5 22c3-1 6 0 8.5 3" stroke-width="1.3"/>
    <path d="M7 24h34l-3.5 15a3 3 0 0 1-3 2.3H13.5a3 3 0 0 1-3-2.3z" fill="#e8b98a"/>
    <path d="M9 30h30M10.5 35.5h27M16 24l1.5 17M24 24v17M32 24l-1.5 17" stroke="#b9845a" stroke-width="1.4"/>
    <path d="M7 24h34" />`),

  // Pembe mezura ve tığ
  tools: svg(`
    <path d="M30 39c4 0 8-1 11-3" stroke="#ffd166" stroke-width="5"/><path d="M30 39c4 0 8-1 11-3" stroke-width="1"/>
    <circle cx="21" cy="28" r="13" fill="#ff9eb5"/>
    <circle cx="21" cy="28" r="6.5" fill="#ffe3ea"/>
    <circle cx="21" cy="28" r="2" fill="${O}" stroke="none"/>
    <path d="M14 18.5 16 21M28 18.5 26 21M31 28h-3M11 28h3M14 37.5 16 35M28 37.5 26 35" stroke-width="1.4"/>
    <path d="M36 4 27 13" stroke="#8ec9ff" stroke-width="3.2"/><path d="M36 4 27 13" stroke-width="1"/>
    <path d="M27 13c-1.6 1.6-3.6.6-3-1" stroke-width="1.6"/>`),

  // Büyüyen makara sütunları (istatistik)
  stats: svg(`
    <rect x="7" y="27" width="9" height="14" rx="2" fill="#9ed8c2"/>
    <rect x="19.5" y="18" width="9" height="23" rx="2" fill="#ffd166"/>
    <rect x="32" y="9" width="9" height="32" rx="2" fill="#ff9eb5"/>
    <path d="M5.5 27h12M5.5 41h12M18 18h12M18 41h12M30.5 9h12M30.5 41h12" stroke-width="2.4"/>
    <path d="M8.5 31h6M8.5 35h6M21 22h6M21 26h6M21 30h6M33.5 13h6M33.5 17h6M33.5 21h6" stroke="#fff" stroke-width="1.4" opacity=".9"/>
    <path d="M40 6.5c-.9-1.8-3.6-.8-3 1.2l3 2.6 3-2.6c.6-2-2.1-3-3-1.2z" fill="#ff6f91" stroke-width="1.2" transform="translate(-4 -3)"/>`)
};

// 3D simgeler (Pixar tarzı görseller); seçili sekmede arkasından yavru kedi başını uzatır
const img3d = n => `<span class="nicon nimg" aria-hidden="true"><img src="img/nav/${n}.webp" alt="" draggable="false" decoding="async"></span>`;
for (const k of ['home', 'projects', 'stash', 'tools', 'stats']) NAV_ICONS[k] = img3d(k);
export const NAV_PEEK = '<img class="npeek" src="img/nav/peek.webp" alt="" aria-hidden="true" draggable="false" decoding="async">';
