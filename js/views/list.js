// EKRAN: Projeler listesi — arama, durum filtresi, sıralama ve proje kartları.
import { allProjects, photoUrl, prefs } from '../db.js';
import { icon } from '../icons.js';
import { esc, $, $$, STATUS, CRAFT, pill, timeAgo, fmtDuration, coverArt, actionMenu } from '../ui.js';
import { totalTime, progress } from '../model.js';

const FILTERS = [['all', 'All'], ['active', 'In progress'], ['planned', 'Planned'], ['paused', 'Paused'], ['done', 'Finished']];
const SORTS = {
  recent: { label: 'Recently worked on', fn: (a, b) => (b.lastWorkedAt || b.createdAt) - (a.lastWorkedAt || a.createdAt) },
  name:   { label: 'Name (A–Z)',         fn: (a, b) => a.name.localeCompare(b.name) },
  newest: { label: 'Newest first',       fn: (a, b) => b.createdAt - a.createdAt },
  due:    { label: 'Due date',           fn: (a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999') }
};

export async function renderList(root) {
  const state = { q: '', filter: prefs.get('filter', 'all'), sort: prefs.get('sort', 'recent') };
  const projects = await allProjects();

  root.innerHTML = `
  <div class="page">
    <header class="page-head">
      <h1>Projects</h1>
      <button class="icon-btn" id="sortBtn" aria-label="Sort projects">${icon('sort')}</button>
    </header>
    ${projects.length ? `
    <div class="stack">
      <label class="search"><span class="sr">Search projects</span>${icon('search')}
        <input class="input" id="q" type="search" placeholder="Search name, yarn, tag…" autocomplete="off"></label>
      <div class="chips" id="filters" role="tablist" aria-label="Filter by status"></div>
    </div>
    <section class="summary" id="summary"></section>
    <div class="cards" id="cards"></div>` : emptyState()}
  </div>
  <a class="btn btn-primary fab" href="#/new">${icon('plus')}New project</a>`;

  if (!projects.length) return;

  const draw = async () => {
    const q = state.q.trim().toLowerCase();
    const counts = Object.fromEntries(FILTERS.map(([k]) => [k, k === 'all' ? projects.length : projects.filter(p => p.status === k).length]));
    $('#filters', root).innerHTML = FILTERS.map(([k, l]) =>
      `<button class="chip ${state.filter === k ? 'on' : ''}" role="tab" aria-selected="${state.filter === k}" data-f="${k}">${l} <b>${counts[k]}</b></button>`).join('');

    const list = projects
      .filter(p => state.filter === 'all' || p.status === state.filter)
      .filter(p => !q || [p.name, p.yarn, p.tool, p.pattern, ...(p.tags || [])].join(' ').toLowerCase().includes(q))
      .sort(SORTS[state.sort].fn);

    // Özet şerit: aktif proje sayısı, toplam süre
    const active = projects.filter(p => p.status === 'active').length;
    const hours = projects.reduce((s, p) => s + totalTime(p), 0);
    const done = projects.filter(p => p.status === 'done').length;
    $('#summary', root).innerHTML = [[active, 'in progress'], [done, 'finished'], [hours < 3600000 ? fmtDuration(hours) : (hours / 3600000).toFixed(hours < 36000000 ? 1 : 0).replace('.0', '') + ' h', 'crafted']]
      .map(([n, l]) => `<div><b>${esc(n)}</b><span>${l}</span></div>`).join('');

    $('#cards', root).innerHTML = list.length ? list.map(card).join('') :
      `<p class="muted none">No projects match${q ? ` “${esc(state.q)}”` : ''}.</p>`;

    // Kapak fotoğraflarını yükle
    for (const el of $$('[data-cover]', root)) {
      const url = await photoUrl(el.dataset.cover, 'thumb');
      if (url) el.innerHTML = `<img src="${url}" alt="">`;
    }
  };

  $('#q', root).oninput = e => { state.q = e.target.value; draw(); };
  $('#filters', root).onclick = e => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    state.filter = b.dataset.f; prefs.set('filter', state.filter); draw();
  };
  $('#sortBtn', root).onclick = () => actionMenu('Sort by', Object.entries(SORTS).map(([k, s]) => ({
    label: s.label + (state.sort === k ? '  ✓' : ''), icon: k === 'recent' ? 'clock' : k === 'name' ? 'sort' : k === 'due' ? 'calendar' : 'star',
    run: () => { state.sort = k; prefs.set('sort', k); draw(); }
  })));
  draw();
}

function card(p) {
  const pct = progress(p);
  return `
  <a class="pcard" href="#/project/${esc(p.id)}">
    <div class="pcard-cover" ${p.coverId ? `data-cover="${esc(p.coverId)}"` : ''}>${coverArt(p.name, p.craft)}</div>
    <div class="pcard-body">
      <div class="row">${pill(p.status)}<span class="craft">${icon(CRAFT[p.craft]?.icon || 'yarn')}${CRAFT[p.craft]?.label || ''}</span></div>
      <h3>${esc(p.name)}</h3>
      <p class="tiny">${esc([p.tool, p.yarn].filter(Boolean).join(' · ') || 'No tools added yet')}</p>
      ${pct !== null ? `<div class="meter ${p.status === 'done' ? 'done' : ''}" aria-label="${pct}% of row goal"><i style="width:${pct}%"></i></div>
        <p class="tiny"><b class="ink">Row ${p.counter.rows}</b> of ${p.counter.goal} · ${pct}%</p>`
        : `<p class="tiny"><b class="ink">Row ${p.counter.rows}</b></p>`}
      <p class="tiny">${icon('clock', 'class="ic"')}${timeAgo(p.lastWorkedAt)} · ${fmtDuration(totalTime(p))}${p.timerStart ? ' · <b class="live">Timer on</b>' : ''}</p>
    </div>
  </a>`;
}

function emptyState() {
  return `<div class="empty">
    <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="var(--coral-soft)"/>
      <circle cx="56" cy="62" r="30" fill="var(--coral)"/>
      <path d="M30 52c14 0 30 8 38 30M40 36c14 6 26 20 30 40M68 34c6 8 10 20 8 36" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M84 80c10 6 12 16 6 24" stroke="var(--coral)" stroke-width="4" fill="none" stroke-linecap="round"/></svg>
    <h2>Start your first project</h2>
    <p>Track rows, time, photos and notes for everything on your hook or needles.</p>
    <a class="btn btn-primary" href="#/new">${icon('plus')}New project</a>
  </div>`;
}
