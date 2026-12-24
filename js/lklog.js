// Loopkeeper uygulama kaydı (sadece bu telefonda tutulur, kimseye gönderilmez).
// Uygulama açıldığı andan itibaren ne olduğunu kısa satırlarla yazar: açılış süreleri, gidilen sayfalar,
// dokunulan düğmeler, hatalar, yavaşlıklar, internet ve güncelleme olayları.
// Proje adı, not, ilmek gibi kişisel içerik YAZILMAZ; sadece teknik bilgiler.
// Ayarlar > sürüm satırına 5 dokunuş > "Copy all" ile kopyalanır. Son 3 açılış saklanır.
(function () {
  var KEY = 'lk-log', MAX = 400, KEEP = 3;
  var t0 = (performance && performance.timeOrigin) || Date.now();
  var now = function () { return Math.round(performance.now()); };
  var sessions = [];
  try { sessions = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { sessions = []; }
  if (!Array.isArray(sessions)) sessions = [];
  var cur = { start: new Date(t0).toISOString(), lines: [] };
  sessions.push(cur);
  while (sessions.length > KEEP) sessions.shift();
  var timer = 0;
  function save() {
    clearTimeout(timer); timer = 0;
    try { localStorage.setItem(KEY, JSON.stringify(sessions)); } catch (e) {
      // Yer dolduysa eski açılışları at, yine dene
      try { sessions = [cur]; localStorage.setItem(KEY, JSON.stringify(sessions)); } catch (e2) {}
    }
  }
  function later() { if (!timer) timer = setTimeout(save, 700); }
  function clip(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…' : s; }
  function log(cat, msg) {
    var line = '+' + now() + 'ms ' + cat + ' ' + clip(msg, 300);
    cur.lines.push(line);
    if (cur.lines.length > MAX) cur.lines.splice(0, cur.lines.length - MAX);
    later();
  }
  // Sayfa yolundaki kimlikleri gizle (#/project/abc123 -> #/project/:id)
  function route(h) {
    return String(h || '#/').replace(/\/([A-Za-z0-9_-]+)/g, function (m, seg) {
      return (seg.length >= 8 && /\d/.test(seg)) || seg.length >= 20 ? '/:id' : m;   // sadece rastgele kimlikleri gizle
    });
  }
  // Dokunulan öğeyi tarif et: etiket, id, ilk sınıf ve data- adları (yazısı değil)
  function who(el) {
    if (!el || !el.tagName) return '?';
    var b = el.closest && el.closest('button,a,input,select,textarea,label,[role=button],.mascot,.nav a') || el;
    var s = b.tagName.toLowerCase();
    if (b.id) s += '#' + b.id;
    var cls = (b.className && typeof b.className === 'string') ? b.className.trim().split(/\s+/)[0] : '';
    if (cls) s += '.' + cls;
    if (b.getAttribute) { var hr = b.getAttribute('href'); if (hr) s += ' ' + route(hr); }
    if (b.dataset) { var ks = Object.keys(b.dataset).slice(0, 3); if (ks.length) s += ' [' + ks.join(',') + ']'; }
    return s;
  }
  function info() {
    var lng = ''; try { lng = localStorage.getItem('lks-lang') || 'auto'; } catch (e) {}
    return 'ua=' + navigator.userAgent + ' | lang=' + lng + '/' + (navigator.language || '') +
      ' | screen=' + screen.width + 'x' + screen.height + '@' + (window.devicePixelRatio || 1) +
      ' | view=' + innerWidth + 'x' + innerHeight + ' | online=' + navigator.onLine +
      ' | sw=' + !!(navigator.serviceWorker && navigator.serviceWorker.controller);
  }
  log('start', info());
  // Hatalar
  addEventListener('error', function (e) {
    if (e && e.target && e.target !== window && e.target.tagName) { log('error', 'load failed: ' + e.target.tagName.toLowerCase() + ' ' + clip((e.target.src || e.target.href || '').split('?')[0].replace(location.origin, ''), 120)); return; }
    log('error', (e.message || 'error') + ' @ ' + clip((e.filename || '').replace(location.origin, ''), 80) + ':' + e.lineno + ':' + e.colno);
  }, true);
  addEventListener('unhandledrejection', function (e) {
    var r = e.reason; log('error', 'promise: ' + (r && (r.stack || r.message) || r));
  });
  ['error', 'warn'].forEach(function (k) {
    var orig = console[k];
    console[k] = function () {
      try { log('console.' + k, Array.prototype.map.call(arguments, function (a) { return a && a.message ? a.message : typeof a === 'object' ? JSON.stringify(a) : String(a); }).join(' ')); } catch (e) {}
      return orig.apply(console, arguments);
    };
  });
  // Açılış süreleri
  document.addEventListener('DOMContentLoaded', function () { log('boot', 'DOMContentLoaded'); });
  addEventListener('load', function () { log('boot', 'load'); setTimeout(function () {
    try {
      var n = performance.getEntriesByType('navigation')[0];
      if (n) log('boot', 'nav type=' + n.type + ' ttfb=' + Math.round(n.responseStart) + ' domInteractive=' + Math.round(n.domInteractive) + ' dcl=' + Math.round(n.domContentLoadedEventEnd) + ' load=' + Math.round(n.loadEventEnd));
      var p = performance.getEntriesByType('paint'); for (var i = 0; i < p.length; i++) log('boot', p[i].name + '=' + Math.round(p[i].startTime));
    } catch (e) {}
  }, 0); });
  // Sayfa geçişleri, görünürlük, internet
  addEventListener('hashchange', function () { log('route', route(location.hash)); });
  document.addEventListener('visibilitychange', function () { log('app', document.hidden ? 'hidden' : 'visible'); if (document.hidden) save(); });
  addEventListener('pagehide', save);
  addEventListener('online', function () { log('net', 'online'); });
  addEventListener('offline', function () { log('net', 'offline'); });
  // Dokunuşlar (sadece hangi düğme)
  addEventListener('click', function (e) { log('tap', who(e.target)); }, true);
  // İnternet istekleri: başarısız olanlar
  if (window.fetch) {
    var of = window.fetch;
    window.fetch = function (u, o) {
      var url = clip(String(u && u.url || u).split('?')[0].replace(location.origin, ''), 120), st = now();
      return of.apply(window, arguments).then(function (r) {
        if (!r.ok) log('net', 'fetch ' + r.status + ' ' + url + ' ' + (now() - st) + 'ms');
        return r;
      }, function (err) { log('net', 'fetch failed ' + url + ' ' + (err && err.message)); throw err; });
    };
  }
  // Yavaşlıklar: uzun süren işler ve geç yanıt veren dokunuşlar
  try {
    new PerformanceObserver(function (l) { l.getEntries().forEach(function (en) { if (en.duration >= 120) log('slow', 'task ' + Math.round(en.duration) + 'ms'); }); }).observe({ type: 'longtask', buffered: true });
  } catch (e) {}
  try {
    new PerformanceObserver(function (l) { l.getEntries().forEach(function (en) { if (en.duration >= 200) log('slow', en.name + ' ' + Math.round(en.duration) + 'ms on ' + who(en.target)); }); }).observe({ type: 'event', durationThreshold: 200, buffered: true });
  } catch (e) {}
  window.LKLOG = {
    log: log,
    save: save,
    // Tüm kayıt (en eski açılış önce)
    dump: function () {
      save();
      return sessions.map(function (s, i) { return '=== Session ' + (i + 1) + '/' + sessions.length + ' · ' + s.start + ' ===\n' + s.lines.join('\n'); }).join('\n\n');
    }
  };
})();
