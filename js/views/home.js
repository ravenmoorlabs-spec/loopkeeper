import { yearStats, wrappedYear } from './wrapped.js';
import { pcClass } from '../fx.js';
import { maybeTour } from '../tour.js';
import { mascot } from '../mascot.js';
import { themeButton, bindThemeButton } from '../themeMenu.js';
// EKRAN: Ana sayfa paneli — kaldığın proje, haftalık özet, aktivite grafiği,
import { locale, td } from '../i18n.js';
// devam eden projeler, yaklaşan teslim tarihleri ve son bitenler.
import { allProjects, putProject, photoUrl, prefs } from '../db.js';
import { icon } from '../icons.js';
import { esc, $, $$, coverArt, fmtDuration, fmtHours, fmtDate, timeAgo, toast, buzz } from '../ui.js';
import { progress, touch } from '../model.js';
import { normalize, step, hitsAt, nextAfter, snapshot } from '../counters.js';
import { weekSummary, streak, delta, logActivity, totalsByDay, dayKey } from '../stats.js';
import { isPro, noTrial } from '../pro.js';
import { advanceRows } from '../rows.js';
import { goalCard, bindGoal } from '../goal.js';

const DAY = 86400000;

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
// Teslim tarihine kalan gün (yerel tarih)
function daysUntil(s) {
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(); t.setHours(0, 0, 0, 0);
  return Math.round((new Date(y, m - 1, d) - t) / DAY);
}

// Bu haftanın çizelgesi (Pazartesi–Pazar): örülen günler dolu, bugün vurgulu
function weekStrip(projects) {
  if (!projects.some(p => !p.sample)) return '';
  const now = new Date(), dow = (now.getDay() + 6) % 7;
  const days = [...Array(7)].map((_, i) => { const d = new Date(now); d.setDate(now.getDate() - dow + i); return d; });
  const tot = totalsByDay(projects, days.map(d => dayKey(d)));
  const done = tot.map(t => t.r > 0 || t.m > 0), todayDone = done[dow], n = done.filter(Boolean).length;
  const msg = todayDone ? (n > 1 ? 'You stitched today. Keep the week going!' : 'Great start to your week!')
    : (n ? 'Count a row today to keep your week going' : 'Count a row today to start your week');
  const wd = d => /^(ar|he|fa)/.test(locale()) ? d.toLocaleDateString(locale(), { weekday: 'narrow' }) : d.toLocaleDateString(locale(), { weekday: 'short' }).replace(/\.$/, '').slice(0, 3);
  return `<section class="card week-strip"><p class="ws-msg">${msg}</p><div class="ws-days">${days.map((d, i) =>
    `<div class="ws-day${done[i] ? ' done' : ''}${i === dow ? ' today' : ''}${i > dow ? ' future' : ''}"><i>${done[i] ? icon('check') : ''}</i><span>${wd(d)}</span></div>`).join('')}</div></section>`;
}

