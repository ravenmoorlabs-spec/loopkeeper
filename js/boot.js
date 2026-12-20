// Sayfa çizilmeden önce çalışır: dil değişimi gibi bilinçli yenilemelerde açılış animasyonu hiç görünmesin
try { if (sessionStorage.getItem('lks-skip-splash') === '1') document.documentElement.classList.add('no-splash'); } catch (e) {}

// Açılış ekranındaki tanıtım cümlesi: çeviriler yüklenmeden önce de doğru dilde görünsün (önce İngilizce görünmesin)
(function () {
  var T = {"cs": "Každá řada, každé oko, každé klubko — všechny vaše pletací a háčkovací projekty na jednom místě, bez účtu a bez reklam.", "da": "Hver pind, hver maske, hvert nøgle — alle dine strikke- og hækleprojekter ét sted, uden konto og uden reklamer.", "de": "Jede Reihe, jede Masche, jedes Knäuel — all deine Strick- und Häkelprojekte an einem Ort, ohne Konto, ohne Werbung.", "es": "Cada vuelta, cada punto, cada ovillo: todos tus proyectos de punto y ganchillo en un solo lugar, sin cuenta y sin anuncios.", "fi": "Jokainen kerros, jokainen silmukka, jokainen kerä — kaikki neule- ja virkkausprojektisi yhdessä paikassa, ilman tiliä ja mainoksia.", "fr": "Chaque rang, chaque maille, chaque pelote — tous vos projets de tricot et de crochet au même endroit, sans compte ni pub.", "id": "Setiap baris, setiap tusukan, setiap gulungan — semua proyek rajut dan rendamu di satu tempat, tanpa akun, tanpa iklan.", "it": "Ogni ferro, ogni maglia, ogni gomitolo — tutti i tuoi progetti a maglia e all’uncinetto in un unico posto, senza account e senza pubblicità.", "ja": "すべての段、すべての目、すべての毛糸玉 — 棒針とかぎ針のプロジェクトをひとつの場所に。アカウント不要、広告なし。", "ko": "모든 단, 모든 코, 모든 실타래 — 대바늘과 코바늘 프로젝트를 한곳에서. 계정도 광고도 없이.", "nb": "Hver omgang, hver maske, hvert nøste — alle strikke- og hekleprosjektene dine på ett sted, uten konto og uten reklame.", "nl": "Elke toer, elke steek, elke bol — al je brei- en haakprojecten op één plek, zonder account, zonder advertenties.", "pl": "Każdy rząd, każde oczko, każdy motek — wszystkie projekty na drutach i szydełku w jednym miejscu, bez konta i bez reklam.", "pt": "Cada carreira, cada ponto, cada novelo — todos os seus projetos de tricô e crochê num só lugar, sem conta e sem anúncios.", "ru": "Каждый ряд, каждая петля, каждый моток — все ваши проекты спицами и крючком в одном месте, без аккаунта и рекламы.", "sv": "Varje varv, varje maska, varje nystan — alla dina stick- och virkprojekt på ett ställe, utan konto och utan reklam.", "tr": "Her sıra, her ilmek, her yumak — örgü ve tığ projelerin tek bir yerde, hesap açmadan, reklamsız.", "uk": "Кожен ряд, кожна петля, кожен моток — усі ваші проєкти спицями й гачком в одному місці, без акаунта й реклами.", "zh": "每一行、每一针、每一团线 — 你所有的棒针和钩针项目都在一处，无需账号，没有广告。"};
  var want = 'auto';
  try { var v = JSON.parse(localStorage.getItem('lks-lang')); if (v) want = v; } catch (e) {}
  if (want === 'auto' || !(want in T || want === 'en')) {
    want = 'en';
    var ls = navigator.languages || [navigator.language || 'en'];
    for (var i = 0; i < ls.length; i++) { var b = String(ls[i]).toLowerCase().split('-')[0]; if (b === 'no' || b === 'nn') b = 'nb'; if (b in T || b === 'en') { want = b; break; } }
  }
  if (!T[want]) return;
  var set = function () { var p = document.querySelector('#splash .sp-tag'); if (p) { p.textContent = T[want]; p.setAttribute('translate', 'no'); } };
  if (document.readyState !== 'loading') return set();
  // Sayfa okunurken cümle eklendiği anda değiştir (ekrana çizilmeden önce)
  var mo = new MutationObserver(function () { if (document.querySelector('#splash .sp-tag')) { set(); mo.disconnect(); } });
  mo.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', function () { set(); mo.disconnect(); });
})();
