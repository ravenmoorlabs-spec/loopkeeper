// EKRAN: Yıl özeti ("Loopkeeper Wrapped"). Yılın sıraları, saatleri, projeleri ve en sevilen proje;
// Instagram hikâyesi boyutunda (1080×1920) paylaşılabilir görsel.
import { allProjects, photoUrl } from '../db.js';
import { icon } from '../icons.js';
import { esc, $, toast } from '../ui.js';
import { td, fmtNum, fmtPct, locale } from '../i18n.js';

// Aralık–ocak arası: ocakta geçen yılı, diğer aylarda bu yılı göster
export const wrappedYear = (d = new Date()) => (d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear());

export function yearStats(projects, Y) {
  const pre = Y + '-';
  const days = new Map(), months = new Array(12).fill(0);
  let rows = 0, ms = 0, knit = 0, crochet = 0, best = null;
  for (const p of projects) {
    let pr = 0;
    for (const [k, e] of Object.entries(p.log || {})) {
      if (!k.startsWith(pre)) continue;
      rows += e.r || 0; ms += e.m || 0; pr += e.r || 0;
      if ((e.r || 0) > 0 || (e.m || 0) > 0) days.set(k, true);
      months[+k.slice(5, 7) - 1] += e.r || 0;
    }
    if (p.craft === 'knit') knit += pr; else crochet += pr;
    if (pr > 0 && (!best || pr > best.rows)) best = { p, rows: pr };
  }
  // yıl içindeki en uzun seri
  const keys = [...days.keys()].sort();
  let longest = 0, run = 0, prev = null;
  for (const k of keys) {
    const d = new Date(k + 'T12:00:00');
    run = prev && (d - prev) / 864e5 < 1.5 ? run + 1 : 1; longest = Math.max(longest, run); prev = d;
  }
  const finished = projects.filter(p => (p.finishDate || '').startsWith(pre)).length;
  const started = projects.filter(p => (p.startDate || '').startsWith(pre) || (!p.startDate && new Date(p.createdAt || 0).getFullYear() === Y)).length;
  const bm = months.indexOf(Math.max(...months));
  return { Y, rows, hours: ms / 36e5, activeDays: days.size, longest, finished, started, best,
    busiestMonth: Math.max(...months) > 0 ? bm : -1, knit, crochet, empty: rows === 0 && ms < 60000 };
}

const monthName = i => new Date(2000, i, 1).toLocaleDateString(locale(), { month: 'long' });
const hrs = h => (h >= 10 ? fmtNum(Math.round(h)) : fmtNum(Math.round(h * 10) / 10));

