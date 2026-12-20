// Rehberli tur: ekran kararır, bir düğme parlak çerçeveyle vurgulanır, maskot kedi yanında kısa bir açıklama yapar.
// Her tur bir kez gösterilir (prefs: tour-<ad>), "Geç" ile atlanabilir, Ayarlar'dan yeniden başlatılabilir.
import { prefs } from './db.js';
import { td, locale } from './i18n.js';
import { mascot } from './mascot.js';

const TOURS = {
  home: [
    { title: 'Hi, I’m your knitting buddy!', text: 'Let me show you around Loopkeeper. It only takes a few seconds.' },
    { sel: ['.start-card .btn-accent', '#quickRow', '.cont'], title: 'Start a project', text: 'Create a project for each piece you’re working on. Your rows, time, photos and notes stay together.' },
    { sel: '#trySample', title: 'Just looking?', text: 'Open a ready-made sample project and try everything before you start your own.' },
    { sel: '.kpis', title: 'Your week at a glance', text: 'Rows, crafting time and your day streak update as you work.' },
    { sel: '#nav', title: 'Everything in one place', text: ['Projects, your yarn stash, handy calculators and your stats are down here.', 'You can also swipe left or right to switch sections.'] },
    { sel: '#nav', v: 2, onlyNew: true, title: 'Swipe between sections', text: 'You can also swipe left or right to switch sections.' },
    { sel: '#themeBtn', v: 2, title: 'Light or dark', text: 'Choose a light or dark look, or follow your phone’s setting.' },
    { sel: '#wrBan', v: 4, title: 'Your year in yarn', text: 'See your year in rows, hours and projects, and share it.' },
    { sel: '#bkCard', v: 2, title: 'Keep a backup', text: 'Send a copy of your projects to Google Drive in one tap.' },
    { v: 3, nativeOnly: true, title: 'Widget and notifications', text: 'Add the Loopkeeper widget to your home screen, or turn on the row counter in notifications in Settings.' },
    { sel: '.home-head a.icon-btn', title: 'Settings', text: 'Language, theme, vibration and backups live here. You can replay this tour from Settings too.' },
  ],
  counter: [
    { sel: '#plus', title: 'Count a row', text: 'Tap <b>+ Row</b> every time you finish a row. The ring fills up as you get closer to your goal.' },
    { sel: '#undo', title: 'Made a mistake?', text: '<b>Undo</b> puts everything back exactly as it was, counters and reminders too.' },
    { sel: '#timerBtn', title: 'Time your sessions', text: 'Start the timer while you work to see how long each project takes.' },
    { sel: '#focusBtn', title: 'Focus mode', text: 'A big, simple counter. The whole screen becomes a button, perfect with yarn in your hands.' },
    { sel: '#micBtn', title: 'Count with your voice', text: 'Tap the microphone and Loopkeeper counts rows by your voice, so your hands stay on the yarn.' },
    { sel: '#addReminder', title: 'Pattern reminders', text: 'Add reminders like “decrease every 6 rows” and extra counters for repeats.' },
    { sel: '#plus', v: 2, title: 'Count with a remote', text: 'A Bluetooth page turner or camera remote can count rows too: forward adds a row, back undoes it.' },
    { sel: '#plus', v: 3, nativeOnly: true, title: 'Count with volume buttons', text: 'Press volume up to add a row and volume down to undo, without looking at the screen.' },
    { sel: '#knockBtn', v: 5, title: 'Knock to count', text: 'Turn this on, put the phone down and knock twice on the table to add a row. No hands on the screen, no talking.' },
    { sel: '#forecast', v: 4, title: 'When will it be done?', text: 'Loopkeeper uses your pace to estimate the finish date, and tells you how many rows a day you need to meet your due date.' },
    { sel: '#more', v: 2, global: true, title: 'Share and finish', text: 'From this menu, mark the project as finished, update your stash and share a project card.' },
  ],
  pattern: [
    { sel: ['#addWritten', '.pat-w'], title: 'Written patterns', text: 'Paste a written pattern and tick off each step. Your row counter can follow along.' },
    { sel: '#addLink', title: 'Pattern links', text: 'Save web pages and videos you follow. You can also share a link or PDF to Loopkeeper from any app.' },
    { sel: '.pat-add', title: 'PDF and photo patterns', text: 'In the pattern reader, a highlighter follows your rows. Turn on the column marker in the ⋯ menu for charts.' },
  ],
  tools: [
    { sel: 'a.tcard[href="#/tools/yarnleft"]', v: 3, title: 'Will my yarn last?', text: 'Weigh your ball twice, a few rows apart. Loopkeeper tells you the row where it runs out and how many balls to buy.' },
    { sel: 'a.tcard[href="#/tools/resize"]', v: 3, title: 'Pattern resizer', text: 'Different gauge than the pattern? Paste it and every stitch and row count is rewritten for you.' },
    { sel: 'a.tcard[href="#/tools/translate"]', v: 2, title: 'Pattern translator', text: 'Read English patterns in your own language. Paste a pattern and every abbreviation is explained.' },
    { sel: 'a.tcard[href="#/tools/stitches"]', title: 'Stitch guide', text: 'Forgot how a stitch goes? Step-by-step help with a video for each one.' },
  ],
  settings: [
    { sel: '.set-row:has(#knock)', v: 2, title: 'Knock to count', text: 'Knock twice on the table or on the phone to add a row' },
    { sel: '.set-row:has(#volKeys)', nativeOnly: true, title: 'Count with volume buttons', text: 'Volume up adds a row, volume down undoes it, while counting' },
    { sel: '.set-row:has(#notifCounter)', nativeOnly: true, title: 'Row counter in notifications', text: 'Add rows from the notification and lock screen' },
  ],
  stats: [
    { sel: '.wr-link', title: 'Your year in yarn', text: 'See your year in rows, hours and projects, and share it.' },
  ],
  steps: [
    { sel: '#stTr', global: true, title: 'Show in my language', text: 'Turn English abbreviations into your language. The original line stays underneath.' },
  ],
  list: [
    { sel: '#tagF:not([hidden])', title: 'Filter by tag', text: 'Tap a tag to see only those projects.' },
  ],
};