export async function renderHome(root) {
  const projects = (await allProjects()).map(normalize);
  const byRecent = [...projects].sort((a, b) => (b.lastWorkedAt || 0) - (a.lastWorkedAt || 0));
  const current = byRecent.find(p => p.status === 'active') || byRecent.find(p => p.status !== 'done');
  const active = byRecent.filter(p => p.status === 'active' && p !== current);
  const due = projects.filter(p => p.dueDate && p.status !== 'done' && daysUntil(p.dueDate) <= 45).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const finished = projects.filter(p => p.status === 'done').sort((a, b) => (b.finishDate || '').localeCompare(a.finishDate || '')).slice(0, 6);
  const wk = weekSummary(projects);
  const st = streak(projects);
  const dateLine = new Date().toLocaleDateString(locale(), { weekday: 'long', month: 'long', day: 'numeric' });

  root.innerHTML = `
  <div class="page home">
    <header class="home-head">
      <div class="grow"><p class="eyebrow">${dateLine}</p><h1>${greeting()}${mascot()}</h1></div>
      <div class="head-btns">${isPro() ? '' : `<a class="pro-chip" href="#/pro">${icon('star')}<span>Pro</span></a>`}${themeButton()}<a class="icon-btn framed" href="#/settings" aria-label="Settings">${icon('settings')}</a></div>
    </header>

    ${current ? continueCard(current) : `
      <div class="card start-card"><h2>Start something new</h2><p class="muted">Create a project to count rows, time your sessions and keep photos and notes together.</p>
      <div class="start-actions"><a class="btn btn-accent" href="#/new">${icon('plus')}New project</a>
      <button class="btn btn-ghost" id="trySample">Try a sample project</button></div>
      <a class="lib-link" href="#/library">${icon('book')}<span class="grow">Browse 100 patterns</span>${icon('chev')}</a></div>`}

    ${backupDue(projects) ? `<div class="card bk-card" id="bkCard">${icon('shield')}<div class="grow"><b>Back up your projects</b><p class="tiny">${prefs.get('last-backup', 0) ? 'Your last backup is more than 2 weeks old.' : 'Keep a copy in Google Drive in case you lose or change your phone.'}</p></div>
      <div class="bk-btns"><button class="btn btn-primary small" id="bkNow">Back up</button><button class="icon-btn" id="bkLater" aria-label="Remind me later">${icon('close')}</button></div></div>` : ''}

    ${wrapBanner(projects)}

    <section class="kpis">
      ${kpi('Rows this week', wk.rows.toLocaleString(locale()), delta(wk.rows, wk.prevRows))}
      ${kpi('Time this week', fmtShort(wk.ms), delta(wk.ms, wk.prevMs))}
      ${kpi('Day streak', st, st ? (st === 1 ? 'day' : 'days') : 'Start today', true)}
    </section>

    ${weekStrip(projects)}

    ${goalCard(projects)}

    <section class="card chart-card">
      <div class="card-head"><h3 class="grow">Last 7 days</h3>
        <div class="seg seg-sm" id="metric"><button class="on" data-m="r">Rows</button><button data-m="m">Time</button></div></div>
      <div class="bars" id="bars"></div>
      <p class="tiny" id="chartNote"></p>
    </section>

    ${active.length ? `
    <section class="sec">
      <div class="sec-head"><h2>In progress</h2><a href="#/projects" class="more">All projects ${icon('chev')}</a></div>
      <div class="rail">${active.map(railCard).join('')}</div>
    </section>` : ''}

    ${due.length ? `
    <section class="sec">
      <div class="sec-head"><h2>Coming up</h2></div>
      <div class="card list-card">${due.map(dueRow).join('')}</div>
    </section>` : ''}

    ${finished.length ? `
    <section class="sec">
      <div class="sec-head"><h2>Recently finished</h2></div>
      <div class="rail">${finished.map(railCard).join('')}</div>
    </section>` : ''}

    ${isPro() ? '' : `
    <a class="pro-card home-pro" href="#/pro">
      <span class="pro-card-ic">${icon('star')}</span>
      <span class="grow"><b>${noTrial() ? 'Upgrade to Loopkeeper Pro' : 'Try Loopkeeper Pro free for 7 days'}</b><br><span>Unlimited projects, pattern reader, yarn stash and more</span></span>${icon('chev', 'class="ic-more"')}
    </a>`}
  </div>`;

  // Kapak fotoğraflarını yükle
  for (const el of $$('[data-cover]', root)) {
    const url = await photoUrl(el.dataset.cover, el.dataset.size || 'thumb');
    if (url) el.insertAdjacentHTML('afterbegin', `<img src="${url}" alt="">`);
  }

  // Grafik
  let metric = 'r';
  const drawBars = () => {
    const vals = wk.days.map(d => metric === 'r' ? d.r : d.m);
    const max = Math.max(1, ...vals);
    $('#bars', root).innerHTML = wk.days.map((d, i) => {
      const [y, m, dd] = d.key.split('-').map(Number);
      const label = (d0 => /^(ar|he|fa)/.test(locale()) ? d0.toLocaleDateString(locale(), { weekday: 'narrow' }) : d0.toLocaleDateString(locale(), { weekday: 'short' }).replace(/\.$/, '').slice(0, 3))(new Date(y, m - 1, dd));
      const v = vals[i], h = Math.round(v / max * 100);
      const txt = metric === 'r' ? v : (v ? fmtShort(v) : '');
      return `<div class="bar ${i === 6 ? 'today' : ''}" title="${label}: ${metric === 'r' ? v + ' rows' : fmtDuration(v)}">
        <span class="bv">${v ? txt : ''}</span><i style="height:${Math.max(h, v ? 6 : 2)}%"></i><span class="bl">${i === 6 ? 'Today' : label}</span></div>`;
    }).join('');
    $('#chartNote', root).textContent = wk.activeDays ? `Active on ${wk.activeDays} of the last 7 days` : 'Count a row or start the timer to fill this chart';
  };
  bindGoal(root, () => renderHome(root));
  const tryBtn = $('#trySample', root);
  if (tryBtn) tryBtn.onclick = async () => {
    tryBtn.disabled = true; tryBtn.classList.add('busy');
    const { addTrySample } = await import('../model.js');
    location.hash = '#/project/' + await addTrySample();
  };
  $('#metric', root).onclick = e => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    metric = b.dataset.m; $$('#metric button', root).forEach(x => x.classList.toggle('on', x === b)); drawBars();
  };
  drawBars();

  // "Kaldığın yerden devam" kartındaki hızlı + Row
  const quick = $('#quickRow', root);
  if (quick && current) quick.onclick = async () => {
    const p = current, c = p.counter;
    const { hits } = advanceRows(p, 1);
    await putProject(p);
    buzz(hits.length ? [60, 80, 60] : 12);
    if (hits.length) toast(`Row ${c.rows}: ${hits[0].r.text}`);
    renderHome(root);
  };
  bindThemeButton(root);
  $('#wrHide', root)?.addEventListener('click', () => { prefs.set('wrap-hide', wrappedYear()); $('#wrBan', root)?.remove(); });
  $('#bkNow', root)?.addEventListener('click', async () => {
    const { exportBackup } = await import('./settings.js');
    if (await exportBackup('share')) $('#bkCard', root)?.remove();
  });
  $('#bkLater', root)?.addEventListener('click', () => { prefs.set('backup-snooze', Date.now()); $('#bkCard', root)?.remove(); });
  maybeTour('home', root);
}

