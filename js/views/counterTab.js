// SEKME: SAYAÇ — ana sıra sayacı, hatırlatmalar, ek sayaçlar, ilmek sayacı, çalışma süresi.
import { prefs } from '../db.js';
import { icon } from '../icons.js';
import { esc, $, $$, fmtDuration, fmtClock, toast, sheet, confirmSheet, actionMenu, buzz } from '../ui.js';
import { totalTime, progress, touch } from '../model.js';
import { logActivity } from '../stats.js';
import { canAddCounter, canAddReminder } from '../pro.js';
import { normalize, step, counterLabel, snapshot, restore, hitsAt, nextAfter, reminderRule, newCounter, newReminder } from '../counters.js';

// 1 → 1st, 2 → 2nd, 3 → 3rd, 4 → 4th …
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

export function stopTimer(p) {
  if (p.timerStart) { const ms = Date.now() - p.timerStart; p.timeSpent += ms; logActivity(p, { ms }); p.timerStart = null; }
}

export function paneCounter(pane, p, save) {
  normalize(p);
  const c = p.counter;

  pane.innerHTML = `
  <div class="stack">
    <div class="card counter">
      <div class="counter-top"><span class="label">Rows</span>
        <button class="btn btn-ghost small" id="setRows">${icon('edit')}Set</button></div>
      <output class="big" id="rows" aria-live="polite">${c.rows}</output>
      <div class="goal" id="goalLine"></div>
      <div id="alert" aria-live="assertive"></div>
      <button class="tap" id="plus" aria-label="Add one row">${icon('plus')}<span>Row</span></button>
      <div class="ctl">
        <button class="btn btn-soft" id="minus" aria-label="Remove one row">${icon('minus')}1</button>
        <button class="btn btn-soft" id="undo">${icon('undo')}Undo</button>
        <button class="btn btn-soft" id="reset">${icon('reset')}Reset</button>
      </div>
      <p class="next" id="next"></p>
    </div>

    <section class="block">
      <div class="block-head"><h3>Counters</h3><button class="btn btn-ghost small" id="addCounter">${icon('plus')}Add</button></div>
      <div class="stack" id="counters"></div>
    </section>

    <section class="block">
      <div class="block-head"><h3>Reminders</h3><button class="btn btn-ghost small" id="addReminder">${icon('plus')}Add</button></div>
      <div class="stack" id="reminders"></div>
    </section>

    <div class="card">
      <div class="card-head"><h3 class="grow">Stitches</h3><span class="tiny">Resets each new row</span></div>
      <div class="mini">
        <button class="round soft" id="stMinus" aria-label="Remove one stitch">${icon('minus')}</button>
        <output class="mid" id="st">${c.stitches}</output>
        <button class="round" id="stPlus" aria-label="Add one stitch">${icon('plus')}</button>
      </div>
    </div>

    <div class="card timer">
      <div class="card-head"><h3 class="grow">Work timer</h3><span class="tiny" id="total"></span></div>
      <div class="row">
        <output class="clock" id="clock">0:00</output>
        <button class="btn ${p.timerStart ? 'btn-primary' : 'btn-accent'}" id="timerBtn">${p.timerStart ? icon('pause') + 'Pause' : icon('play') + 'Start'}</button>
      </div>
    </div>

    <label class="card toggle">
      ${icon('screen')}<span class="grow"><b>Keep screen on</b><br><span class="tiny">While this project is open</span></span>
      <input type="checkbox" id="awake" ${prefs.get('keepAwake', true) ? 'checked' : ''}><i></i>
    </label>
  </div>`;

  /* ---------- Çizim ---------- */
  const drawMain = () => {
    $('#rows', pane).textContent = c.rows;
    $('#st', pane).textContent = c.stitches;
    $('#undo', pane).disabled = !c.history.length;
    const pct = progress(p);
    $('#goalLine', pane).innerHTML = pct === null ? `<button class="link" id="addGoal">Set a row goal</button>` :
      `<div class="meter ${pct >= 100 ? 'done' : ''}"><i style="width:${pct}%"></i></div><p class="tiny">${c.rows >= c.goal ? '<b class="ink">Goal reached!</b>' : `${c.goal - c.rows} rows to go`} · ${pct}% of ${c.goal}</p>`;
    const g = $('#addGoal', pane); if (g) g.onclick = askGoal;

    // Bu sıradaki hatırlatmalar (büyük uyarı) ve sıradaki hatırlatma
    const hits = hitsAt(p, c.rows);
    $('#alert', pane).innerHTML = hits.map(h => `
      <div class="alert">${icon('info')}<div><b>Row ${c.rows}: ${esc(h.r.text)}</b>
      <span>${h.total ? `${h.n} of ${h.total}` : `${ordinal(h.n)} time`}</span></div></div>`).join('');
    const nx = nextAfter(p, c.rows);
    $('#next', pane).innerHTML = nx ? `${icon('clock', 'class="ic"')}Next: <b>${esc(nx.r.text)}</b> at row ${nx.row} <span class="muted">(in ${nx.row - c.rows})</span>` : '';
  };

  const drawCounters = () => {
    $('#counters', pane).innerHTML = p.counters.length ? p.counters.map(k => `
      <div class="ccard" data-id="${esc(k.id)}">
        <button class="ccard-main" data-act="menu" aria-label="Edit ${esc(k.name)}">
          <span class="ccard-name">${esc(k.name)}${k.linked ? `<span class="tagx">${icon('link')}Linked</span>` : ''}</span>
          <span class="ccard-val"><b>${k.value}</b> <span class="tiny">${counterLabel(k)}</span></span>
          ${k.mode === 'repeat' ? `<span class="dots">${Array.from({ length: Math.min(k.size, 24) }, (_, i) => `<i class="${i < k.value ? 'on' : ''}"></i>`).join('')}</span>` : ''}
        </button>
        <button class="round sm soft" data-act="minus" aria-label="Minus one">${icon('minus')}</button>
        <button class="round sm" data-act="plus" aria-label="Plus one">${icon('plus')}</button>
      </div>`).join('') :
      `<button class="empty-row" id="emptyCounter">${icon('plus')}<span><b>Add a counter</b><br><span class="tiny">For pattern repeats, parts like “Ears made”, or anything else</span></span></button>`;
    $('#emptyCounter', pane)?.addEventListener('click', () => editCounter());
  };

  const drawReminders = () => {
    $('#reminders', pane).innerHTML = p.reminders.length ? p.reminders.map(r => `
      <button class="rrow" data-id="${esc(r.id)}">
        <span class="rdot">${icon('clock')}</span>
        <span class="grow"><b>${esc(r.text)}</b><br><span class="tiny">${reminderRule(r)}</span></span>
        ${icon('more', 'class="ic-more"')}
      </button>`).join('') :
      `<button class="empty-row" id="emptyReminder">${icon('plus')}<span><b>Add a reminder</b><br><span class="tiny">E.g. “Increase” every 6 rows — we’ll flag the right row</span></span></button>`;
    $('#emptyReminder', pane)?.addEventListener('click', () => editReminder());
  };
  const drawAll = () => { drawMain(); drawCounters(); drawReminders(); };

  /* ---------- Ana sıra sayacı ---------- */
  const pushHistory = () => { c.history.push(snapshot(p)); if (c.history.length > 100) c.history.shift(); };
  const moveRows = (dir) => {
    pushHistory();
    c.rows = Math.max(0, c.rows + dir);
    if (dir > 0) c.stitches = 0;
    for (const k of p.counters) if (k.linked) step(k, dir);
    logActivity(p, { rows: dir });
    if (touch(p)) toast('Marked as in progress');
    save(); drawMain(); drawCounters();
    if (dir > 0 && hitsAt(p, c.rows).length) buzz([60, 80, 60]); else buzz(dir > 0 ? 12 : 30);
  };
  const setRows = n => {
    pushHistory(); c.rows = Math.max(0, n); c.stitches = 0;
    if (touch(p)) toast('Marked as in progress');
    save(); drawMain();
  };
  $('#plus', pane).onclick = () => moveRows(1);
  $('#minus', pane).onclick = () => moveRows(-1);
  $('#undo', pane).onclick = () => {
    const h = c.history.pop(); if (!h) return;
    const before = c.rows; restore(p, h);
    if (c.rows < before) logActivity(p, { rows: c.rows - before });
    save(); drawAll();
  };
  $('#reset', pane).onclick = async () => {
    const linked = p.counters.filter(k => k.linked).length;
    if (!(await confirmSheet({ title: 'Reset rows to 0?', text: `${linked ? 'Linked counters reset too. ' : ''}You can still undo this.`, ok: 'Reset' }))) return;
    pushHistory(); c.rows = 0; c.stitches = 0;
    for (const k of p.counters) if (k.linked) { k.value = 0; k.reps = 0; }
    save(); drawAll(); buzz(40);
  };
  $('#stPlus', pane).onclick = () => { c.stitches++; touch(p); save(); drawMain(); buzz(8); };
  $('#stMinus', pane).onclick = () => { c.stitches = Math.max(0, c.stitches - 1); save(); drawMain(); };

  /* ---------- Sayı girme penceresi ---------- */
  const askNumber = (title, value, onOk) => {
    const s = sheet(`<h2>${esc(title)}</h2><input class="input" type="number" inputmode="numeric" min="0" max="99999" value="${value || ''}">
      <div class="acts"><button class="btn btn-primary" data-ok>Save</button><button class="btn btn-soft" data-no>Cancel</button></div>`, { label: title });
    const inp = $('input', s.el);
    const ok = () => { onOk(Math.max(0, parseInt(inp.value) || 0)); s.close(); };
    $('[data-ok]', s.el).onclick = ok;
    inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
    $('[data-no]', s.el).onclick = s.close;
  };
  const askGoal = () => askNumber('Row goal', c.goal, n => { c.goal = n; save(); drawMain(); });
  $('#setRows', pane).onclick = () => askNumber('Set row count', c.rows, setRows);

  /* ---------- Ek sayaçlar ---------- */
  $('#counters', pane).onclick = e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const k = p.counters.find(x => x.id === b.closest('[data-id]').dataset.id); if (!k) return;
    if (b.dataset.act === 'plus') { step(k, 1); touch(p); buzz(10); }
    else if (b.dataset.act === 'minus') { step(k, -1); buzz(25); }
    else return counterMenu(k);
    save(); drawCounters();
  };
  const counterMenu = k => actionMenu(k.name, [
    { label: 'Edit counter', icon: 'edit', run: () => editCounter(k) },
    { label: 'Set value', icon: 'sort', run: () => askNumber(`Set “${k.name}”`, k.value, n => {
      if (k.mode === 'repeat') { k.reps += Math.floor(Math.max(0, n - 1) / k.size); k.value = n === 0 ? 0 : ((n - 1) % k.size) + 1; } else k.value = n;
      save(); drawCounters(); }) },
    { label: 'Reset to 0', icon: 'reset', run: () => { k.value = 0; k.reps = 0; save(); drawCounters(); toast('Counter reset'); } },
    { label: 'Delete counter', icon: 'trash', danger: true, run: async () => {
      if (!(await confirmSheet({ title: `Delete “${k.name}”?`, text: 'This counter will be removed.', ok: 'Delete', danger: true }))) return;
      p.counters = p.counters.filter(x => x !== k); save(); drawCounters();
    } }
  ]);

  function editCounter(k) {
    if (!k && !canAddCounter(p)) { location.hash = '#/pro/counters'; return; }
    const isNew = !k; k = k ? { ...k } : newCounter();
    const s = sheet(`
      <h2>${isNew ? 'New counter' : 'Edit counter'}</h2>
      <div class="stack">
        <label class="field"><span>Name</span><input class="input" id="cName" maxlength="40" value="${esc(k.name)}" placeholder="e.g. Pattern repeat, Ears made"></label>
        <div class="field"><span>Type</span>
          <div class="seg" id="cMode"><button type="button" data-v="free" class="${k.mode === 'free' ? 'on' : ''}">Count up</button><button type="button" data-v="repeat" class="${k.mode === 'repeat' ? 'on' : ''}">Repeat</button></div></div>
        <label class="field" id="sizeF"><span>Repeat length (rows)</span><input class="input" id="cSize" type="number" inputmode="numeric" min="1" max="999" value="${k.size}"></label>
        <label class="field" id="goalF"><span>Goal (optional)</span><input class="input" id="cGoal" type="number" inputmode="numeric" min="0" max="99999" value="${k.goal || ''}" placeholder="e.g. 2"></label>
        <label class="card toggle flat">${icon('link')}<span class="grow"><b>Link to row counter</b><br><span class="tiny">Moves up when you add a row</span></span>
          <input type="checkbox" id="cLinked" ${k.linked ? 'checked' : ''}><i></i></label>
        <p class="err" id="cErr" hidden>Give the counter a name.</p>
      </div>
      <div class="acts"><button class="btn btn-primary" data-ok>${isNew ? 'Add counter' : 'Save'}</button><button class="btn btn-soft" data-no>Cancel</button></div>`, { label: 'Counter' });
    const el = s.el;
    const syncMode = () => { $('#sizeF', el).hidden = k.mode !== 'repeat'; $('#goalF', el).hidden = k.mode === 'repeat'; };
    $('#cMode', el).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; k.mode = b.dataset.v; $$('#cMode button', el).forEach(x => x.classList.toggle('on', x === b)); syncMode(); };
    syncMode();
    $('[data-no]', el).onclick = s.close;
    $('[data-ok]', el).onclick = () => {
      const name = $('#cName', el).value.trim();
      if (!name) { $('#cErr', el).hidden = false; $('#cName', el).focus(); return; }
      k.name = name;
      k.size = Math.max(1, parseInt($('#cSize', el).value) || 1);
      k.goal = Math.max(0, parseInt($('#cGoal', el).value) || 0);
      k.linked = $('#cLinked', el).checked;
      if (k.mode === 'repeat' && k.value > k.size) k.value = k.size;
      if (isNew) p.counters.push(k); else Object.assign(p.counters.find(x => x.id === k.id), k);
      save(); drawCounters(); s.close(); toast(isNew ? 'Counter added' : 'Counter saved');
    };
  }

  /* ---------- Hatırlatmalar ---------- */
  $('#reminders', pane).addEventListener('click', e => {
    const b = e.target.closest('.rrow'); if (!b) return;
    const r = p.reminders.find(x => x.id === b.dataset.id); if (!r) return;
    actionMenu(r.text, [
      { label: 'Edit reminder', icon: 'edit', run: () => editReminder(r) },
      { label: 'Delete reminder', icon: 'trash', danger: true, run: () => { p.reminders = p.reminders.filter(x => x !== r); save(); drawReminders(); drawMain(); toast('Reminder deleted'); } }
    ]);
  });

  function editReminder(r) {
    if (!r && !canAddReminder(p)) { location.hash = '#/pro/reminders'; return; }
    const isNew = !r; r = r ? { ...r } : newReminder({ from: Math.max(1, c.rows + 1) });
    const s = sheet(`
      <h2>${isNew ? 'New reminder' : 'Edit reminder'}</h2>
      <div class="stack">
        <label class="field"><span>What to do</span><input class="input" id="rText" maxlength="60" value="${esc(r.text)}" placeholder="e.g. Increase 6 stitches"></label>
        <div class="grid2">
          <label class="field"><span>Every … rows</span><input class="input" id="rEvery" type="number" inputmode="numeric" min="1" max="9999" value="${r.every}"></label>
          <label class="field"><span>Starting at row</span><input class="input" id="rFrom" type="number" inputmode="numeric" min="0" max="99999" value="${r.from}"></label>
        </div>
        <label class="field"><span>How many times (optional)</span><input class="input" id="rTimes" type="number" inputmode="numeric" min="0" max="9999" value="${r.times || ''}" placeholder="Leave empty for no limit"></label>
        <p class="tiny" id="rPreview"></p>
        <p class="err" id="rErr" hidden>Write what the reminder is for.</p>
      </div>
      <div class="acts"><button class="btn btn-primary" data-ok>${isNew ? 'Add reminder' : 'Save'}</button><button class="btn btn-soft" data-no>Cancel</button></div>`, { label: 'Reminder' });
    const el = s.el;
    const read = () => ({ ...r, text: $('#rText', el).value.trim(), every: Math.max(1, parseInt($('#rEvery', el).value) || 1),
      from: Math.max(0, parseInt($('#rFrom', el).value) || 0), times: Math.max(0, parseInt($('#rTimes', el).value) || 0) });
    // Önizleme: hangi sıralarda uyaracağını göster
    const preview = () => {
      const x = read(); const rows = [];
      for (let i = 0; i < 6 && (!x.times || i < x.times); i++) rows.push(x.from + i * x.every);
      $('#rPreview', el).textContent = `Rows ${rows.join(', ')}${!x.times || x.times > 6 ? ' …' : ''}`;
    };
    $$('input', el).forEach(i => i.addEventListener('input', preview)); preview();
    $('[data-no]', el).onclick = s.close;
    $('[data-ok]', el).onclick = () => {
      const x = read();
      if (!x.text) { $('#rErr', el).hidden = false; $('#rText', el).focus(); return; }
      if (isNew) p.reminders.push(x); else Object.assign(p.reminders.find(y => y.id === x.id), x);
      save(); drawReminders(); drawMain(); s.close(); toast(isNew ? 'Reminder added' : 'Reminder saved');
    };
  }
  $('#addCounter', pane).onclick = () => editCounter();
  $('#addReminder', pane).onclick = () => editReminder();

  /* ---------- Çalışma süresi ---------- */
  const tick = () => {
    const run = p.timerStart ? Date.now() - p.timerStart : 0;
    $('#clock', pane).textContent = fmtClock(run);
    $('#clock', pane).classList.toggle('live', !!p.timerStart);
    $('#total', pane).textContent = 'Total ' + fmtDuration(totalTime(p));
  };
  $('#timerBtn', pane).onclick = e => {
    if (p.timerStart) { stopTimer(p); toast('Session saved'); }
    else { p.timerStart = Date.now(); touch(p); }
    e.currentTarget.className = 'btn ' + (p.timerStart ? 'btn-primary' : 'btn-accent');
    e.currentTarget.innerHTML = p.timerStart ? icon('pause') + 'Pause' : icon('play') + 'Start';
    save(); tick();
  };
  const iv = setInterval(tick, 500);

  /* ---------- Ekranı açık tut ---------- */
  let lock = null;
  const want = () => $('#awake', pane)?.checked;
  const acquire = async () => { try { if (want() && !lock && 'wakeLock' in navigator && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch (e) {} };
  const release = () => { try { lock?.release(); } catch (e) {} lock = null; };
  const onVis = () => { if (document.visibilityState === 'visible') acquire(); };
  $('#awake', pane).onchange = e => { prefs.set('keepAwake', e.target.checked); e.target.checked ? acquire() : release(); };
  document.addEventListener('visibilitychange', onVis);
  acquire();

  drawAll(); tick();
  return () => { clearInterval(iv); release(); document.removeEventListener('visibilitychange', onVis); };
}