let active = null;

// Turlar sürümlüdür: yeni özellik adımları v: 2 ile işaretlenir. Eski turu görmüş kullanıcıya
// sadece yeni adımlar "Yenilikler" olarak bir kez gösterilir.
const latest = name => Math.max(1, ...TOURS[name].map(s => s.v || 1));
const seenV = name => { const v = prefs.get('tour-' + name, false); return v === true ? 1 : +v || 0; };
export function tourDone(name) { return seenV(name) >= latest(name); }
export function resetTours() { Object.keys(TOURS).forEach(n => prefs.set('tour-' + n, false)); }

// Turu, istenen sayfa hazır olduktan sonra ve açılış ekranı kapandıktan sonra başlatır
export function maybeTour(name, root) {
  if (tourDone(name) || active || !prefs.get('onboarded', false) || navigator.webdriver && !window.__tourTest) return;
  const start = () => {
    if (document.getElementById('splash')) return setTimeout(start, 300);
    if (!root.isConnected || tourDone(name) || active) return;
    run(name, root);
  };
  setTimeout(start, 700);
}

function find(sel, root, global = false) {
  for (const s of [].concat(sel || [])) {
    for (const el of document.querySelectorAll(s)) {
      const r = el.getBoundingClientRect();
      if (r.width && r.height && (global || root.contains(el) || el.id === 'nav')) return el;
    }
  }
  return null;
}

