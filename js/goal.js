// Ana sayfadaki günlük hedef kartı ve hedef/hatırlatma ayar penceresi.
import { prefs } from './db.js';
import { icon } from './icons.js';
import { $, $$, sheet, toast } from './ui.js';
import { td, fmtNum } from './i18n.js';
import { goalRows, todayRows, BADGES } from './badges.js';
import { isNative, N } from './native.js';

export function goalCard(projects) {
  const g = goalRows(), n = todayRows(projects), have = prefs.get('badges', []).length;
  const badges = `<a class="gl-badges" href="#/badges">${icon('star')}<span>${fmtNum(have)} / ${fmtNum(BADGES.length)}</span></a>`;
  if (!g) return `<section class="card gl-card gl-off" id="goalCard">${icon('flame')}<div class="grow"><b>Set a daily goal</b><p class="tiny">A few rows a day add up. Earn badges as you go.</p></div>
    <button class="btn btn-soft small" id="goalSet">Set goal</button>${badges}</section>`;
  const pct = Math.min(1, n / g), R = 26, C = 2 * Math.PI * R, done = n >= g;
  return `<section class="card gl-card ${done ? 'gl-done' : ''}" id="goalCard">
    <button class="gl-ring" id="goalSet" aria-label="Daily goal"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${R}" class="gl-track"/><circle cx="32" cy="32" r="${R}" class="gl-fill" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}"/></svg>${done ? icon('check') : `<span translate="no">${Math.round(pct * 100)}%</span>`}</button>
    <div class="grow"><b>${done ? 'Daily goal reached!' : 'Today’s goal'}</b><p class="tiny">${fmtNum(n)} of ${fmtNum(g)} rows</p></div>${badges}</section>`;
}

export function bindGoal(root, redraw) {
  $('#goalSet', root)?.addEventListener('click', () => goalSheet(redraw));
}

export function goalSheet(after) {
  const g = goalRows(), rem = prefs.get('reminder', { on: false, h: 20, m: 0 });
  const opts = [5, 10, 20, 30, 50];
  const s = sheet(`<h2>Daily goal</h2>
    <p class="tiny">How many rows would you like to knit or crochet each day?</p>
    <div class="seg" id="glOpts"><button data-v="0" class="${!g ? 'on' : ''}">Off</button>${opts.map(v => `<button data-v="${v}" class="${g === v ? 'on' : ''}" translate="no">${v}</button>`).join('')}</div>
    <label class="field" style="margin-top:10px"><span>Or type your own</span><input class="input" id="glNum" type="number" inputmode="numeric" min="0" max="1000" value="${g && !opts.includes(g) ? g : ''}"></label>
    ${isNative ? `
    <label class="set-row toggle" style="margin-top:6px">${icon('bell')}<span class="grow"><b>Daily reminder</b><br><span class="tiny">A gentle nudge to pick up your yarn</span></span>
      <input type="checkbox" id="glRem" ${rem.on ? 'checked' : ''}><i></i></label>
    <label class="field" id="glTimeBox" ${rem.on ? '' : 'hidden'}><span>Reminder time</span><input class="input" id="glTime" type="time" value="${String(rem.h).padStart(2, '0')}:${String(rem.m).padStart(2, '0')}"></label>` : ''}
    <div class="acts"><button class="btn btn-primary" data-ok>Save</button></div>`, { label: 'Daily goal' });
  let val = g;
  $('#glOpts', s.el).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; val = +b.dataset.v; $('#glNum', s.el).value = '';
    $$('#glOpts button', s.el).forEach(x => x.classList.toggle('on', x === b)); };
  $('#glNum', s.el).oninput = e => { const v = parseInt(e.target.value, 10); if (v > 0) { val = Math.min(1000, v); $$('#glOpts button', s.el).forEach(x => x.classList.remove('on')); } };
  $('#glRem', s.el)?.addEventListener('change', e => { $('#glTimeBox', s.el).hidden = !e.target.checked; });
  $('[data-ok]', s.el).onclick = async () => {
    prefs.set('goalRows', val || 0);
    if (isNative && $('#glRem', s.el)) {
      const on = $('#glRem', s.el).checked, [h, m] = ($('#glTime', s.el).value || '20:00').split(':').map(Number);
      prefs.set('reminder', { on, h: h || 0, m: m || 0 });
      try {
        if (typeof N?.setReminder !== 'function') throw new Error('old');
        const r = await N.setReminder({ on, hour: h || 0, minute: m || 0, title: td('Time for some yarn? 🧶'), text: td('A few rows today keep your streak going.'), channel: td('Daily reminder') });
        if (on && r?.denied) { prefs.set('reminder', { on: false, h, m }); toast('Allow notifications in your phone settings to get reminders'); }
      } catch (e) { if (on) { prefs.set('reminder', { on: false, h, m }); toast('Update Loopkeeper from Google Play to get reminders'); } }
    }
    s.close(); toast('Saved'); after?.();
  };
}

// Uygulama açılınca hatırlatmayı (dil değişmiş olabilir) yeniden kur
export function syncReminder() {
  if (!isNative) return;
  const rem = prefs.get('reminder', null); if (!rem?.on) return;
  if (typeof N?.setReminder !== 'function') return;
  N.setReminder({ on: true, hour: rem.h, minute: rem.m, title: td('Time for some yarn? 🧶'), text: td('A few rows today keep your streak going.'), channel: td('Daily reminder') }).catch(() => {});
}
