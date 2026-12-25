// EKRAN: Loopkeeper Pro ödeme sayfası.
import { icon } from '../icons.js';
import { esc, $, $$, toast } from '../ui.js';
import { loadPrices, purchase, refreshEntitlement, billingAvailable, isPro, proPlan, FREE } from '../pro.js';

const REASONS = {
  projects:  `The free plan includes ${FREE.projects} projects. Go Pro for unlimited projects.`,
  counters:  `The free plan includes ${FREE.counters} extra counter per project.`,
  reminders: `The free plan includes ${FREE.reminders} reminder per project.`,
  feature:   'This feature is part of Loopkeeper Pro.',
  patterns:  'Pro unlocks every pattern in the library, including all granny squares.'
};

const PERKS = [
  ['projects', 'Unlimited projects', 'Keep every work in progress, finished piece and idea'],
  ['sort', 'Unlimited counters & reminders', 'Repeats, linked counters and row alerts for complex patterns'],
  ['note', 'Unlimited PDF patterns', 'Add every pattern you own and pin a chart key while you work'],
  ['stash', 'Full stash & all calculators', 'Track every skein, plus gauge, increase/decrease, substitution and palette tools'],
  ['stats', 'Full stats & history', 'Your crafting history, streaks and progress over time']
];

export async function renderPaywall(root, reason) {
  if (isPro()) {
    root.innerHTML = `<div class="page"><div class="empty">
      <div class="soon-ic">${icon('star')}</div><h2>You’re on Loopkeeper Pro</h2>
      <p>${proPlan() === 'preview' ? 'Preview mode is on for testing.' : 'Thank you for supporting an independent app.'}</p>
      ${proPlan() === 'pro_monthly' || proPlan() === 'pro_yearly' ? '<a class="btn btn-primary" href="https://play.google.com/store/account/subscriptions?package=com.ravenmoorlabs.loopkeeper">Manage subscription</a>' : ''}
      <a class="btn btn-ghost" href="#/home">Back to app</a></div></div>`;
    return;
  }
  const plans = await loadPrices();
  let sel = 'pro_yearly';
  // Deneme yalnızca Google kullanıcının hak kazandığını söylediyse (ya da bilinmiyorsa) gösterilir
  const trialOK = () => plans.find(x => x.sku === 'pro_yearly')?.trial !== false;
  const ctaText = sku => sku === 'pro_yearly' ? (trialOK() ? 'Start 7-day free trial' : 'Subscribe yearly') : sku === 'pro_monthly' ? 'Subscribe monthly' : 'Buy lifetime access';
  const fine = sku => {
    const p = plans.find(x => x.sku === sku);
    if (sku === 'pro_yearly' && !trialOK()) return `${p.price} per year. Renews automatically every year until you cancel in Google Play.`;
    return sku === 'pro_yearly' ? `Free for 7 days for new subscribers, then ${p.price} per year. Renews automatically every year until you cancel in Google Play. Cancel before the trial ends and you won’t be charged.`
      : sku === 'pro_monthly' ? `${p.price} per month. Renews automatically until you cancel in Google Play.`
      : `${p.price} once. No subscription — Pro is yours to keep.`;
  };

  root.innerHTML = `
  <div class="paywall">
    <div class="pw-hero">
      <img src="img/pro-kedi.webp" srcset="img/pro-kedi-s.webp 672w, img/pro-kedi.webp 1344w" sizes="100vw" alt="" decoding="async">
      <a class="icon-btn on-photo pw-close" href="#/home" aria-label="Close">${icon('close')}</a>
    </div>
    <div class="page pw-body">
      <span class="pw-badge">${icon('star')}Loopkeeper Pro</span>
      <h1>Make room for every project</h1>
      ${reason && REASONS[reason] ? `<p class="pw-reason">${esc(REASONS[reason])}</p>` : ''}
      <ul class="perks">${PERKS.map(([ic, t, d]) => `<li><span class="perk-ic">${icon(ic)}</span><span><b>${t}</b><br><span class="tiny">${d}</span></span></li>`).join('')}</ul>

      <div class="plans" role="radiogroup" aria-label="Choose a plan">${plans.map(p => `
        <button class="plan ${p.sku === sel ? 'on' : ''}" role="radio" aria-checked="${p.sku === sel}" data-sku="${p.sku}">
          ${p.best ? '<span class="plan-tag">Best value</span>' : ''}
          <span class="plan-radio"></span>
          <span class="grow"><b>${p.label}</b><br><span class="tiny">${p.monthly || p.note}</span></span>
          <span class="plan-price"><b>${esc(p.price)}</b><span class="tiny">${p.per}</span></span>
        </button>`).join('')}
      </div>

      <button class="btn btn-accent btn-block pw-cta" id="buy">${ctaText(sel)}</button>
      <p class="tiny pw-fine" id="fine">${fine(sel)}</p>
      <p class="tiny pw-fine pw-free">Without Pro you can still use up to 3 projects, 1 PDF pattern and 5 yarns, with the row counter, timer and basic tools.</p>
      <div class="pw-links">
        <button class="link" id="restore">Restore purchases</button>
        <a class="link" href="terms.html">Terms</a>
        <a class="link" href="privacy.html">Privacy</a>
      </div>
    </div>
  </div>`;

  $('.plans', root).onclick = e => {
    const b = e.target.closest('[data-sku]'); if (!b) return;
    sel = b.dataset.sku;
    $$('.plan', root).forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
    $('#buy', root).textContent = ctaText(sel);
    $('#fine', root).textContent = fine(sel);
  };

  $('#buy', root).onclick = async () => {
    if (!(await billingAvailable())) { toast('Purchases work in the Google Play version of Loopkeeper'); return; }
    $('#buy', root).disabled = true;
    const r = await purchase(sel);
    $('#buy', root).disabled = false;
    if (r.ok) { toast('Welcome to Loopkeeper Pro!'); location.hash = '#/home'; }
    else if (r.reason === 'unreachable') toast('Couldn’t reach Google Play. Close Loopkeeper, open it again and try once more.');
    else if (r.reason !== 'cancelled') toast('The purchase didn’t go through. Please try again.');
  };

  $('#restore', root).onclick = async () => {
    if (!(await billingAvailable())) { toast('Open the Google Play version to restore purchases'); return; }
    const pro = await refreshEntitlement();
    toast(pro ? 'Pro restored' : 'No previous purchase found on this Google account');
    if (pro) location.hash = '#/home';
  };
}