function run(name, root) {
  const seen = seenV(name);
  const native = document.documentElement.classList.contains('native');
  let steps = TOURS[name].filter(s => (seen ? (s.v || 1) > seen : !s.onlyNew) && (!s.nativeOnly || native) && (!s.sel || find(s.sel, root, s.global)));
  if (!steps.length) return;
  if (seen && name === 'home') steps.unshift({ title: 'New in Loopkeeper', text: 'Here’s what’s new since your last visit.' });
  if (!steps.length) return;
  let i = 0;
  const ov = document.createElement('div');
  ov.className = 'tour'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
  ov.innerHTML = `<div class="tour-spot"></div><div class="tour-card" translate="no"></div>`;
  document.body.appendChild(ov);
  const spot = ov.querySelector('.tour-spot'), card = ov.querySelector('.tour-card');
  active = { ov };
  const norm = h => (h || '#/home').replace(/^#\/?$/, '#/home');
  const hashAtStart = norm(location.hash);

  const finish = () => {
    prefs.set('tour-' + name, latest(name));
    removeEventListener('resize', place); removeEventListener('hashchange', onHash);
    ov.classList.add('out'); setTimeout(() => ov.remove(), 250); active = null;
  };
  const onHash = () => { if (norm(location.hash) !== hashAtStart) finish(); };
  addEventListener('hashchange', onHash);

  function place() {
    const s = steps[i], el = s.sel && find(s.sel, root, s.global);
    const W = innerWidth, H = innerHeight;
    if (!el) {
      spot.style.cssText = `left:${W / 2}px;top:${H * .42}px;width:0;height:0;`;
      ov.classList.add('center');
      card.style.top = ''; card.style.bottom = '';
      return;
    }
    ov.classList.remove('center');
    const r = el.getBoundingClientRect(), pad = 8;
    const L = Math.max(2, r.left - pad), T = Math.max(2, r.top - pad), R = Math.min(W - 2, r.right + pad), Bm = Math.min(H - 2, r.bottom + pad);
    spot.style.cssText = `left:${L}px;top:${T}px;width:${R - L}px;height:${Bm - T}px;border-radius:${Math.min(22, (Bm - T) / 2)}px;`;
    const ch = card.offsetHeight || 200;
    const below = r.bottom + pad + 14, above = r.top - pad - 14 - ch;
    if (below + ch < H - 12 || above < 12) { card.style.top = Math.min(below, H - ch - 12) + 'px'; card.style.bottom = ''; }
    else { card.style.top = Math.max(12, above) + 'px'; card.style.bottom = ''; }
  }

  function show() {
    const s = steps[i], last = i === steps.length - 1;
    card.innerHTML = `
      <div class="tour-head">${mascot()}<b>${td(s.title)}</b></div>
      <p>${[].concat(s.text).map(td).join(/^(ja|zh)/.test(locale()) ? '' : ' ')}</p>
      <div class="tour-dots">${steps.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="tour-btns">
        ${last ? '<span></span>' : `<button class="link" data-t="skip">${td('Skip')}</button>`}
        <span class="grow"></span>
        ${i ? `<button class="btn btn-ghost small" data-t="back">${td('Back')}</button>` : ''}
        <button class="btn btn-accent small" data-t="next">${td(last ? 'Done' : 'Next')}</button>
      </div>`;
    const el = s.sel && find(s.sel, root, s.global);
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 70 || r.bottom > innerHeight - 220) { el.scrollIntoView({ block: 'center', behavior: 'instant' }); }
    }
    requestAnimationFrame(place);
  }

  // Ekranın herhangi bir yerine dokunmak "İleri" gibi çalışır; düğmeler kendi işini yapar.
  let lastTap = 0;
  ov.addEventListener('click', e => {
    const now = Date.now(); if (now - lastTap < 280) return; lastTap = now;
    const b = e.target.closest('[data-t]');
    if (b && b.dataset.t === 'skip') return finish();
    if (b && b.dataset.t === 'back') { i = Math.max(0, i - 1); return show(); }
    if (i === steps.length - 1) return finish();
    i++; show();
  });
  ov.addEventListener('keydown', e => { if (e.key === 'Escape') finish(); });
  addEventListener('resize', place);
  show();
}