const fmtShort = fmtHours;

function kpi(label, value, sub, flame) {
  const good = sub.startsWith('+') || sub === 'New';
  const bad = sub.startsWith('−');
  return `<div class="kpi">
    <span class="kpi-l">${flame ? icon('flame', 'class="flame"') : ''}${label}</span>
    <b>${esc(value)}</b>
    <span class="kpi-d ${good ? 'up' : bad ? 'down' : ''}">${esc(sub === 'New' ? td('New vs last wk') : sub + (good || bad ? ' vs last wk' : ''))}</span>
  </div>`;
}

function continueCard(p) {
  const pct = progress(p);
  const nx = nextAfter(p, p.counter.rows);
  const hit = hitsAt(p, p.counter.rows)[0];
  return `
  <section class="cont ${pcClass(p)}">
    <a class="cont-media" href="#/project/${esc(p.id)}" ${p.coverId ? `data-cover="${esc(p.coverId)}" data-size="full"` : ''} aria-label="Open ${esc(p.name)}">
      ${p.coverId ? '' : coverArt(p.name, p.craft)}
      <div class="cont-shade"></div>
      <div class="cont-top"><span class="chip-glass">${icon('play')}Continue</span>${p.timerStart ? `<span class="chip-glass live">${icon('clock')}Timer on</span>` : ''}</div>
      <div class="cont-text"><h2>${esc(p.name)}</h2><p>${esc([p.tool && td(p.tool), timeAgo(p.lastWorkedAt)].filter(Boolean).join(' · '))}</p></div>
    </a>
    <div class="cont-body">
      <div class="cont-row">
        <div><span class="tiny">Row</span><b class="cont-num">${p.counter.rows}</b>${p.counter.goal ? `<span class="tiny"> / ${p.counter.goal}</span>` : ''}</div>
        <button class="btn btn-accent cont-plus" id="quickRow">${icon('plus')}Row</button>
      </div>
      ${pct !== null ? `<div class="meter"><i style="width:${pct}%"></i></div>` : ''}
      ${hit ? `<p class="cont-note hot">${icon('info', 'class="ic"')}Now: <b>${esc(hit.r.text)}</b></p>` :
        nx ? `<p class="cont-note">${icon('clock', 'class="ic"')}Next: <b>${esc(nx.r.text)}</b> at row ${nx.row}</p>` : ''}
    </div>
  </section>`;
}

