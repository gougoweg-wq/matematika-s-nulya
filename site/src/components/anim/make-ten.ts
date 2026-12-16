/* Анимация «Через десяток» (две десятирамки). Чистая логика кадров + SVG-разметка + клиентский init.
   Цель: ученик видит, что 8 + 5 удобно считать так: сначала добиваем до 10 (8 + 2), потом прибавляем остаток (10 + 3). */

export type Op = '+' | '-';

export interface Chip {
  id: string;
  kind: 'a' | 'b'; // a: известное (ink), b: прибавляемое (violet)
  frame: 1 | 2;
  cell: number; // 0..9
  gone: boolean;
  hl: boolean;
}

export interface Frame {
  chips: Chip[];
  hlCells: number[]; // подсвеченные пустые клетки первой рамки
  hlFrame2: boolean; // подсветка второй рамки
  result: boolean; // выделить результат
  eq: string;
}

export const STEPS = 5;

const CELL = 36;
const COLS = 5;
const FX = [20, 220];
const FY = 44;
export const VIEWBOX = '0 0 420 180';

export function isValid(op: Op, a: number, b: number): boolean {
  if (!Number.isInteger(a) || !Number.isInteger(b)) return false;
  if (b < 2 || b > 9) return false;
  if (op === '+') return a >= 2 && a <= 9 && a + b >= 11;
  return a >= 11 && a <= 18 && a - b < 10;
}

export function aRange(op: Op): [number, number] {
  return op === '+' ? [2, 9] : [11, 18];
}

export function bRange(op: Op, a: number): [number, number] {
  return op === '+' ? [Math.max(2, 11 - a), 9] : [Math.max(2, a - 9), 9];
}

export function clampPair(op: Op, a: number, b: number): [number, number] {
  const [amin, amax] = aRange(op);
  const na = Math.min(amax, Math.max(amin, Math.round(a)));
  const [bmin, bmax] = bRange(op, na);
  return [na, Math.min(bmax, Math.max(bmin, Math.round(b)))];
}

export function stepVars(op: Op, a: number, b: number): Record<string, number> {
  if (op === '+') return { a, b, need: 10 - a, rest: a + b - 10, ten: 10, sum: a + b };
  return { a, b, units: a - 10, rest: b - (a - 10), ten: 10, res: a - b };
}

