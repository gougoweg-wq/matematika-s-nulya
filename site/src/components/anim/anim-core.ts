/* Общее ядро новых анимаций (SplitNumber, Staircase, TenBundle, FingerPairs, EqualScales).
   Кадр = список элементов с одинаковыми ключами во всех кадрах: так CSS-переходы плавно двигают их от кадра к кадру.
   Всё чистое и тестируемое; DOM нужен только в mount(). Слова берутся из i18n, в коде их нет. */

export type Kind = 'c' | 't' | 'p'; // круг, текст, контур

export interface Item {
  k: string; // ключ (латиница, цифры, дефис)
  kind: Kind;
  x: number;
  y: number;
  cls: string; // классы заливки, обводки, шрифта из anim-base.css
  o?: number; // прозрачность 0..1
  rot?: number; // градусы
  sy?: number; // масштаб по вертикали
  r?: number; // радиус круга
  d?: string; // контур
  text?: string;
}

export interface Frame {
  items: Item[];
}

export interface Anim<P> {
  viewBox: string;
  isValid(p: P): boolean;
  clamp(p: P): P;
  build(p: P, S: any): Frame[];
  labels(p: P, S: any): string[];
  vars(p: P, S: any): Record<string, number | string>;
}

export function fill(tpl: string, vars: Record<string, number | string>): string {
  return tpl.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function clampInt(v: number, lo: number, hi: number): number {
  const n = Number.isFinite(v) ? Math.round(v) : lo;
  return Math.min(hi, Math.max(lo, n));
}

/** Форма слова по числу: ru три формы (1, 2, 5), en две (1, остальные). */
export function plural(n: number, forms: string[], lang: string): string {
  if (lang === 'ru') {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return forms[0];
    if (m10 >= 2 && m10 <= 4 && !(m100 >= 12 && m100 <= 14)) return forms[1];
    return forms[2];
  }
  return n === 1 ? forms[0] : forms[1];
}

/** Скруглённый прямоугольник с центром в начале координат. */
export function roundRect(w: number, h: number, r: number): string {
  const x = -w / 2, y = -h / 2;
  return `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`;
}

/** Сетка из m элементов, по строкам, каждая строка по центру. */
export function grid(m: number, cols: number, cx: number, cy: number, pitch: number): [number, number][] {
  const rows = Math.ceil(m / cols);
  const out: [number, number][] = [];
  for (let i = 0; i < m; i++) {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? m - row * cols : cols;
    out.push([cx + ((i % cols) - (inRow - 1) / 2) * pitch, cy + (row - (rows - 1) / 2) * pitch]);
  }
  return out;
}

export function itemStyle(i: Item): string {
  return `transform:translate(${round(i.x)}px,${round(i.y)}px) rotate(${round(i.rot ?? 0)}deg) scale(1,${i.sy ?? 1});opacity:${i.o ?? 1}`;
}
const round = (v: number) => Math.round(v * 100) / 100;

function shape(i: Item): string {
  if (i.kind === 'c') return `<circle class="an-s ${i.cls}" r="${i.r ?? 10}"/>`;
  if (i.kind === 't') return `<text class="an-s an-t ${i.cls}" dir="ltr">${esc(i.text ?? '')}</text>`;
  return `<path class="an-s ${i.cls}" d="${i.d ?? ''}"/>`;
}

export function renderItems(items: Item[]): string {
  return items.map((i) => `<g class="an-i" data-k="${i.k}" style="${itemStyle(i)}">${shape(i)}</g>`).join('');
}

/** Обновляет уже отрисованный SVG до кадра (CSS-переходы дают плавность). */
export function applyItems(svg: Element, items: Item[]): void {
  for (const i of items) {
    const g = svg.querySelector<SVGElement>(`[data-k="${i.k}"]`);
    if (!g) continue;
    g.setAttribute('style', itemStyle(i));
    const s = g.firstElementChild;
    if (!s) continue;
    const cls = i.kind === 't' ? `an-s an-t ${i.cls}` : `an-s ${i.cls}`;
    if (s.getAttribute('class') !== cls) s.setAttribute('class', cls);
    if (i.kind === 't' && s.textContent !== (i.text ?? '')) s.textContent = i.text ?? '';
    if (i.kind === 'p' && s.getAttribute('d') !== i.d) s.setAttribute('d', i.d ?? '');
  }
}

/** Статичные кадры для печати и PDF: все шаги подряд. */
export function printHtml(frames: Frame[], labels: string[], svgLabel: string, viewBox: string): string {
  return frames
    .map(
      (f, i) =>
        `<figure class="an-print-frame"><svg viewBox="${viewBox}" class="an-svg" dir="ltr" role="img" aria-label="${esc(svgLabel)}">${renderItems(f.items)}</svg><figcaption>${i + 1}. ${esc(labels[i] ?? '')}</figcaption></figure>`,
    )
    .join('');
}

/** Оживляет один экземпляр: кнопки, стрелки, подпись шага, ползунки data-in. Состояние только внутри root. */
export function mount<P extends Record<string, any>>(root: HTMLElement, anim: Anim<P>): void {
  if (root.dataset.ready) return;
  root.dataset.ready = '1';
  const S = JSON.parse(root.dataset.strings || '{}');
  let p = anim.clamp(JSON.parse(root.dataset.params || '{}'));

  const svg = root.querySelector<SVGSVGElement>('.an-live .an-svg')!;
  const caption = root.querySelector<HTMLElement>('.an-caption')!;
  const stepNo = root.querySelector<HTMLElement>('.an-stepno')!;
  const prev = root.querySelector<HTMLButtonElement>('[data-act="prev"]')!;
  const next = root.querySelector<HTMLButtonElement>('[data-act="next"]')!;
  const reset = root.querySelector<HTMLButtonElement>('[data-act="reset"]')!;
  const print = root.querySelector<HTMLElement>('.anim-print');
  const inputs = Array.from(root.querySelectorAll<HTMLInputElement>('[data-in]'));

  let frames: Frame[] = [];
  let labels: string[] = [];
  let step = 0;

  const rebuild = () => {
    frames = anim.build(p, S);
    labels = anim.labels(p, S);
    const svgLabel = fill(S.svgLabel, anim.vars(p, S));
    svg.setAttribute('aria-label', svgLabel);
    if (print) print.innerHTML = printHtml(frames, labels, svgLabel, anim.viewBox);
  };
  const show = (n: number) => {
    step = Math.min(frames.length - 1, Math.max(0, n));
    applyItems(svg, frames[step].items);
    caption.textContent = labels[step];
    stepNo.textContent = fill(S.stepOf, { n: step + 1, total: frames.length });
    prev.disabled = step === 0;
    reset.disabled = step === 0;
    next.disabled = step === frames.length - 1;
  };
  const syncInputs = () => {
    for (const el of inputs) {
      const name = el.dataset.in!;
      el.value = String((p as any)[name]);
      const out = root.querySelector(`[data-out="${name}"]`);
      if (out) out.textContent = String((p as any)[name]);
    }
  };
  const setParams = (np: P) => {
    p = anim.clamp(np);
    rebuild();
    svg.innerHTML = renderItems(frames[0].items);
    syncInputs();
    show(0);
  };

  rebuild();
  syncInputs();
  show(0);

  prev.addEventListener('click', () => show(step - 1));
  next.addEventListener('click', () => show(step + 1));
  reset.addEventListener('click', () => show(0));
  for (const el of inputs) el.addEventListener('input', () => setParams({ ...p, [el.dataset.in!]: Number(el.value) }));
  root.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); show(step + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); show(step - 1); }
  });
}

export function mountAll<P extends Record<string, any>>(name: string, anim: Anim<P>): void {
  document.querySelectorAll<HTMLElement>(`[data-an="${name}"]`).forEach((el) => mount(el, anim));
}
