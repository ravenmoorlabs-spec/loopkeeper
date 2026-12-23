// Günlük hedef ve rozetler: tüm veriler cihazda hesaplanır, kazanılan rozet bir kez kutlanır.
import { confetti } from './fx.js';
import { allProjects, allYarns, prefs } from './db.js';
import { dayKey, longestStreak } from './stats.js';
import { td, fmtNum } from './i18n.js';
import { icon } from './icons.js';
import { buzz } from './ui.js';
import { maybeAskReview, markInstall } from './rate.js';

export const BADGES = [
  { id: 'row1', ic: 'plus', tone: 'coral', title: 'First row', text: 'Count your first row', k: 'rows', n: 1 },
  { id: 'row100', ic: 'plus', tone: 'coral', title: 'Warming up', text: 'Count {a} rows', k: 'rows', n: 100 },
  { id: 'row1000', ic: 'plus', tone: 'coral', title: 'Row runner', text: 'Count {a} rows', k: 'rows', n: 1000 },
  { id: 'row10000', ic: 'plus', tone: 'coral', title: 'Row legend', text: 'Count {a} rows', k: 'rows', n: 10000 },
  { id: 'cast', ic: 'needles', tone: 'sun', title: 'Cast on', text: 'Start your first project', k: 'started', n: 1 },
  { id: 'fin1', ic: 'check', tone: 'sage', title: 'First finish', text: 'Finish a project', k: 'finished', n: 1 },
  { id: 'fin5', ic: 'check', tone: 'sage', title: 'Maker', text: 'Finish {a} projects', k: 'finished', n: 5 },
  { id: 'fin20', ic: 'check', tone: 'sage', title: 'Master maker', text: 'Finish {a} projects', k: 'finished', n: 20 },
  { id: 'h10', ic: 'clock', tone: 'sky', title: 'Time well spent', text: 'Craft for {a} hours', k: 'hours', n: 10 },
  { id: 'h100', ic: 'clock', tone: 'sky', title: 'Dedicated', text: 'Craft for {a} hours', k: 'hours', n: 100 },
  { id: 's7', ic: 'flame', tone: 'coral', title: 'On a roll', text: 'Craft {a} days in a row', k: 'streak', n: 7 },
  { id: 's30', ic: 'flame', tone: 'coral', title: 'Unstoppable', text: 'Craft {a} days in a row', k: 'streak', n: 30 },
  { id: 'goal1', ic: 'star', tone: 'sun', title: 'Goal getter', text: 'Reach your daily goal', k: 'goals', n: 1 },
  { id: 'goal10', ic: 'star', tone: 'sun', title: 'Goal crusher', text: 'Reach your daily goal {a} times', k: 'goals', n: 10 },
  { id: 'photo', ic: 'camera', tone: 'plum', title: 'Show and tell', text: 'Add a photo to a project', k: 'photos', n: 1 },
  { id: 'pattern', ic: 'book', tone: 'plum', title: 'By the book', text: 'Add a pattern to a project', k: 'patterns', n: 1 },
  { id: 'stash', ic: 'stash', tone: 'sage', title: 'Yarn collector', text: 'Add {a} yarns to your stash', k: 'yarns', n: 10 },
];

export const goalRows = () => +prefs.get('goalRows', 0) || 0;
export const todayRows = projects => projects.filter(p => !p.sample).reduce((n, p) => n + (p.log?.[dayKey()]?.r || 0), 0);

export async function badgeStats() {
  const ps = (await allProjects()).filter(p => !p.sample);
  const yarns = (await allYarns().catch(() => [])).filter(y => !y.sample);
  let rows = 0, ms = 0;
  for (const p of ps) for (const v of Object.values(p.log || {})) { rows += v.r || 0; ms += v.m || 0; }
  return {
    rows, hours: Math.floor(ms / 3600000), started: ps.length, finished: ps.filter(p => p.status === 'done').length,
    streak: longestStreak(ps), goals: +prefs.get('goal-hits', 0) || 0,
    photos: ps.reduce((n, p) => n + (p.photoIds?.length || 0), 0),
    patterns: ps.reduce((n, p) => n + (p.patterns || []).filter(m => !m.sample).length + (p.written ? 1 : 0), 0),
    yarns: yarns.length, projects: ps,
  };
}
export const earned = (b, s) => (s[b.k] || 0) >= b.n;
export const badgeText = b => td(b.text.replace('{a}', fmtNum(b.n)));

