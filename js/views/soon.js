// EKRAN: Henüz yapılmamış bölümler için "yakında" sayfası (sonraki aşamalarda dolacak).
import { icon } from '../icons.js';

const INFO = {
  stash: { title: 'Yarn stash', ic: 'stash', text: 'Keep every skein with brand, colour, dye lot and yardage — and see which projects it can cover.' },
  tools: { title: 'Tools', ic: 'tools', text: 'Gauge, increase and decrease spacing, yarn amount and size conversion calculators.' },
  stats: { title: 'Stats', ic: 'stats', text: 'Rows, hours and finished projects over time, with your crafting streaks.' }
};

export function renderSoon(root, key) {
  const i = INFO[key];
  root.innerHTML = `
  <div class="page">
    <header class="page-head"><h1>${i.title}</h1></header>
    <div class="empty soon">
      <div class="soon-ic">${icon(i.ic)}</div>
      <h2>Coming in the next update</h2>
      <p>${i.text}</p>
    </div>
  </div>`;
}
