import { maybeTour } from '../tour.js';
// EKRAN: Ayarlar — görünüm, sayaç tercihleri, yedekleme/geri yükleme, hakkında.
import { allProjects, putProject, deleteProject, allPhotos, putPhotoRaw, allFiles, putFile, allYarns, putYarn, deleteYarnRaw, prefs, persistent } from '../db.js';
import { icon } from '../icons.js';
import { esc, $, $$, toast, confirmSheet, sheet, timeAgo } from '../ui.js';
import { isPro, proPlan, PLANS } from '../pro.js';
import { LANGS, lang, td } from '../i18n.js';
import { isNative, N } from '../native.js';
import { PLAY_URL } from '../rate.js';
import { knockSupported, knockTest, knockAlive, knockDiag, knockTrace } from '../knock.js';
import { cleanProject, cleanYarn, isDataUrl, IMAGE_TYPES, PATTERN_TYPES, isId, ownerOk } from '../sanitize.js';

export const VERSION = '1.3.2';   // web için yedek; uygulamada gerçek sürüm telefondan okunur
export const WEB_BUILD = 152;   // sw.js'teki önbellek numarasıyla aynı tut: telefonda hangi güncellemenin yüklü olduğunu gösterir

// Temayı uygular: 'system' | 'light' | 'dark'
export function applyTheme(t = prefs.get('theme', 'system')) {
  const root = document.documentElement;
  if (t === 'system') delete root.dataset.theme; else root.dataset.theme = t;
  // Durum çubuğu rengi seçilen temaya uysun
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => {
    const own = m.media.includes('dark') ? '#1a1315' : '#faf6f3';
    m.content = t === 'dark' ? '#1a1315' : t === 'light' ? '#faf6f3' : own;
  });
  document.dispatchEvent(new CustomEvent('lks-theme', { detail: t }));
}

const blobToData = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
// Sadece doğrulanmış "data:" adreslerini dosyaya çevirir; internete asla istek atmaz
function dataToBlob(d) {
  const i = d.indexOf(',');
  const type = d.slice(5, d.indexOf(';'));
  const bin = atob(d.slice(i + 1));
  const bytes = new Uint8Array(bin.length);
  for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
  return new Blob([bytes], { type });
}
const MAX_BACKUP = 400 * 1024 * 1024;

