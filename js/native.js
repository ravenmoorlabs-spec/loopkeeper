// ANDROID UYGULAMASI KÖPRÜSÜ
// Uygulama Play Store'daki Android sürümünde açıldığında (Capacitor), tarayıcıda olmayan özellikleri
// telefonun kendi (native) özellikleriyle tamamlar. Tarayıcıda bu dosya hiçbir şey yapmaz.
//  - Google Play ödemeleri, ses tanıma, ekranı açık tutma, dosya kaydetme ve paylaşma
//  - Ses tuşlarıyla sayma, ana ekran widget'ı ve bildirimde sayaç
//  - Başka uygulamalardan "Paylaş" ile gelen PDF, fotoğraf ve bağlantılar
const C = window.Capacitor;
export const isNative = !!(C && typeof C.isNativePlatform === 'function' && C.isNativePlatform());
export const N = isNative ? (C.Plugins?.Loopkeeper || C.registerPlugin?.('Loopkeeper')) : null;

const b64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); });
const fromB64 = (data, type) => { const bin = atob(data); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type }); };
const pref = (k, d) => { try { const v = localStorage.getItem('lks-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };

if (isNative && N) {
  document.documentElement.classList.add('native');

  /* ---------- Ekranı açık tut (Wake Lock) ---------- */
  try {
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: {
      async request() {
        await N.keepAwake({ on: true });
        const ls = []; let done = false;
        return { released: false, addEventListener: (t, f) => ls.push(f), removeEventListener() {},
          async release() { if (done) return; done = true; this.released = true; await N.keepAwake({ on: false }); ls.forEach(f => { try { f(); } catch (e) {} }); } };
      }
    } });
  } catch (e) {}

  /* ---------- Ses tanıma (sesli sayma) ---------- */
  // Android'in WebView'ında tarayıcının ses tanıması çalışmaz: her zaman telefonun kendi servisini kullan
  {
    let current = null;
    N.addListener('speechResult', ({ alts }) => {
      const r = current; if (!r?.onresult) return;
      const res = Object.assign((alts || []).map(t => ({ transcript: t, confidence: 1 })), { isFinal: true });
      r.onresult({ resultIndex: 0, results: [res] });
    });
    N.addListener('speechError', ({ error }) => current?.onerror?.({ error }));
    N.addListener('speechEnd', () => { const r = current; current = null; r?.onend?.(); });
    window.SpeechRecognition = window.webkitSpeechRecognition = class {
      constructor() { this.lang = 'en-US'; this.continuous = false; this.interimResults = false; this.maxAlternatives = 3; }
      start() {
        current = this;
        N.speechStart({ lang: this.lang, max: this.maxAlternatives || 3 }).catch(e => {
          const r = current; current = null;
          r?.onerror?.({ error: /not-allowed/.test(String(e?.code || e?.message)) ? 'not-allowed' : 'error' }); r?.onend?.();
        });
      }
      stop() { N.speechStop(); }
      abort() { N.speechStop(); }
    };
  }

  /* ---------- Paylaşma ve dosya kaydetme ---------- */
  navigator.canShare = d => !!(d && (d.files?.length || d.text || d.url));
  navigator.share = async d => {
    const files = await Promise.all((d.files || []).map(async f => ({ name: f.name, type: f.type || 'application/octet-stream', data: await b64(f) })));
    if (!files.length) {
      const text = [d.text, d.url].filter(Boolean).join('\n');
      files.push({ name: 'share.txt', type: 'text/plain', data: await b64(new Blob([text], { type: 'text/plain' })) });
    }
    await N.shareFiles({ files, title: d.title || '' });
  };
  // <a download> ile indirmeler → telefonun İndirilenler klasörü
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.hasAttribute('download') && /^(blob|data):/.test(this.href)) {
      const name = this.getAttribute('download') || 'file';
      fetch(this.href).then(r => r.blob()).then(async blob => N.saveFile({ name, mime: blob.type || 'application/octet-stream', data: await b64(blob) })).catch(() => {});
      return;
    }
    return click.call(this);
  };

  /* ---------- Google Play ödemeleri ---------- */
  // pro.js tarayıcıdaki "Digital Goods API" ve "PaymentRequest" ile yazıldı; burada aynı arayüzü native ödemeyle sağlıyoruz
  window.getDigitalGoodsService = async () => ({
    async getDetails(ids) { const { items } = await N.billingDetails({ ids }); return (items || []).filter(x => ids.includes(x.itemId)); },
    async listPurchases() {
      const { items } = await N.billingPurchases();
      // Telefonda zaten onaylananları "onaylandı" listesine ekle (sunucuya tekrar gönderilmesin)
      try {
        const acked = pref('acked', []);
        const add = (items || []).filter(x => x.acknowledged && !acked.includes(x.purchaseToken)).map(x => x.purchaseToken);
        if (add.length) localStorage.setItem('lks-acked', JSON.stringify([...acked, ...add].slice(-20)));
      } catch (e) {}
      return items || [];
    }
  });
  window.PaymentRequest = class {
    constructor(methods) { this.sku = methods?.[0]?.data?.sku; }
    async show() {
      try {
        const r = await N.billingPurchase({ sku: this.sku });
        return { details: { purchaseToken: r.purchaseToken || '' }, complete: async () => {} };
      } catch (e) {
        const code = String(e?.code || '');
        const err = new Error(e?.message || code); err.name = code === 'cancelled' ? 'AbortError' : 'Error';
        throw err;
      }
    }
  };

  /* ---------- Tema: durum çubuğu ---------- */
  const syncTheme = () => {
    const t = document.documentElement.dataset.theme;
    const dark = t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    N.setTheme({ dark, bg: dark ? '#1a1315' : '#faf6f3' }).catch(() => {});
  };
  document.addEventListener('lks-theme', () => setTimeout(syncTheme));
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', syncTheme);
  setTimeout(syncTheme, 0);

  /* ---------- Ses tuşlarıyla sayma ---------- */
  const COUNT_SCREENS = '#plus, #stNext, .focus';
  let volOn = null;
  const checkVol = () => {
    const on = pref('volumeKeys', true) && document.visibilityState === 'visible' && !!document.querySelector(COUNT_SCREENS);
    if (on !== volOn) { volOn = on; N.setVolumeKeys({ enabled: on }).catch(() => {}); }
  };
  new MutationObserver(() => { clearTimeout(checkVol.t); checkVol.t = setTimeout(checkVol, 120); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('visibilitychange', checkVol);
  addEventListener('lks-volume-pref', checkVol);
  N.addListener('volume', ({ dir }) => {
    const key = dir > 0 ? 'AudioVolumeUp' : 'AudioVolumeDown';
    document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  });
}

/* ---------- Widget ve bildirimdeki sayaç ---------- */
let currentId = null;
export async function pushCounter(p) {
  if (!N) return;
  const { td } = await import('./i18n.js');
  const labels = { rowLabel: td('Row'), emptyLabel: td('Open Loopkeeper to start counting'), channel: td('Row counter'), hideLabel: td('Hide'), offLabel: td('Turn off') };
  if (!p || p.status === 'done' || p.sample && !p.lastWorkedAt) {
    if (p && p.id === currentId) { currentId = null; await N.counterUpdate({ id: '', ...labels }); }
    return;
  }
  currentId = p.id;
  const rows = p.counter?.rows || 0;
  await N.counterUpdate({ id: p.id, name: p.sample ? td(p.name) : p.name, rows, goal: p.counter?.goal || 0, ...labels, ...(await counterInfo(p, rows)) });
}

// Widget ve bildirimde gösterilen ek bilgiler: bugünkü sıralar, sıradaki hatırlatmalar, bitiş tahmini
async function counterInfo(p, rows) {
  try {
    const [{ t, td, locale }, { dayKey, forecast }, { nextAfter, normalize }] = await Promise.all([import('./i18n.js'), import('./stats.js'), import('./counters.js')]);
    normalize(p);
    const key = dayKey();
    const marks = [];
    let r = rows;
    for (let i = 0; i < 20; i++) {
      const n = nextAfter(p, r);
      if (!n || n.row > rows + 500) break;
      marks.push({ row: n.row, text: n.r.text || td('Reminder') });
      r = n.row;
    }
    let finish = '';
    const f = forecast(p);
    const day = d => d.toLocaleDateString(locale(), { month: 'short', day: 'numeric' });
    if (f?.finish) finish = t('At your pace you’ll finish around {x}.', { x: day(f.finish) });
    else if (f?.perDay) finish = t('To finish by {x}: about {a} rows a day.', { x: day(f.due), a: f.perDay });
    return { todayKey: key, todayRows: p.log?.[key]?.r || 0, todayLabel: td('Today'), rowsWord: td('rows'),
      nextFmt: t('Next: {x} · row {a}'), marks: JSON.stringify(marks), finish };
  } catch (e) { return {}; }
}

// Widget/bildirimde basılan +1/−1'leri projeye işle (hatırlatmalar, bağlı sayaçlar ve istatistikler de güncellenir)
let applying = false;
async function applyPending() {
  if (!N || applying) return;
  applying = true;
  try {
    const { id, delta } = await N.counterTakePending();
    if (id && delta) {
      const [{ getProject, putProject }, { advanceRows }] = await Promise.all([import('./db.js'), import('./rows.js')]);
      const p = await getProject(id);
      if (p) {
        for (let i = 0; i < Math.abs(delta); i++) advanceRows(p, Math.sign(delta));
        await putProject(p);
        if (/^#\/(home|project\/)/.test(location.hash || '#/home') && !document.querySelector('.scrim, .tour')) dispatchEvent(new HashChangeEvent('hashchange'));
      }
    }
  } catch (e) {} finally { applying = false; }
}

// "Paylaş" ile gelenleri, servis çalışanının (sw.js) kullandığı yere koy ve paylaşım ekranını aç
async function takeShared() {
  if (!N) return;
  try {
    const { item } = await N.takeShared();
    if (!item) return;
    const c = await caches.open('lk-share');
    for (const k of await c.keys()) await c.delete(k);
    const base = new URL('./', location.href).href;
    const meta = { title: item.title || '', text: item.text || '', url: '', files: [], at: Date.now() };
    (item.files || []).forEach((f, i) => meta.files.push(base + '__share/' + i));
    await Promise.all((item.files || []).map((f, i) => c.put(base + '__share/' + i,
      new Response(fromB64(f.data, f.type), { headers: { 'content-type': f.type, 'x-name': encodeURIComponent(f.name || 'Pattern') } }))));
    await c.put(base + '__share/meta', new Response(JSON.stringify(meta), { headers: { 'content-type': 'application/json' } }));
    if (location.hash === '#/share') dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/share';
  } catch (e) {}
}

export async function startNative() {
  if (!N) return;
  addEventListener('lks-project-saved', e => {
    const p = e.detail;
    if (p.id === currentId || (p.lastWorkedAt && Date.now() - p.lastWorkedAt < 5000)) pushCounter(p);
  });
  N.addListener('pending', applyPending);
  N.addListener('shared', takeShared);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') applyPending(); });
  await applyPending();
  try {
    const { allProjects } = await import('./db.js');
    const ps = (await allProjects()).filter(p => p.status !== 'done' && p.lastWorkedAt).sort((a, b) => b.lastWorkedAt - a.lastWorkedAt);
    await pushCounter(ps[0] || null);
    if (!ps[0]) { const { td } = await import('./i18n.js'); await N.counterUpdate({ id: '', rowLabel: td('Row'), emptyLabel: td('Open Loopkeeper to start counting'), channel: td('Row counter') }); }
  } catch (e) {}
  setTimeout(takeShared, 600);
}
