// EKRAN: Projeler listesi — arama, durum filtresi, sıralama ve proje kartları.
import { td } from '../i18n.js';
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
  const state = { q: '', filter: prefs.get('filter', 'all'), sort: prefs.get('sort', 'recent'), view: prefs.get('view', 'grid') };
  const projects = await allProjects();
  const active = projects.filter(p => p.status === 'active').length;

  root.innerHTML = `
  <div class="page">
    <header class="page-head">
      <div class="grow"><h1>Projects</h1>${projects.length ? `<p class="sub">${projects.length} project${projects.length === 1 ? '' : 's'}${active ? ` · ${active} in progress` : ''}</p>` : ''}</div>
      ${projects.length ? `<button class="icon-btn" id="viewBtn" aria-label="Switch layout"></button>
      <button class="icon-btn" id="sortBtn" aria-label="Sort projects">${icon('sort')}</button>` : ''}
    </header>
    ${projects.length ? `
    <div class="stack">
      <label class="search"><span class="sr">Search projects</span>${icon('search')}
        <input class="input" id="q" type="search" placeholder="Search name, yarn, tag…" autocomplete="off"></label>
      <div class="chips" id="filters" role="tablist" aria-label="Filter by status"></div>
    </div>
    <div class="cards" id="cards"></div>` : emptyState()}
  </div>
  <a class="btn btn-primary fab" href="#/new">${icon('plus')}New project</a>`;

  if (!projects.length) return;

  const draw = async () => {
    const q = state.q.trim().toLowerCase();
    const counts = Object.fromEntries(FILTERS.map(([k]) => [k, k === 'all' ? projects.length : projects.filter(p => p.status === k).length]));
    $('#filters', root).innerHTML = FILTERS.filter(([k]) => k === 'all' || counts[k]).map(([k, l]) =>
      `<button class="chip ${state.filter === k ? 'on' : ''}" role="tab" aria-selected="${state.filter === k}" data-f="${k}">${l} <b>${counts[k]}</b></button>`).join('');
    $('#viewBtn', root).innerHTML = icon(state.view === 'grid' ? 'list' : 'grid');

    const list = projects
      .filter(p => state.filter === 'all' || p.status === state.filter)
      .filter(p => !q || [p.name, p.yarn, p.tool, p.pattern, ...(p.tags || [])].map(s => s ? s + ' ' + td(String(s)) : '').join(' ').toLowerCase().includes(q))
      .sort(SORTS[state.sort].fn);

    const cards = $('#cards', root);
    cards.className = 'cards ' + state.view;
    cards.innerHTML = list.length ? list.map(state.view === 'grid' ? gridCard : rowCard).join('') :
      `<p class="muted none">No projects match${q ? ` “${esc(state.q)}”` : ''}.</p>`;

    for (const el of $$('[data-cover]', root)) {
      const url = await photoUrl(el.dataset.cover, 'thumb');
      if (url) el.insertAdjacentHTML('beforeend', `<img src="${url}" alt="">`);
    }
  };

  $('#q', root).oninput = e => { state.q = e.target.value; draw(); };
  $('#filters', root).onclick = e => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    state.filter = b.dataset.f; prefs.set('filter', state.filter); draw();
  };
  $('#viewBtn', root).onclick = () => { state.view = state.view === 'grid' ? 'list' : 'grid'; prefs.set('view', state.view); draw(); };
  $('#sortBtn', root).onclick = () => actionMenu('Sort by', Object.entries(SORTS).map(([k, s]) => ({
    label: s.label + (state.sort === k ? '  ✓' : ''), icon: k === 'recent' ? 'clock' : k === 'name' ? 'sort' : k === 'due' ? 'calendar' : 'star',
    run: () => { state.sort = k; prefs.set('sort', k); draw(); }
  })));
  draw();
}

// Büyük görselli kart (ızgara görünümü)
function gridCard(p) {
  const pct = progress(p);
  return `
  <a class="pcard g" href="#/project/${esc(p.id)}">
    <div class="pcard-cover" ${p.coverId ? `data-cover="${esc(p.coverId)}"` : ''}>${coverArt(p.name, p.craft)}
      <span class="glass-pill ${p.status}">${STATUS[p.status]?.label || ''}</span>
      ${p.timerStart ? '<span class="live-dot" aria-label="Timer running"></span>' : ''}
    </div>
    <div class="pcard-body">
      <h3>${esc(p.name)}</h3>
      <p class="tiny">${CRAFT[p.craft]?.label || ''} · ${p.status === 'done' ? 'Finished' : timeAgo(p.lastWorkedAt)}</p>
      <div class="pfoot">${pct !== null ? `<div class="meter ${p.status === 'done' ? 'done' : ''}"><i style="width:${pct}%"></i></div><p class="pmeta"><b>Row ${p.counter.rows}</b><span>${pct}%</span></p>`
        : `<p class="pmeta"><b>Row ${p.counter.rows}</b><span>${fmtDuration(totalTime(p))}</span></p>`}</div>
    </div>
  </a>`;
}

// Kompakt satır (liste görünümü)
function rowCard(p) {
  const pct = progress(p);
  return `
  <a class="pcard l" href="#/project/${esc(p.id)}">
    <div class="pcard-cover" ${p.coverId ? `data-cover="${esc(p.coverId)}"` : ''}>${coverArt(p.name, p.craft)}</div>
    <div class="pcard-body">
      <h3>${esc(p.name)}</h3>
      <p class="tiny"><span class="sdot ${p.status}"></span>${STATUS[p.status]?.label || ''} · Row ${p.counter.rows}${p.counter.goal ? ` of ${p.counter.goal}` : ''}</p>
    </div>
    ${pct !== null ? `<span class="ring" style="--p:${pct}"><span>${pct}%</span></span>` : icon('chev', 'class="ic-more"')}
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
