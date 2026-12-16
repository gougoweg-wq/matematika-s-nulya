/* Анимация «Переход через десяток»: человечек шагает по лестнице 0..20 по одной ступеньке за шаг,
   на десятке остановка. Если десяток не пройден насквозь, анимация так и говорит. */
import { clampInt, fill, mountAll, type Anim, type Frame, type Item, plural } from './anim-core';

export type Op = '+' | '-';
export interface P { a: number; b: number; op: Op }
export type WalkKind = 'cross' | 'land' | 'short' | 'past' | 'start';

export const VIEWBOX = '0 0 420 250';
const X = (v: number) => 10 + 20 * v;
const TY = (v: number) => 222 - 6 * v;
const BASE = 240;

export const aRange = (op: Op): [number, number] => (op === '+' ? [0, 19] : [1, 20]);
export const bRange = (op: Op, a: number): [number, number] => [1, Math.min(9, op === '+' ? 20 - a : a)];
export const endOf = (p: P) => (p.op === '+' ? p.a + p.b : p.a - p.b);
export const stepsCount = (p: P) => p.b + 2;

export function isValid(p: P): boolean {
  if (p.op !== '+' && p.op !== '-') return false;
  if (!Number.isInteger(p.a) || !Number.isInteger(p.b)) return false;
  if (p.a < 0 || p.a > 20 || p.b < 1 || p.b > 9) return false;
  const e = endOf(p);
  return e >= 0 && e <= 20;
}

export function clamp(p: P): P {
  const op: Op = p.op === '-' ? '-' : '+';
  const [amin, amax] = aRange(op);
  const a = clampInt(p.a, amin, amax);
  const [bmin, bmax] = bRange(op, a);
  return { a, b: clampInt(p.b, bmin, bmax), op };
}

/** Как путь относится к десятку: cross прошли насквозь, land пришли ровно на 10, start стартовали с 10,
    short не дошли до 10, past десяток уже позади (идём от него). */
export function kindOf(p: P): WalkKind {
  const end = endOf(p), lo = Math.min(p.a, end), hi = Math.max(p.a, end);
  if (p.a === 10) return 'start';
  if (end === 10) return 'land';
  if (lo < 10 && 10 < hi) return 'cross';
  const toward = p.op === '+' ? p.a < 10 : p.a > 10;
  return toward ? 'short' : 'past';
}

export const posAt = (p: P, s: number) => (p.op === '+' ? p.a + s : p.a - s);

export function vars(p: P, _S?: any): Record<string, number | string> {
  const need = Math.abs(10 - p.a);
  return { a: p.a, b: p.b, sign: p.op === '+' ? '+' : '−', res: endOf(p), need, rest: p.b - need };
}

const walker = 'M-7 -35 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 M0 -28 V-12 M0 -23 L-10 -14 M0 -23 L10 -14 M0 -12 L-7 0 M0 -12 L7 0';

function stairPath(): string {
  let d = `M0 ${BASE} V${TY(0)}`;
  for (let v = 0; v <= 20; v++) d += ` H${X(v) + 10}` + (v < 20 ? ` V${TY(v + 1)}` : '');
  return `${d} V${BASE} Z`;
}

export function build(p: P, S: any): Frame[] {
  if (!isValid(p)) throw new Error(`staircase: недопустимо ${p.a} ${p.op} ${p.b}`);
  const { a, b } = p, end = endOf(p), sign = p.op === '+' ? '+' : '−';
  const kind = kindOf(p);
  const total = stepsCount(p);
  const tickVals = [0, 5, 10, 15, 20].filter((v) => (v === 10 ? v !== a && v !== end : Math.abs(v - a) >= 2 && Math.abs(v - end) >= 2));

  const frames: Frame[] = [];
  for (let f = 0; f < total; f++) {
    const s = Math.min(f, b), pos = posAt(p, s), last = f === total - 1;
    const on10 = pos === 10;
    const items: Item[] = [
      { k: 'stairs', kind: 'p', x: 0, y: 0, d: stairPath(), cls: 'f-lav s-ink sw2 rr' },
      { k: 'hl10', kind: 'p', x: X(10), y: TY(10), d: `M-10 -62 H10 V${BASE - TY(10)} H-10 Z`, cls: 'f-soft s-violet sw2 dash', o: on10 ? 1 : 0.4 },
      ...tickVals.map((v): Item => ({ k: `tk${v}`, kind: 't', x: X(v), y: 232, text: String(v), cls: v === 10 ? 't-num t-ink' : 't-tick t-muted' })),
      { k: 'tkA', kind: 't', x: X(a), y: 232, text: String(a), cls: 't-num t-ink' },
      { k: 'tkE', kind: 't', x: X(end), y: 232, text: String(end), cls: 't-num t-violet', o: last ? 1 : 0 },
      { k: 'fs0', kind: 'c', x: X(a), y: TY(a) - 5, r: 6, cls: 'f-ink s-ink sw1' },
      ...Array.from({ length: b }, (_, i): Item => {
        const v = posAt(p, i + 1);
        return { k: `fs${i + 1}`, kind: 'c', x: X(v), y: TY(v) - 5, r: 5, cls: 'f-violet s-violet sw1', o: i + 1 <= s ? 1 : 0 };
      }),
      { k: 'man', kind: 'p', x: X(pos), y: TY(pos), d: walker, cls: 'f-paper s-violet sw3 rr' },
      { k: 'tag', kind: 't', x: 210, y: 62, text: on10 ? (kind === 'cross' ? S.stopSvg : S.exactSvg) : '', cls: 't-num t-violet', o: on10 ? 1 : 0 },
      { k: 'eq', kind: 't', x: 210, y: 30, text: f === 0 ? `${a} ${sign} ${b} = ?` : last ? `${a} ${sign} ${b} = ${end}` : `${a} ${sign} ${s} = ${pos}`, cls: last ? 't-res' : 't-num t-ink' },
    ];
    frames.push({ items });
  }
  return frames;
}

/** vars + слово «ступенька» в нужной форме ({stairs}). */
export const withStairs = (p: P, S: any) => ({ ...vars(p), stairs: plural(p.b, S.stairForms, S.stairForms.length === 3 ? 'ru' : 'en') });

export function labels(p: P, S: any): string[] {
  if (!isValid(p)) throw new Error(`staircase: недопустимо ${p.a} ${p.op} ${p.b}`);
  const v = withStairs(p, S);
  const kind = kindOf(p);
  const out: string[] = [fill(p.op === '+' ? S.introUp : S.introDown, v)];
  for (let s = 1; s <= p.b; s++) {
    const pos = posAt(p, s);
    out.push(fill(pos === 10 && kind === 'cross' ? S.stop : S.walk, { ...v, s, pos }));
  }
  out.push(fill(S.end[kind], v));
  return out;
}

export const anim: Anim<P> = { viewBox: VIEWBOX, isValid, clamp, build, labels, vars };
export const initAll = () => mountAll('staircase', anim);
