import katex from 'katex';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Текст с формулами $...$ в HTML (только на сервере). Остальной текст экранируется. */
export function renderMath(s: string): string {
  return s
    .split(/\$([^$]+)\$/)
    .map((part, i) =>
      i % 2 ? `<span dir="ltr">${katex.renderToString(part, { throwOnError: false })}</span>` : esc(part),
    )
    .join('');
}
