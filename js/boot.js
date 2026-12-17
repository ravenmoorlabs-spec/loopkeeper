// Sayfa çizilmeden önce çalışır: dil değişimi gibi bilinçli yenilemelerde açılış animasyonu hiç görünmesin
try { if (sessionStorage.getItem('lks-skip-splash') === '1') document.documentElement.classList.add('no-splash'); } catch (e) {}
