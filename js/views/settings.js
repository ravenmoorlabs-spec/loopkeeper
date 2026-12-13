// EKRAN: Ayarlar — görünüm, sayaç tercihleri, yedekleme/geri yükleme, hakkında.
import { allProjects, putProject, deleteProject, allPhotos, putPhotoRaw, allFiles, putFile, allYarns, putYarn, deleteYarnRaw, prefs, persistent } from '../db.js';
import { icon } from '../icons.js';
import { esc, $, $$, toast, confirmSheet } from '../ui.js';
import { isPro, proPlan, PLANS } from '../pro.js';

export const VERSION = '0.9.1';

// Temayı uygular: 'system' | 'light' | 'dark'
export function applyTheme(t = prefs.get('theme', 'system')) {
  const root = document.documentElement;
  if (t === 'system') delete root.dataset.theme; else root.dataset.theme = t;
}

const blobToData = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
const dataToBlob = async d => (await fetch(d)).blob();

export async function renderSettings(root) {
  const theme = prefs.get('theme', 'system');
  const projects = await allProjects();
  const samples = projects.filter(p => (p.tags || []).includes('sample'));

  root.innerHTML = `
  <div class="page settings">
    <header class="page-head">
      <a class="icon-btn" href="#/home" aria-label="Back">${icon('back')}</a>
      <h1 class="h-sm grow">Settings</h1>
    </header>

    ${isPro() ? `
    <div class="card set-card pro-on">
      <div class="set-row">${icon('star')}<span class="grow"><b>Loopkeeper Pro</b><br><span class="tiny">${proPlan() === 'preview' ? 'Preview mode (for testing)' : (PLANS.find(p => p.sku === proPlan())?.label || 'Active') + ' plan · active'}</span></span></div>
      ${proPlan() !== 'preview' ? `<a class="set-row link-row" href="https://play.google.com/store/account/subscriptions">${icon('settings')}<span class="grow"><b>Manage subscription</b><br><span class="tiny">Change or cancel in Google Play</span></span>${icon('chev', 'class="ic-more"')}</a>` : ''}
    </div>` : `
    <a class="pro-card" href="#/pro">
      <span class="pro-card-ic">${icon('star')}</span>
      <span class="grow"><b>Upgrade to Loopkeeper Pro</b><br><span>Unlimited projects, pattern reader, stash and more</span></span>${icon('chev', 'class="ic-more"')}
    </a>`}

    <h2 class="set-h">Appearance</h2>
    <div class="card set-card">
      <div class="set-row">${icon('moon')}<span class="grow"><b>Theme</b></span></div>
      <div class="seg" id="theme">${[['system', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(([k, l]) =>
        `<button data-v="${k}" class="${theme === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    </div>

    <div class="card set-card" style="margin-top:10px">
      <div class="set-row">${icon('sort')}<span class="grow"><b>Units</b><br><span class="tiny">For yarn lengths and tools</span></span></div>
      <div class="seg" id="units">${[['metric', 'Metric (m, cm)'], ['imperial', 'Imperial (yd, in)']].map(([k, l]) =>
        `<button data-v="${k}" class="${prefs.get('units', 'metric') === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    </div>

    <h2 class="set-h">Counting</h2>
    <div class="card set-card">
      <label class="set-row toggle">${icon('vibrate')}<span class="grow"><b>Vibration</b><br><span class="tiny">Buzz on every row, stronger on reminders</span></span>
        <input type="checkbox" id="haptics" ${prefs.get('haptics', true) ? 'checked' : ''}><i></i></label>
      <label class="set-row toggle">${icon('screen')}<span class="grow"><b>Keep screen on</b><br><span class="tiny">While a project is open</span></span>
        <input type="checkbox" id="awake" ${prefs.get('keepAwake', true) ? 'checked' : ''}><i></i></label>
    </div>

    <h2 class="set-h">Your data</h2>
    <div class="card set-card">
      <p class="tiny set-p">${persistent ? 'Everything is stored privately on this device. Make a backup before changing phones.' : 'Storage is not available in this browser, so changes will not be kept.'}</p>
      <button class="set-row link-row" id="export">${icon('download')}<span class="grow"><b>Export backup</b><br><span class="tiny">${projects.length} project${projects.length === 1 ? '' : 's'}, with photos and patterns, as one file${isPro() ? '' : ' · Pro'}</span></span>${icon('chev', 'class="ic-more"')}</button>
      <label class="set-row link-row">${icon('upload')}<span class="grow"><b>Restore from backup</b><br><span class="tiny">Adds projects from a Loopkeeper backup file</span></span>${icon('chev', 'class="ic-more"')}
        <input type="file" accept=".json,application/json" id="import" class="sr"></label>
      ${samples.length ? `<button class="set-row link-row" id="rmSamples">${icon('trash')}<span class="grow"><b>Remove sample projects</b><br><span class="tiny">${samples.length} sample${samples.length === 1 ? '' : 's'} to clear away</span></span>${icon('chev', 'class="ic-more"')}</button>` : ''}
    </div>

    <h2 class="set-h">About</h2>
    <div class="card set-card">
      <a class="set-row link-row" href="privacy.html">${icon('shield')}<span class="grow"><b>Privacy policy</b><br><span class="tiny">No accounts, no tracking, no ads</span></span>${icon('chev', 'class="ic-more"')}</a>
      <div class="set-row">${icon('mail')}<span class="grow"><b>Contact</b><br><span class="tiny">ravenmoorlabs@gmail.com</span></span></div>
      <button class="set-row" id="ver">${icon('info')}<span class="grow"><b>Loopkeeper ${VERSION}</b><br><span class="tiny">Made by Ravenmoor Labs</span></span></button>
    </div>
    <button class="btn btn-ghost btn-block" id="replay" style="margin-top:8px">Show welcome screens again</button>
  </div>`;

  $('#theme', root).onclick = e => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    prefs.set('theme', b.dataset.v); applyTheme(b.dataset.v);
    $$('#theme button', root).forEach(x => x.classList.toggle('on', x === b));
  };
  $('#units', root).onclick = e => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    prefs.set('units', b.dataset.v); $$('#units button', root).forEach(x => x.classList.toggle('on', x === b));
  };
  $('#haptics', root).onchange = e => prefs.set('haptics', e.target.checked);
  $('#awake', root).onchange = e => prefs.set('keepAwake', e.target.checked);
  // Gizli test anahtarı: sürüm satırına 7 kez dokununca Pro önizlemesi açılır/kapanır
  let taps = 0;
  $('#ver', root).onclick = () => {
    if (++taps < 7) return;
    taps = 0; const on = !prefs.get('proPreview', false); prefs.set('proPreview', on);
    toast(on ? 'Pro preview on' : 'Pro preview off'); renderSettings(root);
  };
  $('#replay', root).onclick = () => { prefs.set('onboarded', false); location.hash = '#/welcome'; };

  // Yedek al: tüm projeler ve fotoğraflar tek bir JSON dosyasına
  $('#export', root).onclick = async () => {
    if (!isPro()) { location.hash = '#/pro/backup'; return; }
    toast('Preparing backup…');
    try {
      const photos = await allPhotos();
      const data = {
        app: 'loopkeeper', version: 1, exportedAt: new Date().toISOString(),
        projects: await allProjects(),
        photos: await Promise.all(photos.map(async ph => ({ id: ph.id, projectId: ph.projectId, createdAt: ph.createdAt, blob: await blobToData(ph.blob), thumb: await blobToData(ph.thumb) }))),
        yarns: await allYarns(),
        files: await Promise.all((await allFiles()).map(async f => ({ ...f, blob: await blobToData(f.blob), thumb: f.thumb ? await blobToData(f.thumb) : null })))
      };
      const file = new Blob([JSON.stringify(data)], { type: 'application/json' });
      const a = document.createElement('a');
      const d = new Date();
      a.href = URL.createObjectURL(file);
      a.download = `loopkeeper-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast('Backup saved to your downloads');
    } catch (e) { toast('Could not create the backup'); }
  };

  // Yedekten geri yükle
  $('#import', root).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (data.app !== 'loopkeeper' || !Array.isArray(data.projects)) throw new Error('bad');
      const existing = new Set((await allProjects()).map(p => p.id));
      const clash = data.projects.filter(p => existing.has(p.id)).length;
      const ok = await confirmSheet({ title: `Restore ${data.projects.length} project${data.projects.length === 1 ? '' : 's'}?`,
        text: clash ? `${clash} already on this phone will be replaced with the backup version.` : 'They will be added next to your current projects.', ok: 'Restore' });
      if (!ok) return;
      for (const ph of data.photos || []) await putPhotoRaw({ id: ph.id, projectId: ph.projectId, createdAt: ph.createdAt, blob: await dataToBlob(ph.blob), thumb: await dataToBlob(ph.thumb || ph.blob) });
      for (const f of data.files || []) await putFile({ ...f, blob: await dataToBlob(f.blob), thumb: f.thumb ? await dataToBlob(f.thumb) : null });
      for (const yy of data.yarns || []) await putYarn(yy);
      for (const p of data.projects) await putProject(p);
      toast('Backup restored'); renderSettings(root);
    } catch (err) { toast('That file is not a Loopkeeper backup'); }
    e.target.value = '';
  };

  $('#rmSamples', root)?.addEventListener('click', async () => {
    if (!(await confirmSheet({ title: 'Remove sample projects?', text: 'Only the sample projects are removed. Your own projects stay.', ok: 'Remove', danger: true }))) return;
    for (const p of samples) await deleteProject(p.id);
    for (const yy of await allYarns()) if (yy.sample) await deleteYarnRaw(yy.id);
    toast('Samples removed'); renderSettings(root);
  });
}
