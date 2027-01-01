// SERVICE WORKER: uygulamanın internetsiz çalışmasını sağlar.
// Strateji:
//   - Uygulamanın kendi dosyaları: telefondaki kopyadan anında açılır (dokunuşlarda ağ beklenmez).
//     Yeni sürüm arka planda indirilir, uygulama bir sonraki öne gelişte ona geçer.
//   - Yazı tipleri: telefondaki kopya varsa onu kullan (hiç değişmezler).
// Uygulamayı güncellediğinde sürüm numarasını 1 artır.
const CACHE = 'loopkeeper-v151';
const CORE = [
  './', './index.html', './manifest.json', './icon-192.png', './icon-512.png',
  './css/app.css', './css/screens.css',
  './fonts/inter-Regular.woff', './fonts/inter-Medium.woff', './fonts/inter-SemiBold.woff', './fonts/inter-Bold.woff',
  './js/app.js', './js/native.js', './js/mascot.js', './js/themeMenu.js', './js/swipe.js', './js/longpress.js', './js/fx.js', './js/shareCard.js', './js/views/steps.js', './js/views/share.js', './js/stitches.js', './js/patternTr.js', './js/knock.js', './js/resize.js', './js/label.js', './js/views/library.js', './js/chart.js', './js/rounds.js', './js/granny.js', './js/made.js', './js/story.js', './js/badges.js', './js/rate.js', './js/goal.js', './js/views/wrapped.js', './js/tour.js', './js/boot.js', './js/lklog.js', './js/db.js', './js/model.js', './js/ui.js', './js/icons.js',
  './js/counters.js', './js/views/list.js', './js/views/form.js', './js/views/detail.js', './js/views/counterTab.js', './js/views/home.js', './js/views/settings.js', './js/views/welcome.js', './js/stats.js', './js/pro.js', './js/voice.js', './js/i18n.js', './js/locales/en.js', './js/views/focus.js', './js/glossary.js', './js/navicons.js', './img/yarn-shade.png', './img/yarn-hl.png', './img/yarn-mask.png', './js/views/ink.js', './js/sanitize.js', './js/rows.js', './js/patterns.js', './js/views/reader.js', './js/yarn.js', './js/views/stash.js', './js/calc.js', './js/views/tools.js', './js/views/statsPage.js',
  './vendor/pdfjs/pdf.min.mjs', './vendor/pdfjs/pdf.worker.min.mjs', './samples/granny-square-pattern.pdf', './samples/granny-square-pattern-thumb.jpg', './samples/granny-3.jpg', './js/views/paywall.js', './samples/granny-2.jpg', './img/pro-kedi.webp', './img/pro-kedi-s.webp',
  './samples/cardigan-1.jpg', './samples/granny-1.jpg', './samples/bunny-1.jpg',
  './img/photos/empty-projects.jpg', './img/photos/empty-shop.jpg', './img/photos/empty-stash.jpg', './img/photos/tool-convert.jpg', './img/photos/tool-gauge.jpg', './img/photos/tool-glossary.jpg', './img/photos/tool-palette.jpg', './img/photos/tool-planner.jpg', './img/photos/tool-sizes.jpg', './img/photos/tool-spread.jpg', './img/photos/tool-substitute.jpg', './img/photos/tool-terms.jpg', './img/photos/tool-translate.jpg', './img/photos/tool-yarnleft.jpg', './img/photos/tool-resize.jpg', './img/photos/tool-chart.jpg', './img/photos/tool-rounds.jpg', './img/photos/tool-measure.jpg', './img/patterns/scarf.jpg', './img/patterns/seed.jpg', './img/patterns/wash.jpg', './img/patterns/headband.jpg', './img/patterns/cowl.jpg', './img/patterns/beanie.jpg', './img/patterns/granny.jpg', './img/patterns/ball.jpg',
  './img/splash/intro2.mp4', './img/splash/intro2.jpg', './img/splash/intro2-end.jpg',
  './img/nav/home.webp', './img/nav/projects.webp', './img/nav/stash.webp', './img/nav/stats.webp', './img/nav/tools.webp', './img/nav/peek.webp',
  './img/cat/sit.webp', './img/cat/wave.webp', './img/cat/nap.webp',
  './img/cat/sit.webm', './img/cat/wave.webm', './img/cat/curl.webp',
  './img/cat/lie.webm', './img/cat/sleep.webm', './img/cat/roll.webm'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== 'lk-share').map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  // Android "Paylaş" menüsünden gelen kalıp (PDF/fotoğraf) veya bağlantı: geçici olarak sakla, uygulamada aç
  if (req.method === 'POST' && url.origin === location.origin && url.pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      try {
        const fd = await req.formData();
        const c = await caches.open('lk-share');
        for (const k of await c.keys()) await c.delete(k);
        const meta = { title: String(fd.get('title') || ''), text: String(fd.get('text') || ''), url: String(fd.get('url') || ''), files: [], at: Date.now() };
        let i = 0;
        for (const f of fd.getAll('file')) {
          if (!f || !f.size || i >= 5) continue;
          const key = new URL(`./__share/${i++}`, self.location).href;
          await c.put(key, new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name || 'Pattern') } }));
          meta.files.push(key);
        }
        await c.put(new URL('./__share/meta', self.location).href, new Response(JSON.stringify(meta), { headers: { 'content-type': 'application/json' } }));
      } catch (err) {}
      return Response.redirect(new URL('./index.html#/share', self.location).href, 303);
    })());
    return;
  }
  if (req.method !== 'GET') return;

  // Google yazı tipleri: önbellek öncelikli
  if (url.host.includes('fonts.googleapis.com') || url.host.includes('fonts.gstatic.com')) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res;
    })));
    return;
  }
  if (url.origin !== location.origin) return;

  // Kendi dosyalarımız: ÖNBELLEK ÖNCELİKLİ (anında açılır, her dokunuşta internet beklenmez).
  // Güncellemeler: yeni sürüm yayınlanınca sw.js değişir, yeni service worker tüm dosyaları arka planda
  // indirir (CORE) ve devreye girer; uygulama bir sonraki öne gelişte yeni sürüme geçer.
  // Listede olmayan dosyalar (örn. diğer dil dosyaları) ilk kullanımda indirilip bu sürümün önbelleğine eklenir.
  // Video: oynatıcı dosyayı parça parça (Range) ister; önbellekteki dosyadan istenen parçayı ver
  const range = req.headers.get('range');
  if (range && /\.(mp4|webm)$/.test(url.pathname)) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      let res = await c.match(req.url);
      if (!res) { try { const full = await fetch(req.url); if (full.ok) { c.put(req.url, full.clone()); res = full; } } catch (err) {} }
      if (!res) return fetch(req);
      const buf = await res.arrayBuffer(); const size = buf.byteLength;
      const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
      let s = m[1] ? parseInt(m[1], 10) : 0, en = m[2] ? parseInt(m[2], 10) : size - 1;
      if (!m[1] && m[2]) { s = Math.max(0, size - parseInt(m[2], 10)); en = size - 1; }
      en = Math.min(en, size - 1);
      if (s >= size || s > en) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
      return new Response(buf.slice(s, en + 1), { status: 206, headers: {
        'Content-Type': url.pathname.endsWith('.webm') ? 'video/webm' : 'video/mp4', 'Content-Range': `bytes ${s}-${en}/${size}`, 'Content-Length': String(en - s + 1), 'Accept-Ranges': 'bytes' } });
    })());
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req, { ignoreSearch: req.mode === 'navigate' });
    // Yönlendirmeyle gelmiş bir kopya sayfa açılışında kullanılamaz (WebView ERR_FAILED verir): ağdan al
    if (hit && !hit.redirected) return hit;
    try {
      const res = await fetch(req);
      if (res.ok && res.type === 'basic') c.put(req, res.clone());
      return res;
    } catch (err) {
      const idx = await c.match('./index.html');
      return (idx && !idx.redirected) ? idx : Response.error();
    }
  })());
});