// Yedek dosyasını oluştur: tüm projeler, fotoğraflar, kalıplar ve iplikler tek dosyada
async function backupBlob() {
  const photos = await allPhotos();
  const data = {
    app: 'loopkeeper', version: 1, exportedAt: new Date().toISOString(),
    projects: await allProjects(),
    photos: await Promise.all(photos.map(async ph => ({ id: ph.id, projectId: ph.projectId, createdAt: ph.createdAt, blob: await blobToData(ph.blob), thumb: await blobToData(ph.thumb) }))),
    yarns: await allYarns(),
    shop: prefs.get('shop', []),
    people: prefs.get('people', []),
    files: await Promise.all((await allFiles()).map(async f => ({ ...f, blob: await blobToData(f.blob), thumb: f.thumb ? await blobToData(f.thumb) : null })))
  };
  return JSON.stringify(data);
}
// to: 'share' → paylaşım menüsü (Drive vb.), 'save' → indirilenler.
// Yedek yalnızca dosya gerçekten kaydedildiğinde ya da paylaşım menüsünden bir uygulama seçildiğinde "alındı" sayılır.
const done = msg => { prefs.set('last-backup', Date.now()); toast(msg); return true; };
export async function exportBackup(to = 'save') {
  toast('Preparing backup…');
  let json;
  try { json = await backupBlob(); } catch (e) { toast('Could not create the backup'); return false; }
  const d = new Date();
  const base = `loopkeeper-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const blob = new Blob([json], { type: 'text/plain' });
  if (to === 'share') {
    // Android paylaşım menüsü .json kabul etmiyor; içerik aynı, uzantı .txt (geri yüklemede sorun olmaz)
    if (isNative && N) {
      let r;
      try { r = await N.shareFiles({ files: [{ name: base + '.txt', type: 'text/plain', data: await toB64(blob) }], title: td('Loopkeeper backup') }); }
      catch (e) { toast('Could not open the share menu'); return false; }
      if (r && r.chosen === false) { toast('Backup not sent'); return false; }
      if (r && r.chosen === true) return done('Backup sent');
      // Eski uygulama sürümü sonucu bildirmiyor: kullanıcıya sor
      const ok = await confirmSheet({ title: 'Did you save the backup?', text: 'Tap Yes if you sent it to Google Drive or another app.', ok: 'Yes', cancel: 'No' });
      return ok ? done('Backup sent') : false;
    }
    const file = new File([blob], base + '.txt', { type: 'text/plain' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: td('Loopkeeper backup') }); return done('Backup sent'); }
      catch (e) { if (e.name === 'AbortError') { toast('Backup not sent'); return false; } }
    }
  }
  if (isNative && N) {
    try { await N.saveFile({ name: base + '.json', mime: 'application/json', data: await toB64(blob) }); }
    catch (e) { toast('Could not save the backup to this phone'); return false; }
    return done('Backup saved to your downloads');
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = base + '.json';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return done('Backup saved to your downloads');
}
const toB64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); });

export async function renderSettings(root) {
  const theme = prefs.get('theme', 'system');
  const projects = await allProjects();
  const samples = projects.filter(p => p.sample);

  root.innerHTML = `
  <div class="page settings">
    <header class="page-head">
      <a class="icon-btn" href="#/home" aria-label="Back">${icon('back')}</a>
      <h1 class="h-sm grow">Settings</h1>
    </header>

    ${isPro() ? `
    <div class="card set-card pro-on">
      <div class="set-row">${icon('star')}<span class="grow"><b>Loopkeeper Pro</b><br><span class="tiny">${proPlan() === 'preview' ? 'Preview mode (for testing)' : ({ pro_yearly: 'Yearly plan · active', pro_monthly: 'Monthly plan · active', pro_lifetime: 'Lifetime plan · active' }[proPlan()] || 'Active')}</span></span></div>
      ${proPlan() === 'pro_yearly' || proPlan() === 'pro_monthly' ? `<a class="set-row link-row" href="https://play.google.com/store/account/subscriptions?package=com.ravenmoorlabs.loopkeeper">${icon('settings')}<span class="grow"><b>Manage subscription</b><br><span class="tiny">Change or cancel in Google Play</span></span>${icon('chev', 'class="ic-more"')}</a>` : ''}
    </div>` : `
    <a class="pro-card" href="#/pro">
      <span class="pro-card-ic">${icon('star')}</span>
      <span class="grow"><b>Upgrade to Loopkeeper Pro</b><br><span>Unlimited projects, pattern reader, stash and more</span></span>${icon('chev', 'class="ic-more"')}
    </a>`}

    <h2 class="set-h">Appearance</h2>
    <button class="card set-card set-row link-row" id="langBtn" style="margin-bottom:10px">${icon('globe')}<span class="grow"><b>Language</b><br><span class="tiny" translate="no">${prefs.get('lang', 'auto') === 'auto' ? '' : esc(LANGS.find(l => l[0] === lang())?.[1] || '')}</span>${prefs.get('lang', 'auto') === 'auto' ? `<span class="tiny">Automatic (device language)</span>` : ''}</span>${icon('chev', 'class="ic-more"')}</button>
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
      <button class="set-row link-row" id="goalRow">${icon('flame')}<span class="grow"><b>Daily goal and reminder</b><br><span class="tiny">Rows per day and a gentle nudge</span></span>${icon('chev', 'class="ic-more"')}</button>
      <label class="set-row toggle">${icon('vibrate')}<span class="grow"><b>Vibration</b><br><span class="tiny">Buzz on every row, stronger on reminders</span></span>
        <input type="checkbox" id="haptics" ${prefs.get('haptics', true) ? 'checked' : ''}><i></i></label>
      <label class="set-row toggle">${icon('screen')}<span class="grow"><b>Keep screen on</b><br><span class="tiny">While a project is open</span></span>
        <input type="checkbox" id="awake" ${prefs.get('keepAwake', true) ? 'checked' : ''}><i></i></label>
      ${knockSupported() ? `
      <label class="set-row toggle">${icon('knock')}<span class="grow"><b>Knock to count</b><br><span class="tiny">Knock twice on the table or on the phone to add a row${isPro() ? '' : '<i> · Pro</i>'}</span></span>
        <input type="checkbox" id="knock" ${prefs.get('knock', false) && isPro() ? 'checked' : ''}><i></i></label>
      <div class="knock-box" id="knockBox" ${prefs.get('knock', false) && isPro() ? '' : 'hidden'}>
        <div class="seg" id="knockSens">${[['high', 'Light knocks'], ['mid', 'Normal'], ['low', 'Firm knocks']].map(([v, l]) => `<button data-v="${v}" class="${prefs.get('knockSens', 'mid') === v ? 'on' : ''}">${l}</button>`).join('')}</div>
        <div class="knock-pad" id="knockPad">${icon('knock')}<b>Try it: put the phone down and knock twice next to it</b><span class="tiny" id="knockN"></span><button type="button" class="tiny" id="knockDg" dir="ltr" style="opacity:.6;background:none;border:0;color:inherit;padding:6px;font:inherit"></button></div>
      </div>` : ''}
      ${isNative ? `
      <label class="set-row toggle">${icon('plus')}<span class="grow"><b>Count with volume buttons</b><br><span class="tiny">Volume up adds a row, volume down undoes it, while counting</span></span>
        <input type="checkbox" id="volKeys" ${prefs.get('volumeKeys', true) ? 'checked' : ''}><i></i></label>
      <label class="set-row toggle">${icon('bell')}<span class="grow"><b>Row counter in notifications</b><br><span class="tiny">Add rows from the notification and lock screen</span></span>
        <input type="checkbox" id="notifCounter"><i></i></label>
      <p class="tiny set-p">Home screen widget: touch and hold your home screen, choose Widgets and add Loopkeeper.</p>` : ''}
    </div>

    <h2 class="set-h">Your data</h2>
    <div class="card set-card">
      <p class="tiny set-p">${persistent ? 'Everything is stored privately on this device. Make a backup before changing phones.' : 'Storage is not available in this browser, so changes will not be kept.'}</p>
      <button class="set-row link-row" id="export">${icon('download')}<span class="grow"><b>Export backup</b><br><span class="tiny">${projects.length} project${projects.length === 1 ? '' : 's'}, with photos and patterns, as one file${prefs.get('last-backup', 0) ? `<br>Last backup: ${timeAgo(prefs.get('last-backup', 0))}` : ''}</span></span>${icon('chev', 'class="ic-more"')}</button>
      <label class="set-row link-row">${icon('upload')}<span class="grow"><b>Restore from backup</b><br><span class="tiny">Adds projects from a Loopkeeper backup file</span></span>${icon('chev', 'class="ic-more"')}
        <input type="file" accept=".json,.txt,application/json,text/plain" id="import" class="sr"></label>
      ${samples.length ? `<button class="set-row link-row" id="rmSamples">${icon('trash')}<span class="grow"><b>Remove sample projects</b><br><span class="tiny">${samples.length} sample${samples.length === 1 ? '' : 's'} to clear away</span></span>${icon('chev', 'class="ic-more"')}</button>` : ''}
    </div>

    <h2 class="set-h">About</h2>
    <div class="card set-card">
      <a class="set-row link-row" href="${PLAY_URL}" target="_blank" rel="noopener">${icon('star')}<span class="grow"><b>Rate Loopkeeper</b><br><span class="tiny">A quick review helps other knitters find us</span></span>${icon('chev', 'class="ic-more"')}</a>
      <a class="set-row link-row" href="privacy.html">${icon('shield')}<span class="grow"><b>Privacy policy</b><br><span class="tiny">No accounts, no tracking, no ads</span></span>${icon('chev', 'class="ic-more"')}</a>
      <div class="set-row">${icon('mail')}<span class="grow"><b>Contact</b><br><span class="tiny">ravenmoorlabs@gmail.com</span></span></div>
      <button class="set-row" id="ver">${icon('info')}<span class="grow"><b id="ver-name">Loopkeeper ${VERSION}</b> <span class="tiny" translate="no">· web ${WEB_BUILD}</span><br><span class="tiny">Made by Ravenmoor Labs</span></span></button>
    </div>
    <button class="btn btn-ghost btn-block" id="replay" style="margin-top:8px">Show welcome screens again</button>
    <button class="btn btn-ghost btn-block" id="replayTour">Show the tour again</button>
  </div>`;

  $('#theme', root).onclick = e => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    prefs.set('theme', b.dataset.v); applyTheme(b.dataset.v);
    $$('#theme button', root).forEach(x => x.classList.toggle('on', x === b));
  };
  $('#langBtn', root).onclick = pickLanguage;
  $('#units', root).onclick = e => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    prefs.set('units', b.dataset.v); $$('#units button', root).forEach(x => x.classList.toggle('on', x === b));
  };
  // Uygulamada gerçek sürüm adını telefondan oku (Capacitor App eklentisi)
  if (isNative) {
    try {
      const A = window.Capacitor?.Plugins?.App;
      A?.getInfo?.().then(i => { const el = $('#ver-name', root); if (el && i?.version) el.textContent = 'Loopkeeper ' + i.version + (i.build ? ` (${i.build})` : ''); }).catch(() => {});
    } catch (e) {}
  }
  $('#goalRow', root).onclick = async () => (await import('../goal.js')).goalSheet();
  $('#haptics', root).onchange = e => prefs.set('haptics', e.target.checked);
  $('#awake', root).onchange = e => prefs.set('keepAwake', e.target.checked);
  maybeTour('settings', root);
  if (knockSupported()) {
    let stopTest = null, heard = 0;
    const startTest = () => {
      stopTest?.(); heard = 0; $('#knockN', root).textContent = '';
      stopTest = knockTest(() => {
        heard++; const pad = $('#knockPad', root); if (!pad) return;
        pad.classList.remove('hit'); void pad.offsetWidth; pad.classList.add('hit');
        $('#knockN', root).textContent = `Knocks heard: ${heard}`;
        if (prefs.get('haptics', true)) try { navigator.vibrate?.(30); } catch (e) {}
      });
      clearInterval(window.__lkDg);
      window.__lkDg = setInterval(() => {
        const el = root.isConnected && $('#knockDg', root); if (!el) { clearInterval(window.__lkDg); return; }
        const d = knockDiag(); el.textContent = `${d.hz} Hz · ${d.max.toFixed(1)} / ${d.thr} · ${d.noise.toFixed(2)}`;
      }, 400);
      setTimeout(() => { if (root.isConnected && !$('#knockBox', root).hidden && !knockAlive()) $('#knockN', root).textContent = 'This phone’s motion sensor isn’t sending data, so knocking can’t work here.'; }, 1800);
    };
    $('#knockDg', root).onclick = async e => {
      e.stopPropagation();
      const t = 'LK-KNOCK ' + JSON.stringify(knockDiag()) + ' ' + knockTrace();
      try { await navigator.clipboard.writeText(t); toast('Copied'); } catch (er) { toast('Copy failed'); }
    };
    const showBox = on => { $('#knockBox', root).hidden = !on; if (on) startTest(); else { stopTest?.(); stopTest = null; } };
    $('#knock', root).onchange = e => {
      if (e.target.checked && !isPro()) { e.target.checked = false; location.hash = '#/pro/feature'; return; }
      prefs.set('knock', e.target.checked); dispatchEvent(new Event('lks-knock-pref')); showBox(e.target.checked);
    };
    $('#knockSens', root).onclick = e => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      prefs.set('knockSens', b.dataset.v); $$('#knockSens button', root).forEach(x => x.classList.toggle('on', x === b));
    };
    if (!$('#knockBox', root).hidden) startTest();
    addEventListener('hashchange', () => { stopTest?.(); stopTest = null; }, { once: true });
  }
  if (isNative) {
    $('#volKeys', root).onchange = e => { prefs.set('volumeKeys', e.target.checked); dispatchEvent(new Event('lks-volume-pref')); };
    N.info().then(i => { const el = $('#notifCounter', root); if (el) el.checked = !!i.notifyOn; }).catch(() => {});
    $('#notifCounter', root).onchange = async e => {
      const r = await N.counterNotify({ on: e.target.checked }).catch(() => ({ on: false }));
      e.target.checked = !!r.on;
      if (r.denied) toast('Allow notifications for Loopkeeper in your phone settings');
    };
  }
  // Geliştirici test anahtarı: SADECE bilgisayardaki test sunucusunda (localhost) çalışır.
  // Yayındaki uygulamada hiçbir şey yapmaz, böylece kimse Pro'yu bedavaya açamaz.
  let taps = 0;
  $('#ver', root).onclick = async () => {
    if (!['localhost', '127.0.0.1'].includes(location.hostname)) {
      // Canlı sürümde 5 dokunuş: ödeme sistemi tanılama bilgisi (yalnızca okur, hiçbir şeyi değiştirmez)
      if (++taps < 5) return; taps = 0;
      const { billingDebug } = await import('../pro.js');
      let info = `${$('#ver-name', root)?.textContent || 'Loopkeeper ' + VERSION} · web ${WEB_BUILD}\n${new Date().toISOString()}\n\n` + JSON.stringify(await billingDebug(), null, 1);
      try { info += '\n\nSplash:\n' + (localStorage.getItem('lk-splash-log') || '-'); } catch (e) {}
      const full = info + '\n\nApp log:\n' + (window.LKLOG ? window.LKLOG.dump() : '-');
      const d = sheet(`<h2 translate="no">Billing diagnostics</h2><pre translate="no" style="white-space:pre-wrap;font-size:11px;max-height:50vh;overflow:auto;user-select:text">${esc(info)}</pre>
        <button class="btn btn-primary btn-block" id="cpAll" translate="no">Copy all (with app log)</button>
        <button class="btn btn-soft btn-block" id="cpTok" translate="no" style="margin-top:8px">Copy purchase tokens</button>`, { label: 'Diagnostics' });
      // Panodaki metni kopyala; izin yoksa eski yöntemle (seçip kopyala) dene
      const copy = async txt => {
        try { await navigator.clipboard.writeText(txt); toast('Copied'); return; } catch (e) {}
        try {
          const ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;left:0;top:0';
          document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove();
          if (ok) { toast('Copied'); return; }
        } catch (e) {}
        $('pre', d.el).textContent = txt; toast('Select the text and copy it');
      };
      $('#cpAll', d.el).onclick = () => copy(full);
      $('#cpTok', d.el).onclick = async () => {
        const { purchaseTokens } = await import('../pro.js');
        copy(JSON.stringify(await purchaseTokens()));
      };
      return;
    }
    if (++taps < 7) return;
    taps = 0; const on = !prefs.get('proPreview', false); prefs.set('proPreview', on);
    toast(on ? 'Pro preview on' : 'Pro preview off'); renderSettings(root);
  };
  $('#replay', root).onclick = () => { prefs.set('onboarded', false); location.hash = '#/welcome'; };
  $('#replayTour', root).onclick = async () => { (await import('../tour.js')).resetTours(); location.hash = '#/home'; };

  // Yedek al: tüm projeler ve fotoğraflar tek bir JSON dosyasına
  $('#export', root).onclick = async () => {
    const s = sheet(`<h2>Export backup</h2>
      <p class="muted">Keep a copy somewhere safe, like Google Drive, so you can restore it on a new phone.</p>
      <button class="menu-item" data-to="share">${icon('share')}<span><b>Send to Google Drive or another app</b><br><span class="tiny">Choose Drive, email or a chat in the share menu</span></span></button>
      <button class="menu-item" data-to="save">${icon('download')}<span><b>Save to this phone</b><br><span class="tiny">Goes to your Downloads folder</span></span></button>`, { label: 'Export backup' });
    s.el.querySelectorAll('[data-to]').forEach(b => b.onclick = async () => { s.close(); await exportBackup(b.dataset.to); renderSettings(root); });
  };

  // Yedekten geri yükle
  $('#import', root).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > MAX_BACKUP) { toast('That file is too large to be a Loopkeeper backup'); e.target.value = ''; return; }
    try {
      const data = JSON.parse(await f.text());
      if (!data || data.app !== 'loopkeeper' || !Array.isArray(data.projects)) throw new Error('bad');
      // Her şeyi temizle ve doğrula; geçersiz kayıtlar atlanır
      // Yedekten gelen her şey kullanıcının kendi verisi sayılır ("örnek" işareti yedekle taşınamaz → ücretsiz sınır aşılamaz)
      data.projects = data.projects.slice(0, 2000).map(cleanProject).filter(Boolean).map(p => ({ ...p, sample: false, patterns: p.patterns.map(m => ({ ...m, sample: false })) }));
      data.yarns = (Array.isArray(data.yarns) ? data.yarns : []).slice(0, 5000).map(cleanYarn).filter(Boolean).map(y => ({ ...y, sample: false }));
      data.photos = (Array.isArray(data.photos) ? data.photos : []).filter(ph => ph && isId(ph.id) && ownerOk(ph.projectId) && isDataUrl(ph.blob, IMAGE_TYPES) && (!ph.thumb || isDataUrl(ph.thumb, IMAGE_TYPES)));
      data.files = (Array.isArray(data.files) ? data.files : []).filter(x => x && isId(x.id) && isId(x.projectId) && ['pdf', 'image'].includes(x.type) && isDataUrl(x.blob, PATTERN_TYPES) && (!x.thumb || isDataUrl(x.thumb, IMAGE_TYPES)));
      const existing = new Set((await allProjects()).map(p => p.id));
      const clash = data.projects.filter(p => existing.has(p.id)).length;
      const ok = await confirmSheet({ title: `Restore ${data.projects.length} project${data.projects.length === 1 ? '' : 's'}?`,
        text: clash ? `${clash} already on this phone will be replaced with the backup version.` : 'They will be added next to your current projects.', ok: 'Restore' });
      if (!ok) return;
      for (const ph of data.photos) await putPhotoRaw({ id: ph.id, projectId: ph.projectId, createdAt: Number(ph.createdAt) || Date.now(), blob: dataToBlob(ph.blob), thumb: dataToBlob(ph.thumb || ph.blob) });
      for (const x of data.files) await putFile({ id: x.id, projectId: x.projectId, type: x.type, name: String(x.name || 'Pattern').slice(0, 60), pages: Math.max(1, Math.min(2000, parseInt(x.pages) || 1)), createdAt: Number(x.createdAt) || Date.now(), blob: dataToBlob(x.blob), thumb: x.thumb ? dataToBlob(x.thumb) : null });
      for (const yy of data.yarns) await putYarn(yy);
      if (Array.isArray(data.shop)) prefs.set('shop', data.shop.filter(x => x && typeof x.text === 'string').slice(0, 300).map(x => ({ id: String(x.id || Date.now()).slice(0, 20), text: x.text.slice(0, 120), done: !!x.done })));
      if (Array.isArray(data.people)) {
        const num = v => { const n = Number(v); return Number.isFinite(n) && n > 0 && n < 1000 ? Math.round(n * 10) / 10 : null; };
        const keep = new Map(prefs.get('people', []).map(x => [x.id, x]));
        for (const x of data.people.slice(0, 100)) {
          if (!x || typeof x !== 'object' || !isId(x.id)) continue;
          const c = { id: x.id, name: String(x.name || '').slice(0, 60), shoe: String(x.shoe || '').slice(0, 10), notes: String(x.notes || '').slice(0, 1000) };
          for (const k of ['head', 'neck', 'chest', 'waist', 'hips', 'arm', 'hand', 'foot', 'height']) c[k] = num(x[k]);
          keep.set(c.id, c);
        }
        prefs.set('people', [...keep.values()].slice(0, 100));
      }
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

// Dil seçici: her dil kendi adıyla listelenir; seçince uygulama yeniden yüklenir
function pickLanguage() {
  const cur = prefs.get('lang', 'auto');
  const s = sheet(`<h2>Language</h2>
    <div class="lang-list">
      <button class="lang-opt ${cur === 'auto' ? 'on' : ''}" data-l="auto"><span class="grow">Automatic (device language)</span>${cur === 'auto' ? icon('check') : ''}</button>
      ${LANGS.map(([c, n]) => `<button class="lang-opt ${cur === c ? 'on' : ''}" data-l="${c}" lang="${c}" translate="no"><span class="grow">${esc(n)}</span>${cur === c ? icon('check') : ''}</button>`).join('')}
    </div>
    <p class="tiny" style="margin-top:12px">Translations are new — tell us if something reads oddly.</p>`, { label: 'Language' });
  s.el.onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; prefs.set('lang', b.dataset.l); try { sessionStorage.setItem('lks-skip-splash', '1'); } catch (x) {} location.reload(); };
}
