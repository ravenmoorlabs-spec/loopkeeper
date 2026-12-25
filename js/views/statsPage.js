import { maybeTour } from '../tour.js';
import { yearStats, wrappedYear } from './wrapped.js';
import { mascot } from '../mascot.js';
// EKRAN: İstatistikler — dönem seçimi, özet sayılar, grafik, seri, ısı haritası, proje dağılımı.
import { locale } from '../i18n.js';
import { allProjects, prefs } from '../db.js';
import { icon } from '../icons.js';
import { esc, $, $$, fmtDuration, fmtHours } from '../ui.js';
import { isPro } from '../pro.js';
import { lastDays, totalsByDay, lastMonths, totalsByMonth, streak, longestStreak, byProject, heatmap } from '../stats.js';

const PERIODS = [['week', '7 days'], ['month', '30 days'], ['year', '12 months'], ['all', 'All time']];

const hoursText = fmtHours;

export async function renderStats(root) {
  const projects = await allProjects();
  const wy = yearStats(projects.filter(p => !p.sample), wrappedYear());
  let period = prefs.get('statsPeriod', 'week');
  if (!isPro() && period !== 'week') period = 'week';
  let metric = 'r';

  root.innerHTML = `
  <div class="page stats">
    <header class="page-head"><div class="grow"><h1>Stats${mascot()}</h1><p class="sub">Your crafting, in numbers</p></div></header>
    ${wy && !wy.empty ? `<a class="card wr-link" href="#/wrapped/${wy.Y}"><span class="wr-ly">${wy.Y}</span><span class="grow"><b>Your ${wy.Y} in yarn</b><br><span class="tiny">Your year in rows, hours and projects, ready to share</span></span>${icon('chev')}</a>` : ''}
    <a class="card bd-link" href="#/badges">${icon('star')}<span class="grow"><b>Badges</b><br><span class="tiny">Milestones you’ve reached and what’s next</span></span>${icon('chev')}</a>
    <div class="seg" id="period">${PERIODS.map(([k, l]) => `<button data-p="${k}" class="${k === period ? 'on' : ''}">${k !== 'week' && !isPro() ? `<span>${l}</span>` + icon('star', 'class="seg-lock"') : l}</button>`).join('')}</div>
    <section class="kpis four" id="kpis"></section>
    <section class="card chart-card">
      <div class="card-head"><h3 class="grow" id="chartTitle"></h3>
        <div class="seg seg-sm" id="metric"><button class="on" data-m="r">Rows</button><button data-m="m">Time</button></div></div>
      <div class="bars" id="bars"></div>
    </section>

    <section class="card streak-card">
      <div class="streak">
        <span class="flame-big">${icon('flame')}</span>
        <div><b id="stNow"></b><span class="tiny">current streak</span></div>
        <div><b id="stBest"></b><span class="tiny">longest streak</span></div>
      </div>
      <div class="heat" id="heat" aria-label="Activity over the last 12 weeks"></div>
      <div class="heat-legend tiny"><span>Less</span><i class="h0"></i><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i><span>More</span></div>
    </section>

    <section class="sec"><div class="sec-head"><h2>Time by project</h2></div><div class="card" id="byProj"></div></section>
    <section class="sec"><div class="sec-head"><h2>Lifetime</h2></div><div class="life" id="life"></div></section>
  </div>`;

  const draw = () => {
    // Dönemin günleri / ayları
    let series, keys;
    if (period === 'week' || period === 'month') {
      keys = lastDays(period === 'week' ? 7 : 30);
      series = totalsByDay(projects, keys);
    } else {
      let n = 12;
      if (period === 'all') {
        const first = projects.flatMap(p => Object.keys(p.log || {})).sort()[0];
        if (first) { const [y, m] = first.split('-').map(Number); const now = new Date(); n = Math.max(1, (now.getFullYear() - y) * 12 + now.getMonth() + 1 - m + 1); }
      }
      const months = lastMonths(Math.min(n, 36));
      series = totalsByMonth(projects, months);
      keys = projects.flatMap(p => Object.keys(p.log || {})).filter(k => months.includes(k.slice(0, 7)));
    }
    const rows = series.reduce((s, x) => s + x.r, 0), ms = series.reduce((s, x) => s + x.m, 0);
    const daysActive = new Set(projects.flatMap(p => Object.entries(p.log || {}).filter(([k, e]) => keys.includes(k) && (e.r || e.m)).map(([k]) => k))).size;
    const fromKey = keys[0] || '0000';
    const finished = projects.filter(p => p.status === 'done' && p.finishDate && (period === 'all' || p.finishDate >= (period === 'year' ? series[0].key + '-01' : fromKey))).length;
    $('#kpis', root).innerHTML = [[rows.toLocaleString(locale()), 'rows'], [hoursText(ms), 'crafting'], [daysActive, 'active days'], [finished, 'finished']]
      .map(([v, l]) => `<div class="kpi"><b>${v}</b><span class="kpi-l">${l}</span></div>`).join('');

    $('#chartTitle', root).textContent = ({ week: 'Last 7 days', month: 'Last 30 days', year: 'Last 12 months', all: 'By month' })[period];
    const vals = series.map(x => metric === 'r' ? x.r : x.m), max = Math.max(1, ...vals);
    const daily = period === 'week' || period === 'month';
    $('#bars', root).className = 'bars' + (series.length > 12 ? ' dense' : '');
    $('#bars', root).style.gridTemplateColumns = `repeat(${series.length}, minmax(0, 1fr))`;
    $('#bars', root).innerHTML = series.map((x, i) => {
      const [y, m, d] = x.key.split('-').map(Number);
      const date = daily ? new Date(y, m - 1, d) : new Date(y, m - 1, 1);
      const label = daily ? (series.length > 7 ? (i % 5 === 4 || i === series.length - 1 ? String(d) : '') : (/^(ar|he|fa)/.test(locale()) ? date.toLocaleDateString(locale(), { weekday: 'narrow' }) : date.toLocaleDateString(locale(), { weekday: 'short' }).replace(/\.$/, '').slice(0, 3)))
        : date.toLocaleDateString(locale(), { month: 'short' }).slice(0, series.length > 12 ? 1 : 3);
      const v = vals[i], h = Math.round(v / max * 100);
      const show = series.length <= 12 && v;
      return `<div class="bar ${i === series.length - 1 ? 'today' : ''}" title="${esc(x.key)}: ${metric === 'r' ? v + ' rows' : fmtDuration(v)}">
        <span class="bv">${show ? (metric === 'r' ? v : hoursText(v)) : ''}</span><i style="height:${Math.max(h, v ? 4 : 2)}%"></i><span class="bl">${label}</span></div>`;
    }).join('');

    // Proje dağılımı
    const bp = byProject(projects, keys).slice(0, 6), top = Math.max(1, ...bp.map(x => x.m || x.r));
    $('#byProj', root).innerHTML = bp.length ? bp.map(({ p, r, m }) => `
      <a class="hbar" href="#/project/${esc(p.id)}">
        <span class="hbar-top"><b>${esc(p.name)}</b><span class="tiny">${m ? fmtDuration(m) : ''}${m && r ? ' · ' : ''}${r ? r + ' rows' : ''}</span></span>
        <span class="hbar-track"><i style="width:${Math.max(4, Math.round((m || r) / top * 100))}%"></i></span>
      </a>`).join('') : '<p class="tiny">No activity in this period yet.</p>';
  };

  // Seri ve ısı haritası (dönemden bağımsız)
  const now = streak(projects), best = longestStreak(projects);
  $('#stNow', root).textContent = now + (now === 1 ? ' day' : ' days');
  $('#stBest', root).textContent = best + (best === 1 ? ' day' : ' days');
  const cols = heatmap(projects, 12), peak = Math.max(1, ...cols.flat().map(c => c.m));
  $('#heat', root).innerHTML = cols.map(col => `<div class="hcol">${col.map(c => {
    const lv = c.future ? 'f' : !c.m && !c.r ? 0 : Math.min(4, 1 + Math.floor(c.m / peak * 3.999));
    return `<i class="h${lv}" title="${esc(c.key)}"></i>`;
  }).join('')}</div>`).join('');

  // Ömür boyu
  const life = projects.reduce((a, p) => { for (const e of Object.values(p.log || {})) a.r += e.r; a.ms += p.timeSpent || 0; return a; }, { r: 0, ms: 0 });
  const done = projects.filter(p => p.status === 'done');
  const crochet = projects.reduce((s, p) => s + (p.craft === 'crochet' ? p.timeSpent || 0 : 0), 0);
  const share = life.ms ? Math.round(crochet / life.ms * 100) : 0;
  $('#life', root).innerHTML = `
    <div class="kpi"><b>${life.r.toLocaleString(locale())}</b><span class="kpi-l">rows counted</span></div>
    <div class="kpi"><b>${hoursText(life.ms)}</b><span class="kpi-l">total time</span></div>
    <div class="kpi"><b>${done.length}</b><span class="kpi-l">projects finished</span></div>
    <div class="kpi"><b>${done.length ? hoursText(done.reduce((s, p) => s + (p.timeSpent || 0), 0) / done.length) : '—'}</b><span class="kpi-l">per finished project</span></div>
    ${life.ms ? `<div class="card split">
      <div class="split-bar"><i style="width:${share}%"></i></div>
      <div class="split-leg"><span><i class="lg used"></i>Crochet ${share}%</span><span><i class="lg knit"></i>Knitting ${100 - share}%</span></div>
    </div>` : ''}`;

  $('#period', root).onclick = e => {
    const b = e.target.closest('[data-p]'); if (!b) return;
    if (b.dataset.p !== 'week' && !isPro()) { location.hash = '#/pro/feature'; return; }
    period = b.dataset.p; prefs.set('statsPeriod', period);
    $$('#period button', root).forEach(x => x.classList.toggle('on', x === b)); draw();
  };
  $('#metric', root).onclick = e => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    metric = b.dataset.m; $$('#metric button', root).forEach(x => x.classList.toggle('on', x === b)); draw();
  };
  draw();
  maybeTour('stats', root);
}