function railCard(p) {
  const pct = progress(p);
  return `<a class="rcard ${pcClass(p)}" href="#/project/${esc(p.id)}">
    <div class="rcard-img" ${p.coverId ? `data-cover="${esc(p.coverId)}"` : ''}>${p.coverId ? '' : coverArt(p.name, p.craft)}</div>
    <b>${esc(p.name)}</b>
    <span class="tiny">${p.status === 'done' ? `Finished ${fmtDate(p.finishDate)}` : pct !== null ? `${pct}% · row ${p.counter.rows}` : `Row ${p.counter.rows}`}</span>
  </a>`;
}

function dueRow(p) {
  const n = daysUntil(p.dueDate);
  const when = n < 0 ? `${-n} day${n === -1 ? '' : 's'} overdue` : n === 0 ? 'Due today' : n === 1 ? 'Due tomorrow' : `Due in ${n} days`;
  const pct = progress(p);
  return `<a class="due-row" href="#/project/${esc(p.id)}">
    <span class="due-date ${n < 0 ? 'late' : n <= 7 ? 'soon' : ''}"><b>${p.dueDate.slice(8)}</b>${new Date(p.dueDate + 'T12:00').toLocaleDateString(locale(), { month: 'short' })}</span>
    <span class="grow"><b>${esc(p.name)}</b><br><span class="tiny">${when}${pct !== null ? ` · ${pct}% done` : ''}</span></span>
    ${icon('chev', 'class="ic-more"')}
  </a>`;
}

// Yedek hatırlatması (herkese, yalnızca uygulama içinde, bildirim yok):
// en az 1 gerçek proje; ilki ilk açılıştan 3 gün sonra, sonra son yedekten 14 gün sonra;
// son yedekten beri hiçbir şey değişmediyse çıkmaz; "sonra" denince 7 gün susar
export function backupDue(projects, now = Date.now()) {
  if (!projects.some(p => !p.sample)) return false;
  const last = prefs.get('last-backup', 0), snooze = prefs.get('backup-snooze', 0), changed = prefs.get('data-changed', 0);
  const first = prefs.get('first-seen', 0) || (prefs.set('first-seen', now), now);
  if (now - snooze < 7 * 864e5) return false;
  if (last && changed <= last) return false;
  return last ? now - last >= 14 * 864e5 : now - first >= 3 * 864e5;
}

// Yıl özeti afişi: aralık ve ocakta, o yıl için veri varsa (kapatılabilir)
function wrapBanner(projects) {
  const m = new Date().getMonth(); if (m !== 11 && m !== 0) return '';
  const Y = wrappedYear(); if (prefs.get('wrap-hide', 0) === Y) return '';
  if (yearStats(projects.filter(p => !p.sample), Y).empty) return '';
  return `<div class="card wr-ban" id="wrBan"><a href="#/wrapped/${Y}" class="grow"><span class="wr-ly">${Y}</span><span><b>Your ${Y} in yarn</b><br><span class="tiny">See your year and share it</span></span></a><button class="icon-btn" id="wrHide" aria-label="Hide">${icon('close')}</button></div>`;
}
