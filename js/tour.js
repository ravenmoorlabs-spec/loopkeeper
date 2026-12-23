// Rehberli tur: ekran kararır, bir düğme parlak çerçeveyle vurgulanır, maskot kedi yanında kısa bir açıklama yapar.
// Her tur bir kez gösterilir (prefs: tour-<ad>), "Geç" ile atlanabilir, Ayarlar'dan yeniden başlatılabilir.
import { prefs } from './db.js';
import { td, locale } from './i18n.js';
import { mascot } from './mascot.js';
import { icon } from './icons.js';

const TOURS = {
  home: [
    { title: 'Hi, I’m your knitting buddy!', text: 'Let me show you around Loopkeeper. It only takes a few seconds.' },
    { sel: ['.start-card .btn-accent', '#quickRow', '.cont'], title: 'Start a project', text: 'Create a project for each piece you’re working on. Your rows, time, photos and notes stay together.' },
    { sel: '#trySample', title: 'Just looking?', text: 'Open a ready-made sample project and try everything before you start your own.' },
    { sel: '.kpis', title: 'Your week at a glance', text: 'Rows, crafting time and your day streak update as you work.' },
    { sel: '#nav', title: 'Everything in one place', text: ['Projects, your yarn stash, handy calculators and your stats are down here.', 'You can also swipe left or right to switch sections.'] },
    { sel: '#nav', v: 2, onlyNew: true, title: 'Swipe between sections', text: 'You can also swipe left or right to switch sections.' },
    { sel: '#themeBtn', v: 2, title: 'Light or dark', text: 'Choose a light or dark look, or follow your phone’s setting.' },
    { sel: '#goalCard', v: 6, title: 'Set a daily goal', text: 'A few rows a day add up. Earn badges as you go.' },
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
    { sel: 'a.tcard[href="#/library"]', v: 5, title: 'Free patterns', text: 'Easy patterns to start today' },
    { sel: 'a.tcard[href="#/tools/chart"]', v: 4, title: 'Chart from photo', text: 'Turn any picture into a stitch chart' },
    { sel: 'a.tcard[href="#/tools/rounds"]', v: 4, title: 'Amigurumi maker', text: 'Round-by-round patterns for balls, circles and tubes' },
    { sel: 'a.tcard[href="#/tools/measure"]', v: 4, title: 'Size notebook', text: 'Measurements of your loved ones, plus size charts' },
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
    { sel: '.bd-link', v: 2, title: 'Badges', text: 'Milestones you’ve reached and what’s next' },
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
    // İlk kez: sayfaları tek tek açan büyük tur
    if (name === 'home' && !seenV('home')) return startGrandTour();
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

/* ---------- Büyük tur: her özelliği kendi sayfasını açarak gösterir ---------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(sel, global, ms = 2500) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { const el = find(sel, document.body, true); if (el) return el; await sleep(80); }
  return null;
}
const fill = (sel, v) => { const el = document.querySelector(sel); if (!el) return; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };

export async function startGrandTour() {
  if (active) return;
  const { newProject } = await import('./model.js');
  const { putProject, deleteProject } = await import('./db.js');
  const { newReminder } = await import('./counters.js');
  const { dayKey } = await import('./stats.js');
  // Turun gösterebilmesi için geçici bir örnek proje; tur bitince silinir
  const p = newProject({ name: 'Granny square blanket', craft: 'crochet', status: 'active', sample: true, startDate: dayKey(new Date()),
    dueDate: dayKey(new Date(Date.now() + 30 * 864e5)), counter: { rows: 10, stitches: 0, goal: 48, history: [] } });   // 10: gösterilen +1 ile hatırlatma kartı belirip kaybolmasın (ekran zıplamasın)
  p.reminders = [newReminder({ text: 'Change colour', every: 4, from: 4 })];
  p.log = {}; for (let d = 1; d <= 6; d++) p.log[dayKey(new Date(Date.now() - d * 864e5))] = { r: 2, m: 20 * 60000 };
  const old = prefs.get('tour-temp', null); if (old) { try { await deleteProject(old); } catch (e) {} }
  await putProject(p); prefs.set('tour-temp', p.id);
  const P = '#/project/' + p.id;
  // Kısa ama eksiksiz tur: az adım, her kartta o sayfadaki bütün özellikler listelenir
  const steps = [
    { go: '#/home', chapter: 'Home', sel: ['.start-card .btn-accent', '#quickRow', '.cont'], title: 'Hi, I’m your knitting buddy!', text: 'Here’s everything Loopkeeper can do, in under a minute.',
      list: [['projects', 'Projects', 'Rows, time, photos and notes for each piece'], ['stats', 'Your week at a glance', 'Rows, crafting time and your day streak'],
        ['flame', 'Set a daily goal', 'A few rows a day add up. Earn badges as you go.'], ['moon', 'Light or dark', 'Or follow your phone’s setting'], ['arrow', 'Swipe between sections', 'Left or right, anywhere in the app']] },
    { go: P, chapter: 'Counter', sel: '#plus', title: 'Count a row', text: 'Tap + Row after every row. Watch, I’ll do one for you.', demo: () => document.querySelector('#plus')?.click(),
      list: [['undo', 'Undo', 'Puts counters and reminders back exactly'], ['bell', 'Pattern reminders', '“Decrease every 6 rows” and repeat counters'],
        ['clock', 'Timer', 'See how long each project takes'], ['expand', 'Focus mode', 'The whole screen becomes one big button']] },
    { go: P, chapter: 'Counter', sel: ['#knockBtn', '#micBtn'], title: 'Count hands-free', text: 'Your hands stay on the yarn. Pick whatever suits you:',
      list: [['knock', 'Knock to count', 'Knock twice on the table'], ['mic', 'Count with your voice', 'Say “next” or “back”'],
        ['plus', 'Volume buttons', 'Up adds a row, down undoes it'], ['link', 'Bluetooth remote', 'A page turner or camera remote works too'],
        ['home', 'Widget and notifications', 'Count from your home or lock screen']] },
    { go: P, chapter: 'Counter', sel: '#forecast', title: 'When will it be done?', text: 'Loopkeeper uses your pace to estimate the finish date, and tells you how many rows a day you need to meet your due date.',
      list: [['check', 'Share and finish', 'Mark it finished and update your stash'], ['share', 'Project card', 'Share a pretty card of your work'],
        ['play', 'Progress video', 'Turn your photos into a short video or a collage to share']] },
    { go: P, chapter: 'Pattern', sel: ['#addWritten', '.pat-w'], ready: '.tabs [data-t="pattern"]', act: () => { const t = document.querySelector('.tabs [data-t="pattern"]'); if (t && !t.classList.contains('on')) t.click(); },
      title: 'Your patterns', text: 'Every kind of pattern, with your place always marked.',
      list: [['book', 'Free patterns', 'Easy patterns to start today'], ['list', 'Written patterns', 'Tick off each step as you go'], ['translate', 'Show in my language', 'English abbreviations in your language'],
        ['marker', 'PDF and photo patterns', 'A highlighter follows your rows'], ['link', 'Pattern links', 'Save pages and videos, or share from any app']] },
    { go: '#/tools/yarnleft', chapter: 'Tools', sel: '#ylR', ready: '#w1', title: 'Will my yarn last?', text: 'Here’s an example: weighed at row 20 and again at row 60. Loopkeeper works out the rest.',
      act: () => { [['#w1', 100], ['#r1', 20], ['#w2', 82], ['#r2', 60], ['#tot', 200], ['#spare', 0]].forEach(([k, v]) => fill(k, v)); },
      list: [['image', 'Chart from photo', 'Turn any picture into a stitch chart'], ['hook', 'Amigurumi maker', 'Round-by-round patterns for balls, circles and tubes'],
        ['grid', 'Pattern resizer', 'Rewrite a whole pattern for your own gauge'], ['needles', 'Project planner', 'What to make, how many stitches to start, how long it gets']] },
    { go: '#/tools/translate', chapter: 'Tools', sel: '#trOut', ready: '#trIn', title: 'Pattern translator', text: 'Paste an English pattern and read it in your language, line by line.',
      act: () => fill('#trIn', 'Row 1: K2tog, yo, ssk, k5, p2, rep to end.\nRow 2: Purl.'),
      list: [['note', 'Size notebook', 'Measurements of your loved ones, plus size charts'], ['book', 'Stitch guide', 'Step-by-step basics for knitting and crochet, with videos'],
        ['yarn', 'Yarn substitution', 'How many skeins of your yarn to buy'], ['palette', 'Colour palette from photo', 'Pull yarn colours out of any picture'],
        ['info', 'Abbreviations & symbols', 'Look up any pattern abbreviation or chart symbol']] },
    { go: '#/stats', chapter: 'Stats', sel: '#period', title: 'Your progress over time', text: 'See your rows and crafting time by week, month or year.',
      list: [['star', 'Badges', 'Milestones you’ve reached and what’s next'], ['calendar', 'Your year in yarn', 'See your year and share it'], ['stash', 'Stash', 'Every ball of yarn you own, with what’s left'], ['scan', 'Scan the label', 'Take a photo of the yarn label and we’ll fill in the details'],
        ['flame', 'Day streak', 'Keep it going, a few rows a day']] },
    { go: '#/settings', chapter: 'Settings', sel: '#replayTour', title: 'You’re all set!', text: 'You can watch this tour again any time from Settings. Happy knitting!',
      list: [['bell', 'Daily reminder', 'A gentle nudge to pick up your yarn'], ['globe', '33 languages', 'Change it any time in Settings'], ['upload', 'Keep a backup', 'Send a copy of your projects to Google Drive in one tap.'],
        ['shield', 'Private', 'Everything stays on your phone']] },
  ];
  run('home', document.body, { steps, done: async () => {
    Object.keys(TOURS).forEach(n => prefs.set('tour-' + n, latest(n)));
    try { await deleteProject(p.id); } catch (e) {}
    prefs.set('tour-temp', null);
    location.hash = '#/home';
  } });
}

function run(name, root, chain = null) {
  const seen = seenV(name);
  const native = document.documentElement.classList.contains('native');
  let steps;
  if (chain) steps = chain.steps.filter(s => !s.nativeOnly || native);
  else {
    steps = TOURS[name].filter(s => (seen ? (s.v || 1) > seen : !s.onlyNew) && (!s.nativeOnly || native) && (!s.sel || find(s.sel, root, s.global)));
    if (!steps.length) return;
    if (seen && name === 'home') steps.unshift({ title: 'New in Loopkeeper', text: 'Here’s what’s new since your last visit.' });
  }
  if (!steps.length) return;
  let i = 0, busy = false, token = 0, demoT = 0;
  const ov = document.createElement('div');
  ov.className = 'tour'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
  ov.innerHTML = `<div class="tour-spot"></div><div class="tour-card" translate="no"></div>`;
  document.body.appendChild(ov);
  const spot = ov.querySelector('.tour-spot'), card = ov.querySelector('.tour-card');
  active = { ov };
  const norm = h => (h || '#/home').replace(/^#\/?$/, '#/home');
  const hashAtStart = norm(location.hash);

  const finish = () => {
    clearTimeout(demoT); token++;
    if (!chain) prefs.set('tour-' + name, latest(name));
    removeEventListener('resize', place); removeEventListener('hashchange', onHash);
    ov.classList.add('out'); setTimeout(() => ov.remove(), 250); active = null;
    chain?.done?.();
  };
  // Kullanıcı başka sayfaya geçerse tur kapanır (büyük turda sayfaları tur kendisi açar)
  const onHash = () => { if (!chain && norm(location.hash) !== hashAtStart) finish(); };
  addEventListener('hashchange', onHash);

  function place() {
    const s = steps[i]; if (!s) return;
    const el = s.sel && find(s.sel, root, s.global || !!chain);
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
    if (below + ch < H - 12) card.style.top = below + 'px';
    else if (above >= 12) card.style.top = above + 'px';
    // ikisine de sığmıyorsa öğenin daha az kapanacağı tarafa koy
    else card.style.top = ((r.top + r.bottom) / 2 > H / 2 ? 12 : Math.max(12, H - ch - 12)) + 'px';
    card.style.bottom = '';
  }

  // Spot'u bulunduğu yerde küçültür (karartma kalır, parlama kaybolur) — sayfa değişirken sıçramasın
  const collapse = () => {
    const r = spot.getBoundingClientRect();
    spot.style.transition = 'none';
    spot.style.cssText += `;left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;width:0;height:0;`;
    void spot.offsetWidth; spot.style.transition = '';
  };
  // Kaydırma sırasında spot ve kart öğeyi kare kare izler
  const follow = ms => { const t0 = performance.now(); const f = () => { place(); if (performance.now() - t0 < ms) requestAnimationFrame(f); }; requestAnimationFrame(f); };

  async function show(dir = 1) {
    const my = ++token; clearTimeout(demoT);
    const s = steps[i], last = i === steps.length - 1;
    let jumped = false;
    if (chain) {
      const nav = s.go && norm(location.hash) !== norm(s.go);
      const present = !nav && (!s.sel || find(s.sel, root, true)) && !s.act;
      if (!present) {
        busy = true; jumped = true; ov.classList.add('busy'); collapse();
        if (nav) location.hash = s.go;
        if (s.act) { await waitFor(s.ready || 'main', true, 3000); if (my !== token) return; s.act(); }
        const el = s.sel ? await waitFor(s.sel, true, nav || s.act ? 3000 : 300) : true;
        if (my !== token) return;
        if (!el) {
          // bu cihazda olmayan bir öğe: atla
          const n = i + dir; if (n < 0 || n >= steps.length) return finish();
          i = n; return show(dir);
        }
        // Sayfa yerine oturana kadar bekle (öğe iki karede aynı yerdeyse), kart sonradan zıplamasın
        if (el && el !== true) {
          let prev = '', same = 0; const t0 = performance.now();
          while (same < 2 && performance.now() - t0 < 600) {
            await new Promise(r => requestAnimationFrame(r));
            const r = el.getBoundingClientRect(), k = `${Math.round(r.top)},${Math.round(r.height)},${scrollY}`;
            same = k === prev ? same + 1 : 0; prev = k;
          }
        } else await sleep(120);
        if (my !== token) return;
      }
      busy = false; ov.classList.remove('busy');
    }
    const prog = chain ? `<div class="tour-ch">${td(s.chapter || '')}<span>${i + 1} / ${steps.length}</span></div><div class="tour-bar"><i style="width:${(i + 1) / steps.length * 100}%"></i></div>` : '';
    card.innerHTML = `
      ${prog}
      <div class="tour-head">${mascot()}<b>${td(s.title)}</b></div>
      <p>${[].concat(s.text).map(td).join(/^(ja|zh)/.test(locale()) ? '' : ' ')}</p>
      ${s.list ? `<ul class="tour-list">${s.list.map(([ic, t, x]) => `<li>${icon(ic)}<span><b>${td(t)}</b><small class="tl-d">${td(x)}</small></span></li>`).join('')}</ul>` : ''}
      ${chain ? '' : `<div class="tour-dots">${steps.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>`}
      <div class="tour-btns">
        ${last ? '<span></span>' : `<button class="link" data-t="skip">${td('Skip')}</button>`}
        <span class="grow"></span>
        ${i ? `<button class="btn btn-ghost small" data-t="back">${td('Back')}</button>` : ''}
        <button class="btn btn-accent small" data-t="next">${td(last ? 'Done' : 'Next')}</button>
      </div>`;
    const el = s.sel && find(s.sel, root, s.global || !!chain);
    // Öğeyi kart görünmeden ÖNCE tek seferde doğru yere kaydır, sonra kartı bir kez yerleştir
    // (eskiden yumuşak kaydırma + iki ayrı düzeltme kartı ekranda zıplatıyordu)
    if (el) {
      let r = el.getBoundingClientRect();
      if (r.top < 70 || r.bottom > innerHeight - 220) { el.scrollIntoView({ block: 'center', behavior: 'instant' }); r = el.getBoundingClientRect(); }
      const ch = card.offsetHeight;
      // Kart öğenin ne altına ne üstüne sığıyorsa öğeyi ekranın üstüne al
      if (r.bottom + ch + 40 > innerHeight && r.top - ch - 40 < 0 && r.top > 100) scrollBy({ top: r.top - 90, behavior: 'instant' });
    }
    // Yeni sayfaya geçildiyse kart eski yerinden kayarak gelmesin: doğrudan yerinde belirsin
    if (jumped) { card.style.transition = 'opacity .2s ease'; place(); void card.offsetHeight; requestAnimationFrame(() => { card.style.transition = ''; }); }
    else place();
    // Gösterek anlat: kısa bir bekleyişten sonra düğmeye kendisi basar
    if (s.demo) demoT = setTimeout(() => { if (my === token) { s.demo(); follow(400); } }, 900);
  }

  // Ekranın herhangi bir yerine dokunmak "İleri" gibi çalışır; düğmeler kendi işini yapar.
  let lastTap = 0;
  ov.addEventListener('click', e => {
    const now = Date.now(); if (now - lastTap < 280) return; lastTap = now;
    const b = e.target.closest('[data-t]');
    if (b && b.dataset.t === 'skip') return finish();
    if (busy) return;
    if (b && b.dataset.t === 'back') { i = Math.max(0, i - 1); return show(-1); }
    if (i === steps.length - 1) return finish();
    i++; show(1);
  });
  ov.addEventListener('keydown', e => { if (e.key === 'Escape') finish(); });
  addEventListener('resize', place);
  show();
}
