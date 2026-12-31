// ODAK MODU ve SESLİ SAYMA DÜĞMESİ
// Odak modu: tam ekran, karanlık, dev rakam. Ekranın herhangi bir yerine dokunmak = +1 sıra.
import { putProject, prefs } from '../db.js';
import { icon } from '../icons.js';
import { esc, $, toast, buzz, backLayer, NEXT_KEYS, BACK_KEYS } from '../ui.js';
import { advanceRows } from '../rows.js';
import { normalize, hitsAt, nextAfter, restore } from '../counters.js';
import { logActivity } from '../stats.js';
import { isPro } from '../pro.js';
import { voiceSupported, startVoice } from '../voice.js';
import { t, td, lang } from '../i18n.js';
import { isNative } from '../native.js';

/* ---------- Sesli sayma düğmesi (sayaç, odak modu ve kalıp okuyucuda ortak) ---------- */
let stopVoice = null;
export function voiceButton(btn, { onNext, onBack, onUndo }) {
  const set = s => {
    btn.classList.toggle('listening', s === 'listening');
    btn.setAttribute('aria-pressed', s === 'listening');
    if (s === 'denied') toast(t('voice.denied'));
  };
  btn.onclick = () => {
    if (stopVoice) { stopVoice(); stopVoice = null; set('stopped'); return; }
    if (!voiceSupported()) { toast(t('voice.unsupported')); return; }
    toast(t('voice.started'));
    stopVoice = startVoice({
      lang: lang(true),
      onState: s => { set(s); if (s === 'denied' || s === 'error') { stopVoice?.(); stopVoice = null; } },
      onCommand: cmd => ({ next: onNext, back: onBack, undo: onUndo })[cmd]?.()
    });
  };
  return () => { if (stopVoice) { stopVoice(); stopVoice = null; } };
}
export const stopListening = () => { if (stopVoice) { stopVoice(); stopVoice = null; } };

/* ---------- Odak modu ---------- */
export function openFocus(p, onClose) {
  normalize(p);
  const c = p.counter;
  const el = document.createElement('div');
  el.className = 'focus';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', t('focus.title'));
  el.innerHTML = `
    <div class="fo-top">
      <button class="icon-btn fo-x" id="foClose" aria-label="${t('common.close')}">${icon('close')}</button>
      <span class="fo-name">${esc(p.name)}</span>
      <button class="icon-btn fo-mic" id="foMic" aria-label="${t('voice.label')}" aria-pressed="false">${icon('mic')}</button>
    </div>
    <button class="fo-tap" id="foTap" aria-label="${t('counter.addRow')}">
      <span class="fo-label">${t('counter.row')}</span>
      <span class="fo-num" id="foNum">${c.rows}</span>
      <span class="fo-goal" id="foGoal"></span>
      <span class="fo-hint">${t('focus.hint')}</span>
      ${isNative && prefs.get('volumeKeys', true) ? `<span class="fo-hint fo-vol">${esc(td('Volume buttons'))}: ${esc(td('Up adds a row, down undoes it'))}</span>` : ''}
    </button>
    <div class="fo-alert" id="foAlert" aria-live="assertive"></div>
    <div class="fo-bottom">
      <button class="fo-btn" id="foMinus">${icon('minus')}<span>${t('counter.minusRow')}</span></button>
      <button class="fo-btn" id="foUndo">${icon('undo')}<span>${t('counter.undo')}</span></button>
    </div>`;
  document.body.append(el);
  document.body.classList.add('no-scroll');

  let chain = Promise.resolve();
  const save = () => (chain = chain.then(() => putProject(p)).catch(() => {}));
  const draw = (hits = hitsAt(p, c.rows)) => {
    $('#foNum', el).textContent = c.rows;
    $('#foNum', el).classList.toggle('long', String(c.rows).length > 3);
    $('#foGoal', el).textContent = c.goal ? t('counter.ofGoal', { goal: c.goal }) : '';
    const nx = nextAfter(p, c.rows);
    $('#foAlert', el).innerHTML = hits.length
      ? hits.map(h => `<div class="fo-hit">${icon('info')}<b>${esc(h.r.text)}</b></div>`).join('')
      : nx ? `<span class="fo-next">${t('counter.next')}: <b>${esc(nx.r.text)}</b> · ${t('counter.atRow', { row: nx.row })}</span>` : '';
    $('#foUndo', el).disabled = !c.history.length;
  };
  const plus = () => { const { hits } = advanceRows(p, 1); buzz(hits.length ? [60, 80, 60] : 15); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); draw(hits); save(); };
  const minus = () => { if (!c.rows) return; advanceRows(p, -1); buzz(30); draw(); save(); };
  const undo = () => { const h = c.history.pop(); if (!h) return; const before = c.rows; restore(p, h); if (c.rows < before) logActivity(p, { rows: c.rows - before }); draw(); save(); };

  $('#foTap', el).onclick = plus;
  $('#foMinus', el).onclick = minus;
  $('#foUndo', el).onclick = undo;
  const stopMic = voiceButton($('#foMic', el), { onNext: plus, onBack: minus, onUndo: undo });

  // Ekranı açık tut
  let lock = null;
  (async () => { try { if (prefs.get('keepAwake', true) && 'wakeLock' in navigator) lock = await navigator.wakeLock.request('screen'); } catch (e) {} })();

  let release = () => {};
  const close = async () => {
    if (!el.isConnected) return;
    release();
    stopMic(); try { lock?.release(); } catch (e) {}
    document.removeEventListener('keydown', onKey);
    el.remove(); document.body.classList.remove('no-scroll');
    await chain; onClose?.();
  };
  const onKey = e => {
    if (e.key === 'Escape') close();
    else if (e.repeat || ((e.key === ' ' || e.key === 'Enter') && e.target.closest?.('button, a'))) return;
    else if (NEXT_KEYS.has(e.key)) { e.preventDefault(); plus(); }
    else if (BACK_KEYS.has(e.key)) { e.preventDefault(); minus(); }
  };
  document.addEventListener('keydown', onKey);
  $('#foClose', el).onclick = close;
  release = backLayer(close);
  window.addEventListener('hashchange', close, { once: true });
  draw();
  $('#foTap', el).focus();
}
