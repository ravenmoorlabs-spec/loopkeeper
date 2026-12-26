import { maybeTour } from '../tour.js';
import { pcClass } from '../fx.js';
import { mascot } from '../mascot.js';
// EKRAN: Projeler listesi — arama, durum filtresi, sıralama ve proje kartları.
import { td, fmtPct } from '../i18n.js';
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
  const state = { q: '', tag: '', filter: prefs.get('filter', 'all'), sort: prefs.get('sort', 'recent'), view: prefs.get('view', 'grid') };
  const projects = await allProjects();
  const active = projects.filter(p => p.status === 'active').length;

  root.innerHTML = `
  <div class="page">
    <header class="page-head">
      <div class="grow"><h1>Projects${mascot()}</h1>${projects.length ? `<p class="sub">${projects.length} project${projects.length === 1 ? '' : 's'}${active ? ` · ${active} in progress` : ''}</p>` : ''}</div>
      <a class="icon-btn lbl" href="#/library">${icon('book')}<span class="ib-lbl">Patterns</span></a>
      ${projects.length ? `<button class="icon-btn lbl" id="viewBtn"><span class="vb-ic"></span><span class="ib-lbl">View</span></button>
      <button class="icon-btn lbl" id="sortBtn">${icon('sort')}<span class="ib-lbl">Sort</span></button>` : ''}
    </header>
    ${projects.length ? `
    <div class="stack">
      <label class="search"><span class="sr">Search projects</span>${icon('search')}
        <input class="input" id="q" type="search" placeholder="Search name, yarn, tag…" autocomplete="off"></label>
      <div class="chips" id="filters" role="tablist" aria-label="Filter by status"></div>
      <div class="chips tag-chips" id="tagF" aria-label="Filter by tag" hidden></div>
    </div>
    <div class="cards" id="cards"></div>` : emptyState()}
  </div>
  ${projects.length ? `<a class="btn btn-primary fab" href="#/new">${icon('plus')}New project</a>` : ''}`;

  if (!projects.length) return;

  const draw = async () => {
    const q = state.q.trim().toLowerCase();
    const counts = Object.fromEntries(FILTERS.map(([k]) => [k, k === 'all' ? projects.length : projects.filter(p => p.status === k).length]));
    $('#filters', root).innerHTML = FILTERS.filter(([k]) => k === 'all' || counts[k]).map(([k, l]) =>
      `<button class="chip ${state.filter === k ? 'on' : ''}" role="tab" aria-selected="${state.filter === k}" data-f="${k}">${l} <b>${counts[k]}</b></button>`).join('');
    // Etiket filtresi: projelerde etiket varsa görünür
    const tags = [...new Set(projects.flatMap(p => (p.tags || []).map(t => String(t).trim()).filter(Boolean)))].sort((a, b) => a.localeCompare(b));
    if (state.tag && !tags.includes(state.tag)) state.tag = '';
    const tf = $('#tagF', root); tf.hidden = !tags.length;
    tf.innerHTML = tags.map(t => `<button class="chip tag ${state.tag === t ? 'on' : ''}" data-tag="${esc(t)}" aria-pressed="${state.tag === t}">${icon('tag')}<span translate="no">${esc(t)}</span></button>`).join('');
    $('#viewBtn .vb-ic', root).innerHTML = icon(state.view === 'grid' ? 'list' : 'grid');

    const list = projects
      .filter(p => state.filter === 'all' || p.status === state.filter)
      .filter(p => !state.tag || (p.tags || []).some(t => String(t).trim() === state.tag))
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
  $('#tagF', root).onclick = e => { const b = e.target.closest('[data-tag]'); if (!b) return; state.tag = state.tag === b.dataset.tag ? '' : b.dataset.tag; draw(); };
  $('#viewBtn', root).onclick = () => { state.view = state.view === 'grid' ? 'list' : 'grid'; prefs.set('view', state.view); draw(); };
  $('#sortBtn', root).onclick = () => actionMenu('Sort by', Object.entries(SORTS).map(([k, s]) => ({
    label: s.label + (state.sort === k ? '  ✓' : ''), icon: k === 'recent' ? 'clock' : k === 'name' ? 'sort' : k === 'due' ? 'calendar' : 'star',
    run: () => { state.sort = k; prefs.set('sort', k); draw(); }
  })));
  draw();
  maybeTour('list', root);
}

// Büyük görselli kart (ızgara görünümü)
function gridCard(p) {
  const pct = progress(p);
  return `
  <a class="pcard g ${pcClass(p)}" href="#/project/${esc(p.id)}">
    <div class="pcard-cover" ${p.coverId ? `data-cover="${esc(p.coverId)}"` : ''}>${coverArt(p.name, p.craft)}
      <span class="glass-pill ${p.status}">${STATUS[p.status]?.label || ''}</span>
      ${p.timerStart ? '<span class="live-dot" aria-label="Timer running"></span>' : ''}
    </div>
    <div class="pcard-body">
      <h3>${esc(p.name)}</h3>
      <p class="tiny">${esc(td(CRAFT[p.craft]?.label || ''))} · ${p.status === 'done' ? td('Finished') : timeAgo(p.lastWorkedAt)}</p>
      <div class="pfoot">${pct !== null ? `<div class="meter ${p.status === 'done' ? 'done' : ''}"><i style="width:${pct}%"></i></div><p class="pmeta"><b>Row ${p.counter.rows}</b><span>${fmtPct(pct)}</span></p>`
        : `<p class="pmeta"><b>Row ${p.counter.rows}</b><span>${fmtDuration(totalTime(p))}</span></p>`}</div>
    </div>
  </a>`;
}

// Kompakt satır (liste görünümü)
function rowCard(p) {
  const pct = progress(p);
  return `
  <a class="pcard l ${pcClass(p)}" href="#/project/${esc(p.id)}">
    <div class="pcard-cover" ${p.coverId ? `data-cover="${esc(p.coverId)}"` : ''}>${coverArt(p.name, p.craft)}</div>
    <div class="pcard-body">
      <h3>${esc(p.name)}</h3>
      <p class="tiny"><span class="sdot ${p.status}"></span>${STATUS[p.status]?.label || ''} · Row ${p.counter.rows}${p.counter.goal ? ` of ${p.counter.goal}` : ''}</p>
    </div>
    ${pct !== null ? `<span class="ring" style="--p:${pct}"><span>${fmtPct(pct)}</span></span>` : icon('chev', 'class="ic-more"')}
  </a>`;
}

function emptyState() {
  return `<div class="empty">
    <div class="empty-photo"><img src="img/photos/empty-projects.jpg" alt=""></div>
    <h2>Start your first project</h2>
    <p>Track rows, time, photos and notes for everything on your hook or needles.</p>
    <a class="btn btn-primary" href="#/new">${icon('plus')}New project</a>
    <a class="btn btn-ghost" href="#/library">${icon('book')}Browse 100 patterns</a>
  </div>`;
}