export function fill(tpl: string, vars: Record<string, number | string>): string {
  return tpl.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

const chip = (id: string, kind: 'a' | 'b', frame: 1 | 2, cell: number, gone = false, hl = false): Chip => ({ id, kind, frame, cell, gone, hl });

/** Пять кадров анимации для пары (a, b). */
export function buildFrames(op: Op, a: number, b: number): Frame[] {
  if (!isValid(op, a, b)) throw new Error(`make-ten: пара ${a} ${op} ${b} не даёт перехода через десяток`);
  const v = stepVars(op, a, b);
  if (op === '+') {
    const need = v.need, rest = v.rest;
    const base = (): Chip[] => [
      ...Array.from({ length: a }, (_, i) => chip(`a${i}`, 'a', 1, i)),
      ...Array.from({ length: b }, (_, j) => chip(`b${j}`, 'b', 2, j)),
    ];
    const moved = (): Chip[] => [
      ...Array.from({ length: a }, (_, i) => chip(`a${i}`, 'a', 1, i)),
      ...Array.from({ length: b }, (_, j) => (j >= rest ? chip(`b${j}`, 'b', 1, a + (j - rest)) : chip(`b${j}`, 'b', 2, j))),
    ];
    const q = `${a} + ${b} = ?`;
    return [
      { chips: base(), hlCells: [], hlFrame2: false, result: false, eq: q },
      { chips: base(), hlCells: Array.from({ length: need }, (_, k) => a + k), hlFrame2: false, result: false, eq: q },
      { chips: moved(), hlCells: [], hlFrame2: false, result: false, eq: `${a} + ${need} + ${rest}` },
      { chips: moved(), hlCells: [], hlFrame2: true, result: false, eq: `10 + ${rest}` },
      { chips: moved(), hlCells: [], hlFrame2: false, result: true, eq: `10 + ${rest} = ${a + b}` },
    ];
  }
  const units = v.units, rest = v.rest;
  const all = (f: (i: number) => { gone: boolean; hl: boolean }): Chip[] =>
    Array.from({ length: a }, (_, i) => {
      const s = f(i);
      return i < 10 ? chip(`c${i}`, 'a', 1, i, s.gone, s.hl) : chip(`c${i}`, 'a', 2, i - 10, s.gone, s.hl);
    });
  const isUnit = (i: number) => i >= 10;
  const isRest = (i: number) => i >= 10 - rest && i < 10;
  const q = `${a} − ${b} = ?`;
  return [
    { chips: all(() => ({ gone: false, hl: false })), hlCells: [], hlFrame2: false, result: false, eq: q },
    { chips: all((i) => ({ gone: false, hl: isUnit(i) })), hlCells: [], hlFrame2: false, result: false, eq: `${a} − ${units} − ${rest}` },
    { chips: all((i) => ({ gone: isUnit(i), hl: false })), hlCells: [], hlFrame2: false, result: false, eq: `10 − ${rest}` },
    { chips: all((i) => ({ gone: isUnit(i), hl: isRest(i) })), hlCells: [], hlFrame2: false, result: false, eq: `10 − ${rest}` },
    { chips: all((i) => ({ gone: isUnit(i) || isRest(i), hl: false })), hlCells: [], hlFrame2: false, result: true, eq: `10 − ${rest} = ${a - b}` },
  ];
}

export function counts(f: Frame): [number, number] {
  const live = f.chips.filter((c) => !c.gone);
  return [live.filter((c) => c.frame === 1).length, live.filter((c) => c.frame === 2).length];
}

function cellXY(frame: 1 | 2, cell: number): [number, number] {
  return [FX[frame - 1] + (cell % COLS) * CELL + CELL / 2, FY + Math.floor(cell / COLS) * CELL + CELL / 2];
}

function chipStyle(c: Chip): string {
  const [x, y] = cellXY(c.frame, c.cell);
  return `transform:translate(${x}px,${c.gone ? y - 18 : y}px);opacity:${c.gone ? 0 : 1}`;
}

/** Внутренняя разметка SVG (viewBox VIEWBOX) для кадра. Ключи data-k нужны applyFrame. */
export function renderInner(f: Frame): string {
  const [n1, n2] = counts(f);
  const out: string[] = [];
  out.push(`<rect class="mt-f2bg" data-k="f2bg" x="${FX[1]}" y="${FY}" width="${CELL * COLS}" height="${CELL * 2}" rx="6" style="opacity:${f.hlFrame2 ? 1 : 0}"/>`);
  for (const fr of [1, 2] as const) {
    for (let c = 0; c < 10; c++) {
      out.push(`<rect class="mt-cell" x="${FX[fr - 1] + (c % COLS) * CELL}" y="${FY + Math.floor(c / COLS) * CELL}" width="${CELL}" height="${CELL}"/>`);
    }
  }
  for (let c = 0; c < 10; c++) {
    out.push(`<rect class="mt-hl" data-k="hl${c}" x="${FX[0] + (c % COLS) * CELL + 3}" y="${FY + Math.floor(c / COLS) * CELL + 3}" width="${CELL - 6}" height="${CELL - 6}" rx="6" style="opacity:${f.hlCells.includes(c) ? 1 : 0}"/>`);
  }
  for (const i of [0, 1]) {
    out.push(`<rect class="mt-res" data-k="res${i + 1}" x="${FX[i] - 3}" y="${FY - 3}" width="${CELL * COLS + 6}" height="${CELL * 2 + 6}" rx="8" style="opacity:${f.result ? 1 : 0}"/>`);
  }
  out.push(`<text class="mt-n mt-n1" data-k="n1" x="${FX[0] + 90}" y="30" text-anchor="middle" dir="ltr">${n1}</text>`);
  out.push(`<text class="mt-n mt-n2" data-k="n2" x="${FX[1] + 90}" y="30" text-anchor="middle" dir="ltr">${n2}</text>`);
  for (const c of f.chips) {
    out.push(`<g class="mt-chip mt-${c.kind}" data-k="chip-${c.id}" data-hl="${c.hl ? 1 : 0}" style="${chipStyle(c)}"><circle class="mt-ring" r="17"/><circle class="mt-dot" r="13"/></g>`);
  }
  out.push(`<text class="mt-eq${f.result ? ' mt-eq-res' : ''}" data-k="eq" x="210" y="166" text-anchor="middle" dir="ltr">${f.eq}</text>`);
  return out.join('');
}

/** Обновляет уже отрисованный SVG до кадра f (CSS-переходы дают плавность). */
export function applyFrame(svg: Element, f: Frame): void {
  const q = (k: string) => svg.querySelector<SVGElement>(`[data-k="${k}"]`);
  for (const c of f.chips) {
    const el = q(`chip-${c.id}`);
    if (!el) continue;
    el.setAttribute('style', chipStyle(c));
    el.setAttribute('data-hl', c.hl ? '1' : '0');
  }
  for (let c = 0; c < 10; c++) q(`hl${c}`)?.setAttribute('style', `opacity:${f.hlCells.includes(c) ? 1 : 0}`);
  q('f2bg')?.setAttribute('style', `opacity:${f.hlFrame2 ? 1 : 0}`);
  q('res1')?.setAttribute('style', `opacity:${f.result ? 1 : 0}`);
  q('res2')?.setAttribute('style', `opacity:${f.result ? 1 : 0}`);
  const [n1, n2] = counts(f);
  const t1 = q('n1'), t2 = q('n2'), eq = q('eq');
  if (t1) t1.textContent = String(n1);
  if (t2) t2.textContent = String(n2);
  if (eq) {
    eq.textContent = f.eq;
    eq.classList.toggle('mt-eq-res', f.result);
  }
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Статичные кадры для печати/PDF: все шаги подряд. */
export function printHtml(frames: Frame[], labels: string[], svgLabel: string): string {
  return frames
    .map(
      (f, i) =>
        `<figure class="mt-print-frame"><svg viewBox="${VIEWBOX}" class="mt-svg" dir="ltr" role="img" aria-label="${esc(svgLabel)}">${renderInner(f)}</svg><figcaption>${i + 1}. ${esc(labels[i] ?? '')}</figcaption></figure>`,
    )
    .join('');
}

interface Strings {
  steps: string[];
  aLabel: string;
  bLabel: string;
  stepOf: string;
  svgLabel: string;
}

export function initMakeTen(root: HTMLElement): void {
  if (root.dataset.ready) return;
  root.dataset.ready = '1';
  const op = (root.dataset.op === '-' ? '-' : '+') as Op;
  const s: Strings = JSON.parse(root.dataset.strings || '{}');
  let a = Number(root.dataset.a), b = Number(root.dataset.b);
  [a, b] = clampPair(op, a, b);

  const svg = root.querySelector<SVGSVGElement>('.mt-live .mt-svg')!;
  const caption = root.querySelector<HTMLElement>('.mt-caption')!;
  const stepNo = root.querySelector<HTMLElement>('.mt-stepno')!;
  const prev = root.querySelector<HTMLButtonElement>('[data-act="prev"]')!;
  const next = root.querySelector<HTMLButtonElement>('[data-act="next"]')!;
  const reset = root.querySelector<HTMLButtonElement>('[data-act="reset"]')!;
  const print = root.querySelector<HTMLElement>('.anim-print');
  const inA = root.querySelector<HTMLInputElement>('[data-in="a"]');
  const inB = root.querySelector<HTMLInputElement>('[data-in="b"]');

  let frames = buildFrames(op, a, b);
  let labels: string[] = [];
  let step = 0;

  const rebuild = () => {
    frames = buildFrames(op, a, b);
    const v = stepVars(op, a, b);
    labels = s.steps.map((x) => fill(x, v));
    svg.setAttribute('aria-label', fill(s.svgLabel, v));
    if (print) print.innerHTML = printHtml(frames, labels, fill(s.svgLabel, v));
  };
  const show = (n: number) => {
    step = Math.min(STEPS - 1, Math.max(0, n));
    applyFrame(svg, frames[step]);
    caption.textContent = labels[step];
    stepNo.textContent = fill(s.stepOf, { n: step + 1, total: STEPS });
    prev.disabled = step === 0;
    reset.disabled = step === 0;
    next.disabled = step === STEPS - 1;
  };
  const syncInputs = () => {
    if (!inA || !inB) return;
    const [bmin, bmax] = bRange(op, a);
    inB.min = String(bmin);
    inB.max = String(bmax);
    inA.value = String(a);
    inB.value = String(b);
    root.querySelector('[data-out="a"]')!.textContent = String(a);
    root.querySelector('[data-out="b"]')!.textContent = String(b);
  };
  const setPair = (na: number, nb: number) => {
    [a, b] = clampPair(op, na, nb);
    rebuild();
    svg.innerHTML = renderInner(frames[0]);
    syncInputs();
    show(0);
  };

  rebuild();
  syncInputs();
  show(0);

  prev.addEventListener('click', () => show(step - 1));
  next.addEventListener('click', () => show(step + 1));
  reset.addEventListener('click', () => show(0));
  inA?.addEventListener('input', () => setPair(Number(inA.value), b));
  inB?.addEventListener('input', () => setPair(a, Number(inB.value)));
  root.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); show(step + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); show(step - 1); }
  });
}

export function initAll(): void {
  document.querySelectorAll<HTMLElement>('[data-make-ten]').forEach(initMakeTen);
}