export async function renderWrapped(root, yearArg) {
  const Y = +yearArg || wrappedYear();
  const projects = (await allProjects()).filter(p => !p.sample);
  const s = yearStats(projects, Y);
  if (s.empty) {
    root.innerHTML = `<div class="page"><header class="page-head"><a class="icon-btn" href="#/stats" aria-label="Back">${icon('back')}</a><div class="grow"><h1>Your ${Y} in yarn</h1></div></header>
      <div class="empty"><p>Not enough crafting yet this year. Count a few rows and come back!</p></div></div>`;
    return;
  }
  const total = s.knit + s.crochet;
  const cover = s.best?.p.coverId ? await photoUrl(s.best.p.coverId, 'thumb') : '';
  root.innerHTML = `
  <div class="page wr">
    <header class="page-head"><a class="icon-btn" href="#/stats" aria-label="Back">${icon('back')}</a><div class="grow"></div></header>
    <section class="wr-card wr-hero"><span class="wr-y">${Y}</span><h1>Your ${Y} in yarn</h1><p>A year of loops, rows and cosy evenings.</p></section>
    <section class="wr-card wr-a"><b class="wr-big">${fmtNum(s.rows)}</b><span>rows this year</span>
      <b class="wr-mid">${hrs(s.hours)}</b><span>hours of crafting</span></section>
    <section class="wr-card wr-b"><b class="wr-big">${fmtNum(s.activeDays)}</b><span>days with yarn in hand</span>
      ${s.longest > 1 ? `<p class="wr-note">Longest streak: ${s.longest} days</p>` : ''}</section>
    <section class="wr-card wr-c"><div class="wr-two"><div><b class="wr-mid">${s.finished}</b><span>projects finished</span></div><div><b class="wr-mid">${s.started}</b><span>projects started</span></div></div></section>
    ${s.best ? `<section class="wr-card wr-d">${cover ? `<img class="wr-img" src="${cover}" alt="">` : ''}<span>Your favourite project</span><b class="wr-name" translate="no">${esc(s.best.p.name)}</b><p class="wr-note">${fmtNum(s.best.rows)} rows this year</p></section>` : ''}
    ${s.busiestMonth >= 0 ? `<section class="wr-card wr-e"><span>Your busiest month</span><b class="wr-mid wr-cap" translate="no">${esc(monthName(s.busiestMonth))}</b></section>` : ''}
    ${total ? `<section class="wr-card wr-f"><span>Knitting or crochet?</span>
      <div class="wr-bar"><i style="flex:${s.knit || 0.0001}"></i><i style="flex:${s.crochet || 0.0001}"></i></div>
      <div class="wr-two"><div><b>${fmtPct(Math.round(s.knit / total * 100))}</b><span>Knitting</span></div><div><b>${fmtPct(Math.round(s.crochet / total * 100))}</b><span>Crochet</span></div></div></section>` : ''}
    <button class="btn btn-primary btn-block" id="wrShare">${icon('share')}Share my year</button>
  </div>`;
  $('#wrShare', root).onclick = () => shareYear(s);
}

// Hikâye görseli
async function shareYear(s) {
  toast(td('Preparing your card…'));
  await document.fonts?.ready;
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), F = 'Inter, system-ui, "Noto Sans", sans-serif';
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#f08a74'); g.addColorStop(.55, '#c2563f'); g.addColorStop(1, '#5b2a3a');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalAlpha = .12; x.fillStyle = '#fff';
  for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(W * ((i * 37) % 100) / 100, H * ((i * 53) % 100) / 100, 120 + (i * 41) % 160, 0, 7); x.fill(); }
  x.globalAlpha = 1; x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
  const fit = (t, size, weight, maxW) => { let f = size; do { x.font = `${weight} ${f}px ${F}`; } while (x.measureText(t).width > maxW && (f -= 4) > 20); };
  fit(String(s.Y), 220, 800, W - 160); x.globalAlpha = .9; x.fillText(String(s.Y), 80, 300); x.globalAlpha = 1;
  const title = td(`Your ${s.Y} in yarn`); fit(title, 72, 800, W - 160); x.fillText(title, 80, 410);
  const items = [
    [fmtNum(s.rows), td('rows this year')], [hrs(s.hours), td('hours of crafting')],
    [fmtNum(s.activeDays), td('days with yarn in hand')], [String(s.finished), td('projects finished')]
  ];
  items.forEach(([v, k], i) => {
    const y = 620 + i * 250;
    fit(v, 140, 800, W - 160); x.fillText(v, 80, y);
    fit(k, 44, 600, W - 160); x.globalAlpha = .85; x.fillText(k, 80, y + 64); x.globalAlpha = 1;
  });
  if (s.best) {
    fit(td('Your favourite project'), 40, 600, W - 160); x.globalAlpha = .85; x.fillText(td('Your favourite project'), 80, 1660); x.globalAlpha = 1;
    fit(s.best.p.name, 60, 800, W - 160); x.fillText(s.best.p.name, 80, 1730);
  }
  const logo = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'icon-192.png'; });
  if (logo) x.drawImage(logo, 80, H - 140, 72, 72);
  x.font = `700 38px ${F}`; x.fillText(td('Made with Loopkeeper'), 172, H - 92);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .92));
  const file = new File([blob], `Loopkeeper ${s.Y}.jpg`, { type: 'image/jpeg' });
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: `Loopkeeper ${s.Y}` }); return; } }
  catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.append(a); a.click(); a.remove();
  toast(td('Card saved to your downloads'));
}
