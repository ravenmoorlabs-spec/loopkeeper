// SESLİ SAYMA: "next" deyince sıra artar, "back" deyince azalır, "undo" geri alır.
// Tarayıcının ses tanıma özelliğini kullanır (Chrome'da çalışır; internet gerekebilir).
// Ses kaydı saklanmaz; tanınan kelime anında komuta çevrilir.

export const voiceSupported = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);

// Komut kelimeleri (dil eklenince burası genişler)
let WORDS = {
  next: ['next', 'plus', 'row', 'add', 'up', 'count', 'yes', 'done', 'one'],
  back: ['back', 'minus', 'down', 'previous', 'remove'],
  undo: ['undo', 'oops', 'cancel']
};
export function setVoiceWords(w) { if (w) WORDS = w; }
export const voiceWords = () => WORDS;

// Tanınan cümleyi komuta çevir: 'next' | 'back' | 'undo' | null
export function parseCommand(text) {
  const t = ' ' + String(text).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ') + ' ';
  for (const cmd of ['undo', 'back', 'next']) {           // önce özel komutlar
    if (WORDS[cmd].some(w => /[\u3040-\u9fff\uac00-\ud7af]/.test(w) ? t.includes(w) : t.includes(' ' + w.toLowerCase() + ' '))) return cmd;
  }
  return null;
}

// Dinlemeyi başlatır; durdurmak için dönen fonksiyonu çağır.
// onState: 'listening' | 'stopped' | 'denied' | 'error'
export function startVoice({ lang = navigator.language || 'en-US', onCommand, onState }) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { onState?.('error'); return () => {}; }
  let active = true, rec = null, timer = null;
  const begin = () => {
    if (!active) return;
    rec = new SR();
    rec.lang = lang; rec.continuous = true; rec.interimResults = false; rec.maxAlternatives = 3;
    rec.onresult = e => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (!e.results[i].isFinal) continue;
        const alts = [...e.results[i]].map(a => a.transcript);
        const cmd = alts.map(parseCommand).find(Boolean);
        if (cmd) onCommand?.(cmd, alts[0]);
      }
    };
    rec.onerror = e => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { active = false; onState?.('denied'); }
      else if (e.error !== 'no-speech' && e.error !== 'aborted') onState?.('error');
    };
    // Chrome bir süre sessizlikten sonra dinlemeyi kapatır: aktifsek yeniden başlat
    rec.onend = () => { if (active) timer = setTimeout(begin, 250); else onState?.('stopped'); };
    try { rec.start(); onState?.('listening'); } catch (e) { timer = setTimeout(begin, 500); }
  };
  begin();
  return () => { active = false; clearTimeout(timer); try { rec?.stop(); } catch (e) {} onState?.('stopped'); };
}
