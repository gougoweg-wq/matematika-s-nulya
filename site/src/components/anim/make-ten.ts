/* Анимация «Через десяток» (два лотка на 10 клеток, фишки-конфеты, маскот ведёт).
   Цель: ученик видит, что 8 + 5 удобно считать так: сначала добиваем до 10 (8 + 2), потом прибавляем остаток (10 + 3).
   buildFrames даёт смысл кадров (где какая фишка), items превращает его в картинку для anim-core. */
import { fill, mountAll, roundRect, type Anim, type Frame as CoreFrame, type Item } from './anim-core';
import { CHIP_SK, guide, plateD, scene, sparks, use } from './anim-art';
export { fill };

export type Op = '+' | '-';

export interface Chip {
  id: string;
  kind: 'a' | 'b'; // a: известное (ink), b: прибавляемое (violet)
  frame: 1 | 2;
  cell: number; // 0..9
  gone: boolean;
  hl: boolean;
}

export interface P { a: number; b: number; op: Op }

export interface Frame {
  chips: Chip[];
  full: boolean; // первый лоток только что стал ровно десятком: он светится
  hlCells: number[]; // подсвеченные пустые клетки первой рамки
  hlFrame2: boolean; // подсветка второй рамки
  result: boolean; // выделить результат
  eq: string;
}

export const STEPS = 5;

const CELL = 36;
const COLS = 5;
const FX = [20, 220];
const FY = 58;
export const VIEWBOX = '0 0 420 232';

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
      { chips: base(), full: false, hlCells: [], hlFrame2: false, result: false, eq: q },
      { chips: base(), full: false, hlCells: Array.from({ length: need }, (_, k) => a + k), hlFrame2: false, result: false, eq: q },
      { chips: moved(), full: true, hlCells: [], hlFrame2: false, result: false, eq: `${a} + ${need} + ${rest}` },
      { chips: moved(), full: true, hlCells: [], hlFrame2: true, result: false, eq: `10 + ${rest}` },
      { chips: moved(), full: true, hlCells: [], hlFrame2: false, result: true, eq: `10 + ${rest} = ${a + b}` },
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
    { chips: all(() => ({ gone: false, hl: false })), full: false, hlCells: [], hlFrame2: false, result: false, eq: q },
    { chips: all((i) => ({ gone: false, hl: isUnit(i) })), full: false, hlCells: [], hlFrame2: false, result: false, eq: `${a} − ${units} − ${rest}` },
    { chips: all((i) => ({ gone: isUnit(i), hl: false })), full: true, hlCells: [], hlFrame2: false, result: false, eq: `10 − ${rest}` },
    { chips: all((i) => ({ gone: isUnit(i), hl: isRest(i) })), full: true, hlCells: [], hlFrame2: false, result: false, eq: `10 − ${rest}` },
    { chips: all((i) => ({ gone: isUnit(i) || isRest(i), hl: false })), full: false, hlCells: [], hlFrame2: false, result: true, eq: `10 − ${rest} = ${a - b}` },
  ];
}

export function counts(f: Frame): [number, number] {
  const live = f.chips.filter((c) => !c.gone);
  return [live.filter((c) => c.frame === 1).length, live.filter((c) => c.frame === 2).length];
}

export function cellXY(frame: 1 | 2, cell: number): [number, number] {
  return [FX[frame - 1] + (cell % COLS) * CELL + CELL / 2, FY + Math.floor(cell / COLS) * CELL + CELL / 2];
}

const TRAY_SK = '<rect x="-6" y="-6" width="192" height="84" rx="16" pathLength="1"/>';
const MX = 44, MY = 224;

