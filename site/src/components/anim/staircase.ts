/* Анимация «Переход через десяток»: маскот шагает по лестнице 0..20 по одной ступеньке за шаг,
   на десятке остановка. Если десяток не пройден насквозь, анимация так и говорит. */
import { clampInt, fill, mountAll, roundRect, type Anim, type Frame, type Item, plural } from './anim-core';
import { drawn, guide, plateD, scene, sparks } from './anim-art';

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

function stairPath(): string {
  let d = `M0 ${BASE} V${TY(0)}`;
  for (let v = 0; v <= 20; v++) d += ` H${X(v) + 10}` + (v < 20 ? ` V${TY(v + 1)}` : '');
  return `${d} V${BASE} Z`;
}
/** Только верх ступенек: зелёная «травка». */
function treads(): string {
  let d = '';
  for (let v = 0; v <= 20; v++) d += `M${X(v) - 8} ${TY(v) + 2.5}H${X(v) + 8}`;
  return d;
}
const STAIRS = `<path d="${stairPath()}" fill="url(#an-gst)" stroke="#040725" stroke-width="2" stroke-linejoin="round"/><path d="${treads()}" stroke="#bbff2c" stroke-width="4" stroke-linecap="round"/>`;
const STAIRS_SK = `<path d="${stairPath()}" pathLength="1"/>`;
const CLOUD = '<path d="M-22 6a8 8 0 0 1 2-15.6 11 11 0 0 1 20.6-3.4 9 9 0 0 1 13.4 8.6 6 6 0 0 1-1 10.4Z" fill="#fff" stroke="#d6b6ff" stroke-width="1.5"/>';
const SUN = '<circle r="15" fill="#ffe27a" stroke="#f2b73f" stroke-width="2"/><circle cx="-5" cy="-5" r="4" fill="#fff" opacity=".6"/>';
/** Ракета-фишка: шагает по ступенькам вместо плоского маскота, когда на странице летает объёмный (класс m3-on). */
const ROCKET = '<g class="ms-alt" transform="translate(0 -4)"><path d="M-5-6Q-12-2-10 6L-4 1ZM5-6Q12-2 10 6L4 1Z" fill="#8239ff" stroke="#040725" stroke-width="1.4" stroke-linejoin="round"/><path d="M-3.4 2 0 12 3.4 2Z" fill="#ffb02e" stroke="#040725" stroke-width="1.2" stroke-linejoin="round"/><path d="M0-30Q9-19 6.4 2H-6.4Q-9-19 0-30Z" fill="#fff" stroke="#040725" stroke-width="1.6" stroke-linejoin="round"/><path d="M0-30Q5-24 6.3-18H-6.3Q-5-24 0-30Z" fill="#ff5a6e" stroke="#040725" stroke-width="1.4" stroke-linejoin="round"/><circle cy="-10.5" r="3.4" fill="#bbff2c" stroke="#040725" stroke-width="1.4"/></g>';
/** Флажок на ступеньке 10: здесь остановка. */
const FLAG = '<path d="M0 0V-44" stroke="#040725" stroke-width="2.4" stroke-linecap="round"/><path d="M1-44H25L19-36 25-28H1Z" fill="#bbff2c" stroke="#040725" stroke-width="1.8" stroke-linejoin="round"/><text x="10.5" y="-36" text-anchor="middle" dominant-baseline="central" style="font:700 10px var(--font-head)" fill="#040725">10</text>';

