// Озвучка голосом браузера (speechSynthesis): без файлов и на любом языке страницы.
const WORDS: Record<string, Record<string, string>> = {
  ru: { '+': 'плюс', '-': 'минус', '=': 'равно', '?': 'сколько?' },
  en: { '+': 'plus', '-': 'minus', '=': 'equals', '?': 'what?' },
};

/** «9 + 7 = ?» → «9 плюс 7 равно сколько?» */
export const sayMath = (tex: string, lang: string) =>
  tex.replace(/[−–]/g, '-').replace(/[-+=?]/g, (c) => ` ${(WORDS[lang] ?? WORDS.en)[c]} `).replace(/\s+/g, ' ').trim();

/** Текст блока для чтения: формулы словами, без подсказок-облачек и без того, что скрыто. */
function textOf(root: Element, lang: string): string {
  const parts: string[] = [];
  const walk = (n: Node) => {
    if (n instanceof Text) { parts.push(n.data); return; }
    if (!(n instanceof HTMLElement)) return;
    if (n.matches('.katex')) { parts.push(` ${sayMath(n.querySelector('annotation')?.textContent ?? '', lang)} `); return; }
    if (n.hidden || n.matches('.term-pop, button, input, details, .t-head, .teacher-only, .t-row.ok')) return;
    n.childNodes.forEach(walk);
    if (n.matches('p, div, li')) parts.push('. ');
  };
  walk(root);
  return parts.join('').replace(/\s+/g, ' ').replace(/([.?!:])(\s*\.)+/g, '$1').trim();
}

if (typeof document !== 'undefined' && 'speechSynthesis' in window) {
  const lang = document.documentElement.lang, synth = speechSynthesis;
  const voice = () => synth.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang));
  const show = () => { if (voice()) document.querySelectorAll<HTMLElement>('[data-say]').forEach((b) => { b.hidden = false; }); };
  show();
  synth.addEventListener?.('voiceschanged', show);
  addEventListener('pagehide', () => synth.cancel());
  document.addEventListener('click', (e) => {
    const b = (e.target as Element).closest?.<HTMLElement>('[data-say]'), root = b?.closest('[data-say-root]');
    if (!b || !root) return;
    const on = b.classList.contains('on');
    synth.cancel();
    document.querySelectorAll('.say.on').forEach((x) => x.classList.remove('on'));
    if (on) return; // второе нажатие останавливает
    const u = new SpeechSynthesisUtterance(textOf(root, lang));
    u.lang = lang;
    u.voice = voice() ?? null;
    u.rate = 0.9;
    u.onend = u.onerror = () => b.classList.remove('on');
    b.classList.add('on');
    synth.speak(u);
  });
}