/** Картинка кадра. prev: предыдущий кадр (что изменилось, то подпрыгивает), first: кадр рисуется маскотом. */
export function items(f: Frame, op: Op, step: number, prev?: Frame): Item[] {
  const [n1, n2] = counts(f);
  const first = step === 0;
  const was = prev ? counts(prev) : [n1, n2];
  const before = new Map((prev?.chips ?? []).map((c) => [c.id, c]));
  const celebrate = f.full && !!prev && !prev.full;
  const draw = (d: number) => (first ? { fx: 'draw', delay: d } : {});
  const out: Item[] = [scene(420, 232)];
  out.push({ k: 'gl1', kind: 'p', x: FX[0] + 90, y: FY + 36, d: roundRect(192, 84, 16), cls: 'f-none s-lime sw10', o: f.full ? 1 : 0, fx: celebrate ? 'flash' : '' });
  [0, 1].forEach((i) => out.push({ k: `tr${i + 1}`, kind: 'g', x: FX[i], y: FY, cls: '', html: use('an-tray'), sk: TRAY_SK, ...draw(i * 200) }));
  out.push({ k: 'f2', kind: 'p', x: FX[1] + 90, y: FY + 36, d: roundRect(196, 88, 18), cls: 'f-none s-violet sw3 dash', o: f.hlFrame2 ? 1 : 0 });
  for (const i of [0, 1]) out.push({ k: `res${i + 1}`, kind: 'p', x: FX[i] + 90, y: FY + 36, d: roundRect(196, 88, 18), cls: 'f-none s-violet sw4', o: f.result && [n1, n2][i] > 0 ? 1 : 0 });
  for (let c = 0; c < 10; c++) {
    const [x, y] = cellXY(1, c), on = f.hlCells.includes(c);
    out.push({ k: `hl${c}`, kind: 'p', x, y, d: roundRect(28, 28, 9), cls: 'f-soft s-violet sw2 dash', o: on ? 1 : 0, fx: on ? 'wig' : '' });
  }
  out.push({ k: 'n1', kind: 't', x: FX[0] + 90, y: 30, text: String(n1), cls: 't-num t-ink', fx: first ? 'draw' : n1 !== was[0] ? 'pop' : '', delay: first ? 300 : 0 });
  out.push({ k: 'n2', kind: 't', x: FX[1] + 90, y: 30, text: String(n2), cls: `t-num ${op === '+' ? 't-violet' : 't-ink'}`, fx: first ? 'draw' : n2 !== was[1] ? 'pop' : '', delay: first ? 500 : 0 });
  f.chips.forEach((c, i) => {
    const [x, y] = cellXY(c.frame, c.cell), b = before.get(c.id);
    const moved = !!b && !c.gone && (b.frame !== c.frame || b.cell !== c.cell);
    out.push({
      k: c.id, kind: 'g', x, y: c.gone ? y - 46 : y, o: c.gone ? 0 : 1, s: c.gone ? 0.5 : 1, cls: c.hl ? 'hl' : '',
      html: `<circle class="an-ring" r="16.5"/>${use(c.kind === 'a' ? 'an-ca' : 'an-cv')}`, sk: CHIP_SK,
      fx: first ? 'draw' : moved ? 'hop' : c.hl ? 'wig' : '', delay: first ? 400 + i * 70 : 0,
    });
  });
  out.push(...sparks('_sp', FX[0] + 90, FY + 36, 112, 58, celebrate));
  out.push({ k: 'eqb', kind: 'p', x: 210, y: 196, d: plateD(f.eq, 46), cls: f.result ? 'card card-res' : 'card', ...draw(900) });
  out.push({ k: 'eq', kind: 't', x: 210, y: 196, text: f.eq, cls: f.result ? 't-res' : 't-num t-ink', fx: first ? 'draw' : prev && prev.eq !== f.eq ? 'pop' : '', delay: first ? 1000 : 0 });
  // маскот: рисует, показывает на важное, радуется десятку
  const hlChip = f.chips.find((c) => c.hl);
  const to: [number, number] | undefined = f.hlCells.length ? cellXY(1, f.hlCells[0]) : hlChip ? cellXY(hlChip.frame, hlChip.cell) : f.hlFrame2 ? [FX[1] + 30, FY + 70] : undefined;
  out.push(first ? guide(MX, MY, 'draws', [FX[0] + 60, FY + 60]) : celebrate || f.result ? guide(MX, MY, 'cheer') : to ? guide(MX, MY, 'points', to) : guide(MX, MY, 'idle'));
  return out;
}

export const isValidP = (p: P) => (p.op === '+' || p.op === '-') && isValid(p.op, p.a, p.b);
export function clamp(p: P): P {
  const op: Op = p.op === '-' ? '-' : '+';
  const [a, b] = clampPair(op, Number(p.a), Number(p.b));
  return { a, b, op };
}

export function build(p: P, _S?: any): CoreFrame[] {
  const f = buildFrames(p.op, p.a, p.b);
  return f.map((fr, s) => ({ items: items(fr, p.op, s, f[s - 1]) }));
}

export const vars = (p: P, _S?: any) => stepVars(p.op, p.a, p.b);
const part = (p: P, S: any) => (p.op === '+' ? S.add : S.sub);
export const labels = (p: P, S: any): string[] => part(p, S).steps.map((x: string) => fill(x, vars(p)));

/** Какие фишки ребёнок перекладывает сам: те, что в следующем кадре переезжают или уходят. */
export function tapKeys(p: P, step: number): string[] {
  const f = buildFrames(p.op, p.a, p.b);
  if (step >= STEPS - 1 || !(f[step].hlCells.length || f[step].chips.some((c) => c.hl))) return [];
  const next = new Map(f[step + 1].chips.map((c) => [c.id, c]));
  return f[step].chips.filter((c) => { const n = next.get(c.id)!; return n.gone !== c.gone || n.frame !== c.frame || n.cell !== c.cell; }).map((c) => c.id);
}

export const anim: Anim<P> = {
  viewBox: VIEWBOX,
  isValid: isValidP,
  clamp,
  build,
  labels,
  vars,
  ranges: (p) => ({ a: aRange(p.op), b: bRange(p.op, p.a) }),
  taps(p, S, step) {
    const keys = tapKeys(p, step);
    return keys.length ? { keys, hint: fill(part(p, S).tap[step] ?? '', vars(p)) } : null;
  },
  tapFrame(p, _S, step, done) {
    const f = buildFrames(p.op, p.a, p.b);
    const next = new Map(f[step + 1].chips.map((c) => [c.id, c]));
    const mid: Frame = { ...f[step], chips: f[step].chips.map((c) => (done.includes(c.id) ? next.get(c.id)! : c)) };
    mid.hlCells = mid.hlCells.filter((cell) => !mid.chips.some((c) => c.frame === 1 && c.cell === cell && !c.gone));
    return items(mid, p.op, step || 1, f[step]);
  },
};
export const initAll = () => mountAll('make-ten', anim);
