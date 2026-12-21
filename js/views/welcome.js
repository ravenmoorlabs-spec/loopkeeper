// EKRAN: İlk açılış tanıtımı — 3 kaydırmalı sayfa.
import { prefs } from '../db.js';
import { icon } from '../icons.js';
import { $, $$ } from '../ui.js';

const SLIDES = [
  { img: 'samples/cardigan-1.jpg', title: 'Every row, accounted for', text: 'One big button counts rows and stitches. Made a mistake? Undo it in a tap.' },
  { img: 'samples/granny-1.jpg', title: 'Patterns that remember for you', text: 'Repeat counters and row reminders tell you exactly when to increase, decrease or change colour.' },
  { img: 'samples/bunny-1.jpg', title: 'Every project, beautifully kept', text: 'Photos, notes, time and progress for each piece — stored privately on your phone.' },
  { img: 'samples/beanie-1.jpg', title: 'Count without touching the screen', text: 'Knock twice on the table, say “next” or press a volume button. Your hands stay on the yarn.' },
  { img: 'img/photos/tool-translate.jpg', title: 'Any pattern, made for you', text: 'Translate English patterns, resize them for your gauge, turn photos into charts and make amigurumi patterns in seconds.' },
  { img: 'samples/granny-2.jpg', title: 'Keep the yarn moving', text: 'Set a daily goal, earn badges, get a gentle reminder and turn your progress photos into a video.' }
];

export function renderWelcome(root) {
  root.innerHTML = `
  <div class="welcome">
    <button class="btn btn-ghost skip" id="skip">Skip</button>
    <div class="slides" id="slides">${SLIDES.map((s, i) => `
      <section class="slide" aria-label="Slide ${i + 1} of ${SLIDES.length}">
        <div class="slide-img"><img src="${s.img}" alt="" ${i ? 'loading="lazy"' : ''}></div>
        <div class="slide-text"><h1>${s.title}</h1><p>${s.text}</p></div>
      </section>`).join('')}
    </div>
    <div class="welcome-foot">
      <div class="pager" id="pager">${SLIDES.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>
      <button class="btn btn-primary btn-block" id="next">Next ${icon('arrow')}</button>
    </div>
  </div>`;

  const track = $('#slides', root);
  let idx = 0;
  const done = () => { prefs.set('onboarded', true); location.hash = '#/home'; };
  const sync = () => {
    idx = Math.round(track.scrollLeft / track.clientWidth);
    $$('#pager i', root).forEach((d, i) => d.classList.toggle('on', i === idx));
    $('#next', root).innerHTML = idx === SLIDES.length - 1 ? 'Get started' : `Next ${icon('arrow')}`;
  };
  track.addEventListener('scroll', () => requestAnimationFrame(sync), { passive: true });
  $('#next', root).onclick = () => {
    if (idx >= SLIDES.length - 1) return done();
    track.scrollTo({ left: (idx + 1) * track.clientWidth, behavior: 'smooth' });
  };
  $('#skip', root).onclick = done;
  // Resme ya da yazıya dokunmak sayfayı değiştirir: sol kenar geri, geri kalanı ileri.
  let lastTap = 0;
  track.addEventListener('click', e => {
    const now = Date.now(); if (now - lastTap < 350) return; lastTap = now;
    const r = track.getBoundingClientRect();
    if (e.clientX - r.left < r.width * 0.25 && idx > 0) return track.scrollTo({ left: (idx - 1) * track.clientWidth, behavior: 'smooth' });
    $('#next', root).click();
  });
  root.firstElementChild.onkeydown = e => {
    if (e.key === 'ArrowRight') track.scrollBy({ left: track.clientWidth, behavior: 'smooth' });
    if (e.key === 'ArrowLeft') track.scrollBy({ left: -track.clientWidth, behavior: 'smooth' });
  };
}