/* ---------- Kutlama ---------- */
function celebrate(title, sub, ic) {
  document.querySelector('.cele')?.remove();
  const el = document.createElement('div'); el.className = 'cele'; el.setAttribute('role', 'status');
  const bits = Array.from({ length: 18 }, (_, i) => `<i style="--a:${i * 20}deg;--d:${(i % 3) * 60}ms;--c:${['#ff7a59', '#ffc857', '#7fc8a9', '#8ab6ff', '#c792ea'][i % 5]}"></i>`).join('');
  el.innerHTML = `<div class="cele-card"><div class="cele-medal">${icon(ic)}${bits}</div><b>${td(title)}</b><span>${sub}</span></div>`;
  document.body.appendChild(el);
  confetti(el.querySelector('.cele-medal'), { count: 32 });
  buzz?.([30, 60, 30]);
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 300); };
  el.onclick = close; setTimeout(close, 3600);
}

let busy = false, queued = false;
export async function checkBadges() {
  if (busy) { queued = true; return; }
  busy = true;
  let happy = false;
  try {
    const s = await badgeStats();
    // günlük hedef
    const goal = goalRows(), today = dayKey();
    if (goal && todayRows(s.projects) >= goal && prefs.get('goal-day', '') !== today) {
      prefs.set('goal-day', today); prefs.set('goal-hits', (+prefs.get('goal-hits', 0) || 0) + 1); s.goals++;
      celebrate('Daily goal reached!', td(`${fmtNum(goal)} rows today`), 'star');
      await new Promise(r => setTimeout(r, 3800));
      happy = true;
    }
    const have = new Set(prefs.get('badges', []));
    const first = !prefs.get('badges-init', false);
    const fresh = BADGES.filter(b => earned(b, s) && !have.has(b.id));
    if (fresh.length) {
      fresh.forEach(b => have.add(b.id)); prefs.set('badges', [...have]);
      // ilk kurulumda eski başarılar sessizce işaretlenir
      if (!first) { const b = fresh[fresh.length - 1]; celebrate('New badge!', `${td(b.title)} · ${badgeText(b)}`, b.ic); happy = true; }
    }
    prefs.set('badges-init', true);
    // mutlu bir anın ardından, kutlama kapanınca değerlendirme iste
    if (happy) setTimeout(maybeAskReview, 4200);
  } catch (e) { /* rozetler kritik değil */ }
  busy = false;
  if (queued) { queued = false; setTimeout(checkBadges, 500); }
}

export function startBadges() {
  markInstall();
  let t; addEventListener('lks-project-saved', () => { clearTimeout(t); t = setTimeout(checkBadges, 900); });
  setTimeout(checkBadges, 2500);
}

/* ---------- Rozetler sayfası ---------- */
export async function renderBadges(root) {
  const s = await badgeStats();
  const n = BADGES.filter(b => earned(b, s)).length;
  root.innerHTML = `
  <div class="page">
    <header class="page-head"><a class="icon-btn" href="#/stats" aria-label="Back">${icon('back')}</a><h1 class="h-sm grow">Badges</h1></header>
    <p class="sub">${fmtNum(n)} of ${fmtNum(BADGES.length)} earned</p>
    <div class="bd-grid">${BADGES.map(b => {
      const ok = earned(b, s), pct = Math.min(100, Math.round((s[b.k] || 0) / b.n * 100));
      return `<div class="bd ${ok ? 'on' : ''} t-${b.tone}"><span class="bd-medal">${icon(b.ic)}</span><b>${b.title}</b><span class="tiny">${badgeText(b)}</span>
        ${ok ? '' : `<span class="bd-bar"><i style="width:${pct}%"></i></span>`}</div>`;
    }).join('')}</div>
  </div>`;
}
