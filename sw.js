// SERVICE WORKER: uygulamanın internetsiz çalışmasını sağlar.
// İlk açılışta dosyaları telefona kaydeder (önbellek), sonra oradan açar.
// Uygulamayı güncellediğinde aşağıdaki sürüm numarasını 1 artır (v1 -> v2).
const CACHE = 'loopkeeper-v1';
const FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

// Kurulum: dosyaları önbelleğe al
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});

// Eski sürümlerin önbelleğini temizle
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

// Her istekte: önce önbelleğe bak, yoksa internetten getir ve kaydet
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