export function build(p: P, S: any): Frame[] {
  if (!isValid(p)) throw new Error(`staircase: недопустимо ${p.a} ${p.op} ${p.b}`);
  const { a, b } = p, end = endOf(p), sign = p.op === '+' ? '+' : '−';
  const kind = kindOf(p);
  const total = stepsCount(p);
  const tickVals = [0, 5, 10, 15, 20].filter((v) => (v === 10 ? v !== a && v !== end : Math.abs(v - a) >= 2 && Math.abs(v - end) >= 2));
  const dir = p.op === '+' ? 1 : -1;

  const frames: Frame[] = [];
  for (let f = 0; f < total; f++) {
    const s = Math.min(f, b), pos = posAt(p, s), last = f === total - 1, first = f === 0;
    const on10 = pos === 10, nx = posAt(p, Math.min(s + 1, b));
    const pose = first ? 'points' : last ? 'cheer' : on10 && kind === 'cross' && f === s ? 'cheer' : 'idle';
    const man = guide(X(pos), TY(pos), pose, [X(pos) + dir * 40, TY(pos) - 24 - dir * 12], 0.52, 'man');
    const eqText = first ? `${a} ${sign} ${b} = ?` : last ? `${a} ${sign} ${b} = ${end}` : `${a} ${sign} ${s} = ${pos}`;
    const items: Item[] = [
      scene(420, 250, 'an-gsky'),
      { k: 'sun', kind: 'g', x: 46, y: 46, html: SUN, cls: '', ...drawn(first) },
      { k: 'cl1', kind: 'g', x: 120, y: 92, html: CLOUD, cls: '', s: 0.8, fx: 'drift' },
      { k: 'cl2', kind: 'g', x: 340, y: 84, html: CLOUD, cls: '', s: 1.1, fx: 'drift' },
      { k: 'stairs', kind: 'g', x: 0, y: 0, html: STAIRS, sk: STAIRS_SK, cls: '', ...drawn(first) },
      { k: 'hl10', kind: 'p', x: X(10), y: TY(10), d: `M-10 0 H10 V${BASE - TY(10) - 1} H-10 Z`, cls: on10 ? 'f-lime s-none' : 'f-lilac s-none', o: on10 ? 1 : 0.75, fx: on10 ? 'flash' : '' },
      { k: 'flag', kind: 'g', x: X(10) + 9, y: TY(10), html: FLAG, cls: '', ...drawn(first, 500), ...(on10 && !first ? { fx: 'shake' } : {}) },
      ...tickVals.map((v): Item => ({ k: `tk${v}`, kind: 't', x: X(v), y: 229, text: String(v), cls: v === 10 ? 't-tick t-ink' : 't-tick t-white' })),
      { k: 'tkA', kind: 't', x: X(a), y: 229, text: String(a), cls: a === 10 ? 't-tick t-ink' : 't-tick t-white' },
      { k: 'tkE', kind: 't', x: X(end), y: 229, text: String(end), cls: end === 10 ? 't-tick t-ink' : 't-tick t-lime', o: last ? 1 : 0, fx: last ? 'pop' : '' },
      { k: 'fs0', kind: 'c', x: X(a), y: TY(a) - 4, r: 4, cls: 'f-ink s-none', o: s > 0 ? 1 : 0 },
      ...Array.from({ length: b }, (_, i): Item => {
        const v = posAt(p, i + 1);
        return { k: `fs${i + 1}`, kind: 'c', x: X(v), y: TY(v) - 4, r: 4, cls: 'f-ink s-none', o: i + 1 < s ? 1 : 0 };
      }),
      { k: 'nx', kind: 'c', x: X(nx), y: TY(nx) - 12, r: 9, cls: 'f-paper s-violet sw3 dash np', o: s < b ? 0.95 : 0 },
      { ...man, html: `<g class="ms-2d">${man.html}</g>${ROCKET}`, fx: first ? man.fx : f <= b ? (f % 2 ? 'hop' : 'hop2') : 'jump' },
      ...sparks('_sp', X(end), TY(end) - 22, 30, 24, last, 5),
      { k: 'tag', kind: 't', x: 210, y: 57, text: on10 ? (kind === 'cross' ? S.stopSvg : S.exactSvg) : '', cls: 't-md t-violet', o: on10 ? 1 : 0, fx: on10 ? 'pop' : '' },
      { k: 'eqb', kind: 'p', x: 210, y: 28, d: plateD(eqText), cls: last ? 'card card-res' : 'card', ...drawn(first, 700) },
      { k: 'eq', kind: 't', x: 210, y: 28, text: eqText, cls: last ? 't-res' : 't-num t-ink', ...drawn(first, 800) },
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

export const anim: Anim<P> = {
  viewBox: VIEWBOX, isValid, clamp, build, labels, vars,
  // пока есть куда идти, ребёнок сам шагает: нажимает на кружок над следующей ступенькой
  taps: (p, S, step) => (step < p.b ? { keys: ['nx'], hint: S.tap } : null),
};
export const initAll = () => mountAll('staircase', anim);
