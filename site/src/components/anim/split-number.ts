/* Анимация «Фишки не пропадают»: n фишек в одной кучке разъезжаются на две кучки a и b, потом съезжаются обратно.
   Цель: ученик видит, что n = a + b не меняет количество, фишки только лежат по-другому. */
import { clampInt, fill, grid, mountAll, plural, roundRect, type Anim, type Frame, type Item } from './anim-core';

export interface P { n: number; a: number }

export const VIEWBOX = '0 0 420 215';
export const STEPS = 5;
export const NMIN = 2;
export const NMAX = 10;

export const isValid = (p: P) => Number.isInteger(p.n) && Number.isInteger(p.a) && p.n >= NMIN && p.n <= NMAX && p.a >= 1 && p.a <= p.n - 1;
export const aRange = (n: number): [number, number] => [1, n - 1];
export function clamp(p: P): P {
  const n = clampInt(p.n, NMIN, NMAX);
  return { n, a: clampInt(p.a, 1, n - 1) };
}

export function vars(p: P, S: any): Record<string, number | string> {
  const f = S.forms?.chip ?? ['', '', ''];
  const lang = S.lang ?? 'ru';
  return { n: p.n, a: p.a, b: p.n - p.a, nChips: plural(p.n, f, lang), aChips: plural(p.a, f, lang), bChips: plural(p.n - p.a, f, lang) };
}

const cols = (m: number) => (m <= 3 ? Math.max(m, 1) : Math.ceil(m / 2));
const lay = (m: number, cx: number) => grid(m, cols(m), cx, 100, 30);

export function build(p: P, S: any): Frame[] {
  if (!isValid(p)) throw new Error(`split-number: недопустимо n=${p.n}, a=${p.a}`);
  const { n, a } = p, b = n - a;
  const pile = lay(n, 210), L = lay(a, 105), R = lay(b, 315);
  const c = cols(n), rows = Math.ceil(n / c);
  const resD = roundRect((c - 1) * 30 + 26 + 18, (rows - 1) * 30 + 26 + 18, 14);

  const frame = (split: boolean, colored: boolean, top: string, topCls: string, labels: boolean, cnt: string, cntCls: string, res: boolean): Frame => {
    const chips: Item[] = Array.from({ length: n }, (_, i) => {
      const pos = split ? (i < a ? L[i] : R[i - a]) : pile[i];
      const cls = !colored ? 'f-soft s-ink sw2' : i < a ? 'f-ink s-ink sw2' : 'f-violet s-violet sw2';
      return { k: `c${i}`, kind: 'c', x: pos[0], y: pos[1], r: 13, cls };
    });
    return {
      items: [
        { k: 'res', kind: 'p', x: 210, y: 100, d: resD, cls: 'f-none s-violet sw3', o: res ? 1 : 0 },
        ...chips,
        { k: 'top', kind: 't', x: 210, y: 36, text: top, cls: `t-num ${topCls}`, o: top ? 1 : 0 },
        { k: 'la', kind: 't', x: 105, y: 160, text: String(a), cls: 't-num t-ink', o: labels ? 1 : 0 },
        { k: 'lb', kind: 't', x: 315, y: 160, text: String(b), cls: 't-num t-violet', o: labels ? 1 : 0 },
        { k: 'cnt', kind: 't', x: 210, y: 200, text: cnt, cls: cntCls, o: 1 },
      ],
    };
  };
  const was = `${S.was} ${n}`;
  const expr = `${a} + ${b}`;
  return [
    frame(false, false, '', 't-ink', false, was, 't-md t-muted', false),
    frame(true, true, '', 't-ink', true, was, 't-md t-muted', false),
    frame(true, true, expr, 't-ink', true, was, 't-md t-muted', false),
    frame(false, true, expr, 't-ink', false, was, 't-md t-muted', false),
    frame(false, true, `${n} = ${expr}`, 't-res', false, `${S.was} ${n}, ${S.now} ${n}: ${S.same}`, 't-md t-violet', true),
  ];
}

export function labels(p: P, S: any): string[] {
  const v = vars(p, S);
  return S.steps.map((s: string) => fill(s, v));
}

export const anim: Anim<P> = { viewBox: VIEWBOX, isValid, clamp, build, labels, vars };
export const initAll = () => mountAll('split-number', anim);
