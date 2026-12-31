import { maybeTour } from '../tour.js';
// SEKME: SAYAÇ — ana sıra sayacı, hatırlatmalar, ek sayaçlar, ilmek sayacı, çalışma süresi.
import { pop, confetti } from '../fx.js';
import { prefs } from '../db.js';
import { icon } from '../icons.js';
import { esc, $, $$, fmtDuration, fmtClock, toast, sheet, confirmSheet, actionMenu, buzz, tip, NEXT_KEYS, BACK_KEYS } from '../ui.js';
import { totalTime, progress, touch } from '../model.js';
import { logActivity, forecast } from '../stats.js';
import { advanceRows } from '../rows.js';
import { openFocus, voiceButton } from './focus.js';
import { t, locale } from '../i18n.js';
import { canAddCounter, canAddReminder, isPro } from '../pro.js';
import { knockSupported, knockOn } from '../knock.js';
import { normalize, step, counterLabel, snapshot, restore, hitsAt, nextAfter, reminderRule, newCounter, newReminder , finishPart, partsDone } from '../counters.js';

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
    <div class="card counter2">
      <div class="c2-tools">
        <span class="c2-left">
          ${knockSupported() ? `<button class="c2-btn${knockOn() ? ' on' : ''}" id="knockBtn" aria-label="Knock to count" aria-pressed="${knockOn()}">${icon('knock')}</button>` : ''}
          <button class="c2-btn" id="micBtn" aria-label="${t('voice.label')}" aria-pressed="false">${icon('mic')}</button>
        </span>
        <button class="c2-btn" id="focusBtn" aria-label="${t('focus.title')}">${icon('expand')}<span>${t('focus.open')}</span></button>
      </div>
      <div class="ring-wrap">
        <svg class="ring-svg" viewBox="0 0 240 240" aria-hidden="true">
          <defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="rg-a"/><stop offset="1" class="rg-b"/></linearGradient></defs>
          <circle cx="120" cy="120" r="108" class="ring-track"/>
          <circle cx="120" cy="120" r="108" class="ring-glow" id="ringGlow"/>
          <circle cx="120" cy="120" r="108" class="ring-fill" id="ringFill"/>
        </svg>
        <div class="ring-center">
          <span class="ring-label">Row</span>
          <output class="big" id="rows" aria-live="polite">${c.rows}</output>
          <span class="ring-sub" id="goalLine"></span>
        </div>
      </div>
      <p class="fc" id="forecast" hidden></p>
      <button class="tap" id="plus" aria-label="Add one row">${icon('plus')}<span>Row</span></button>
      <div class="acts4">
        <button id="minus" aria-label="Remove one row">${icon('minus')}<span>−1 row</span></button>
        <button id="undo">${icon('undo')}<span>Undo</span></button>
        <button id="setRows">${icon('edit')}<span>Set</span></button>
        <button id="reset">${icon('reset')}<span>Reset</span></button>
      </div>
      <!-- Uyarı düğmelerin ALTINDA: çıkınca "+ Sıra" yerinden kaymasın (eskiden 170 px aşağı iniyordu, test kullanıcısı yanlışlıkla −1’e bastı) -->
      <div id="alert" aria-live="assertive"></div>
      <p class="next" id="next"></p>
    </div>

    <div class="duo">
      <div class="card mini-card">
        <span class="mini-l">Stitches</span>
        <div class="mini-row">
          <button class="mbtn soft" id="stMinus" aria-label="Remove one stitch">${icon('minus')}</button>
          <output class="mini-v" id="st">${c.stitches}</output>
          <button class="mbtn" id="stPlus" aria-label="Add one stitch">${icon('plus')}</button>
        </div>
      </div>
      <div class="card mini-card">
        <span class="mini-l">Timer <span class="tiny" id="total"></span></span>
        <div class="mini-row">
          <output class="mini-v clock" id="clock">0:00</output>
          <button class="mbtn ${p.timerStart ? '' : 'accent'}" id="timerBtn" aria-label="${p.timerStart ? 'Pause timer' : 'Start timer'}">${p.timerStart ? icon('pause') : icon('play')}</button>
        </div>
      </div>
    </div>

    <section class="block">
      <div class="block-head"><h3>Pattern helpers</h3>
        <div class="row" style="gap:0"><button class="btn btn-ghost small" id="addCounter">${icon('plus')}Counter</button><button class="btn btn-ghost small" id="addReminder">${icon('plus')}Reminder</button></div></div>
      <div class="stack" id="counters"></div>
      <div class="stack" id="reminders"></div>
    </section>
  </div>`;

  /* ---------- Çizim ---------- */
  const drawMain = () => {
    $('#rows', pane).textContent = c.rows;
    $('#st', pane).textContent = c.stitches;
    $('#undo', pane).disabled = !c.history.length;
    const pct = progress(p);
    const L = 2 * Math.PI * 108;
    $('#ringFill', pane).style.strokeDasharray = `${L * (pct || 0) / 100} ${L}`;
    $('#ringFill', pane).classList.toggle('done', pct >= 100);
    $('#ringFill', pane).classList.toggle('empty', !pct);
    $('#rows', pane).classList.toggle('long', String(c.rows).length > 3);
    $('#goalLine', pane).innerHTML = pct === null ? `<button class="link" id="addGoal">Set a goal</button>` :
      c.rows >= c.goal ? '<b>Goal reached</b>' : `of ${c.goal} · ${c.goal - c.rows} to go`;
    const g = $('#addGoal', pane); if (g) g.onclick = askGoal;
    // Bitiş tahmini: hızına göre ne zaman biter, teslim tarihine yetişmek için günde kaç sıra
    const fc = forecast(p), fe = $('#forecast', pane);
    fe.hidden = !fc;
    if (fc) {
      const dt = d => d.toLocaleDateString(locale(), { day: 'numeric', month: 'long' });
      const parts = [];
      if (fc.finish) parts.push(`<span>At your pace you’ll finish around ${dt(fc.finish)}.</span>`);
      if (fc.perDay) parts.push(`<span class="${fc.late ? 'late' : ''}">To finish by ${dt(fc.due)}: about ${fc.perDay} rows a day.</span>`);
      fe.innerHTML = icon('calendar') + '<span class="fc-t">' + parts.join(' ') + '</span>';
    }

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
          ${k.mode === 'part' ? `<span class="pieces">${Array.from({ length: Math.min(k.size, 12) }, (_, i) => `<i class="${i < k.reps ? 'on' : i === k.reps ? 'cur' : ''}"></i>`).join('')}</span>` : ''}
          ${k.mode === 'repeat' ? `<span class="dots">${Array.from({ length: Math.min(k.size, 24) }, (_, i) => `<i class="${i < k.value ? 'on' : ''}"></i>`).join('')}</span>` : ''}
        </button>
        ${k.mode === 'part' && !partsDone(k) ? `<button class="pdone" data-act="piece" aria-label="Finish piece">${icon('check')}<span>Piece done</span></button>` : ''}
        <button class="round sm soft" data-act="minus" aria-label="Minus one">${icon('minus')}</button>
        <button class="round sm" data-act="plus" aria-label="Plus one">${icon('plus')}</button>
      </div>`).join('') :
      (p.reminders.length ? '' : `<div class="helper-empty">
        <p><b>Make complex patterns easy.</b> Add a <b>counter</b> for repeats or parts (like “Ears made”), or a <b>reminder</b> such as “Increase every 6 rows” — we’ll flag the right row.</p>
        <div class="row"><button class="btn btn-soft" id="emptyCounter">${icon('plus')}Counter</button><button class="btn btn-soft" id="emptyReminder">${icon('plus')}Reminder</button></div></div>`);
    $('#emptyCounter', pane)?.addEventListener('click', () => editCounter());
    $('#emptyReminder', pane)?.addEventListener('click', () => editReminder());
  };

  const drawReminders = () => {
    $('#reminders', pane).innerHTML = p.reminders.length ? p.reminders.map(r => `
      <button class="rrow" data-id="${esc(r.id)}">
        <span class="rdot">${icon('clock')}</span>
        <span class="grow"><b>${esc(r.text)}</b><br><span class="tiny">${reminderRule(r)}</span></span>
        ${icon('more', 'class="ic-more"')}
      </button>`).join('') :
      '';
    $('#emptyReminder', pane)?.addEventListener('click', () => editReminder());
  };
  const drawAll = () => { drawMain(); drawCounters(); drawReminders(); };
  const drawHelpers = () => { drawCounters(); drawReminders(); };

  /* ---------- Ana sıra sayacı ---------- */
  const pushHistory = () => { c.history.push(snapshot(p)); if (c.history.length > 100) c.history.shift(); };
  const moveRows = (dir) => {
    const before = c.rows;
    const { hits, started } = advanceRows(p, dir);
    if (started) toast('Marked as in progress');
    save(); drawMain(); drawCounters();
    // Canlı geri bildirim: sayı zıplar, halka parlar; hedefe ulaşınca konfeti
    pop($('#rows', pane), dir > 0 ? 'bump' : 'bump-down');
    if (dir > 0) pop($('#ringGlow', pane), 'glow');
    if (dir > 0 && c.goal && before < c.goal && c.rows >= c.goal) confetti($('.ring-wrap', pane), { count: 36 });
    buzz(hits.length ? [60, 80, 60] : dir > 0 ? 12 : 30);
  };
  const setRows = n => {
    pushHistory(); c.rows = Math.max(0, n); c.stitches = 0;
    if (touch(p)) toast('Marked as in progress');
    save(); drawMain();
  };
  $('#plus', pane).onclick = () => moveRows(1);
  $('#knockBtn', pane)?.addEventListener('click', e => {
    if (!isPro()) { location.hash = '#/pro/feature'; return; }
    const on = !knockOn(); prefs.set('knock', on); dispatchEvent(new Event('lks-knock-pref'));
    e.currentTarget.classList.toggle('on', on); e.currentTarget.setAttribute('aria-pressed', on);
    toast(on ? 'Knock twice on the table or on the phone to add a row' : 'Knock to count is off');
  });
  $('#focusBtn', pane).onclick = () => openFocus(p, () => drawAll());
  const undoRow = () => { const h = c.history.pop(); if (!h) return; const before = c.rows; restore(p, h); if (c.rows < before) logActivity(p, { rows: c.rows - before }); save(); drawAll(); };
  const stopMic = voiceButton($('#micBtn', pane), { onNext: () => moveRows(1), onBack: () => moveRows(-1), onUndo: undoRow });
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
    if (b.dataset.act === 'piece') { c.history.push(snapshot(p)); finishPart(k); buzz([40, 60, 40]); toast(partsDone(k) ? `All ${k.size} ${k.name} done` : `${k.name}: piece ${k.reps + 1} of ${k.size}`); }
    else if (b.dataset.act === 'plus') { step(k, 1); touch(p); buzz(10); }
    else if (b.dataset.act === 'minus') { step(k, -1); buzz(25); }
    else return counterMenu(k);
    save(); if (b.dataset.act === 'piece') drawAll(); else drawCounters();
  };
  const counterMenu = k => actionMenu(k.name, [
    { label: 'Edit counter', icon: 'edit', run: () => editCounter(k) },
    { label: 'Set value', icon: 'sort', run: () => askNumber(`Set “${k.name}”`, k.value, n => {
      if (k.mode === 'repeat') { k.reps += Math.floor(Math.max(0, n - 1) / k.size); k.value = n === 0 ? 0 : ((n - 1) % k.size) + 1; } else k.value = n;
      save(); drawCounters(); }) },
    { label: 'Reset to 0', icon: 'reset', run: () => { k.value = 0; k.reps = 0; save(); drawCounters(); toast('Counter reset'); } },
    { label: 'Delete counter', icon: 'trash', danger: true, run: async () => {
      if (!(await confirmSheet({ title: `Delete “${k.name}”?`, text: 'This counter will be removed.', ok: 'Delete', danger: true }))) return;
      p.counters = p.counters.filter(x => x !== k); save(); drawHelpers();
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
          <div class="seg" id="cMode"><button type="button" data-v="free" class="${k.mode === 'free' ? 'on' : ''}">Count up</button><button type="button" data-v="repeat" class="${k.mode === 'repeat' ? 'on' : ''}">Repeat</button><button type="button" data-v="part" class="${k.mode === 'part' ? 'on' : ''}">Parts</button></div></div>
        <label class="field" id="sizeF"><span id="sizeL">Repeat length (rows)</span><input class="input" id="cSize" type="number" inputmode="numeric" min="1" max="999" value="${k.size}"></label>
        <label class="field" id="goalF"><span>Goal (optional)</span><input class="input" id="cGoal" type="number" inputmode="numeric" min="0" max="99999" value="${k.goal || ''}" placeholder="e.g. 2"></label>
        <label class="card toggle flat">${icon('link')}<span class="grow"><b>Link to row counter</b><br><span class="tiny">Moves up when you add a row</span></span>
          <input type="checkbox" id="cLinked" ${k.linked ? 'checked' : ''}><i></i></label>
        <p class="err" id="cErr" hidden>Give the counter a name.</p>
      </div>
      <div class="acts"><button class="btn btn-primary" data-ok>${isNew ? 'Add counter' : 'Save'}</button><button class="btn btn-soft" data-no>Cancel</button></div>`, { label: 'Counter' });
    const el = s.el;
    const syncMode = () => { $('#sizeF', el).hidden = k.mode === 'free'; $('#goalF', el).hidden = k.mode !== 'free'; $('#sizeL', el).textContent = k.mode === 'part' ? 'How many pieces (e.g. 2 ears)' : 'Repeat length (rows)'; };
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
      if (k.mode === 'part' && k.reps > k.size) k.reps = k.size;
      if (isNew) p.counters.push(k); else Object.assign(p.counters.find(x => x.id === k.id), k);
      save(); drawHelpers(); s.close(); toast(isNew ? 'Counter added' : 'Counter saved');
    };
  }

  /* ---------- Hatırlatmalar ---------- */
  $('#reminders', pane).addEventListener('click', e => {
    const b = e.target.closest('.rrow'); if (!b) return;
    const r = p.reminders.find(x => x.id === b.dataset.id); if (!r) return;
    actionMenu(r.text, [
      { label: 'Edit reminder', icon: 'edit', run: () => editReminder(r) },
      { label: 'Delete reminder', icon: 'trash', danger: true, run: () => { p.reminders = p.reminders.filter(x => x !== r); save(); drawHelpers(); drawMain(); toast('Reminder deleted'); } }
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
      save(); drawHelpers(); drawMain(); s.close(); toast(isNew ? 'Reminder added' : 'Reminder saved');
    };
  }
  $('#addCounter', pane).onclick = () => editCounter();
  $('#addReminder', pane).onclick = () => editReminder();

  /* ---------- Çalışma süresi ---------- */
  const tick = () => {
    const run = p.timerStart ? Date.now() - p.timerStart : 0;
    $('#clock', pane).textContent = fmtClock(run);
    $('#clock', pane).classList.toggle('live', !!p.timerStart);
    $('#total', pane).textContent = '· ' + fmtDuration(totalTime(p));
  };
  $('#timerBtn', pane).onclick = e => {
    if (p.timerStart) { stopTimer(p); toast('Session saved'); }
    else { p.timerStart = Date.now(); touch(p); }
    e.currentTarget.className = 'mbtn ' + (p.timerStart ? '' : 'accent');
    e.currentTarget.innerHTML = p.timerStart ? icon('pause') : icon('play');
    e.currentTarget.setAttribute('aria-label', p.timerStart ? 'Pause timer' : 'Start timer');
    save(); tick();
  };
  const iv = setInterval(tick, 500);

  /* ---------- Ekranı açık tut ---------- */
  let lock = null;
  const want = () => prefs.get('keepAwake', true);
  const acquire = async () => { try { if (want() && !lock && 'wakeLock' in navigator && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch (e) {} };
  const release = () => { try { lock?.release(); } catch (e) {} lock = null; };
  const onVis = () => { if (document.visibilityState === 'visible') acquire(); };
  document.addEventListener('visibilitychange', onVis);
  acquire();

  drawAll(); tick();
  maybeTour('counter', pane);
  // Bluetooth kumanda / klavye ile sayma: ileri = +1 sıra, geri = geri al
  const onKey = e => {
    if (document.querySelector('.scrim, .focus, .tour') || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (e.repeat || ((e.key === ' ' || e.key === 'Enter') && e.target.closest?.('button, a'))) return;
    if (NEXT_KEYS.has(e.key)) { e.preventDefault(); moveRows(1); }
    else if (BACK_KEYS.has(e.key)) { e.preventDefault(); if (!$('#undo', pane).disabled) $('#undo', pane).click(); }
  };
  document.addEventListener('keydown', onKey);
  return () => { clearInterval(iv); release(); stopMic(); document.removeEventListener('visibilitychange', onVis); document.removeEventListener('keydown', onKey); };
}
