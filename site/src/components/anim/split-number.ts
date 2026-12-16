/* Анимация «Фишки не пропадают»: маскот рисует n фишек на тарелке, они разъезжаются на две тарелки a и b, потом съезжаются обратно.
   Цель: ученик видит, что n = a + b не меняет количество, фишки только лежат по-другому. */
import { clampInt, fill, grid, mountAll, plural, roundRect, type Anim, type Frame, type Item } from './anim-core';
import { CHIP_SK, drawn, guide, scene, sparks, use } from './anim-art';

export interface P { n: number; a: number }

export const VIEWBOX = '0 0 420 220';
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
const CY = 98, MX = 42, MY = 214;
const lay = (m: number, cx: number) => grid(m, cols(m), cx, CY, 31);
const plate = (w: number) => `<ellipse cy="5" rx="${w / 2}" ry="44" fill="#040725" opacity=".1"/><ellipse rx="${w / 2}" ry="44" fill="#fff" stroke="#040725" stroke-width="2"/><ellipse rx="${w / 2 - 9}" ry="35" fill="none" stroke="#d6b6ff" stroke-width="2"/>`;

export function build(p: P, S: any): Frame[] {
  if (!isValid(p)) throw new Error(`split-number: недопустимо n=${p.n}, a=${p.a}`);
  const { n, a } = p, b = n - a;
  const pile = lay(n, 210), L = lay(a, 112), R = lay(b, 312);
  const was = `${S.was} ${n}`;
  const expr = `${a} + ${b}`;

  const frame = (step: number): Frame => {
    const split = step === 1 || step === 2, colored = step >= 1, first = step === 0, last = step === 4;
    const chips: Item[] = Array.from({ length: n }, (_, i) => {
      const pos = split ? (i < a ? L[i] : R[i - a]) : pile[i];
      return {
        k: `c${i}`, kind: 'g', x: pos[0], y: pos[1], cls: '', sk: CHIP_SK,
        html: use(!colored ? 'an-cn' : i < a ? 'an-ca' : 'an-cv'),
        ...(first ? drawn(true, 250 + i * 110) : { fx: step === 1 || step === 3 ? (step === 1 ? 'hop' : 'hop2') : '', delay: step === 1 || step === 3 ? i * 50 : 0 }),
      };
    });
    const top = step === 2 || step === 3 ? expr : last ? `${n} = ${expr}` : '';
    const mascot = first ? guide(MX, MY, 'draws', [200, 120]) : step === 1 ? guide(MX, MY, 'points', [112, CY]) : step === 2 ? guide(MX, MY, 'draws', [200, 40]) : step === 3 ? guide(MX, MY, 'points', [210, CY]) : guide(MX, MY, 'cheer');
    return {
      items: [
        scene(420, 220),
        { k: 'pc', kind: 'g', x: 210, y: CY, html: plate(196), cls: '', o: split ? 0 : 1, sx: split ? 0.6 : 1, ...drawn(first) },
        { k: 'pl', kind: 'g', x: 112, y: CY, html: plate(150), cls: '', o: split ? 1 : 0, sx: split ? 1 : 0.6 },
        { k: 'pr', kind: 'g', x: 312, y: CY, html: plate(150), cls: '', o: split ? 1 : 0, sx: split ? 1 : 0.6 },
        { k: 'res', kind: 'p', x: 210, y: CY, d: roundRect(210, 100, 50), cls: 'f-none s-lime sw10', o: last ? 0.9 : 0, fx: last ? 'flash' : '' },
        ...chips,
        ...sparks('_sp', 210, CY, 120, 58, last),
        { k: 'top', kind: 't', x: 210, y: 36, text: top, cls: last ? 't-res' : 't-num t-ink', o: top ? 1 : 0, fx: step === 2 ? 'draw' : last ? 'pop' : '' },
        { k: 'la', kind: 't', x: 112, y: 166, text: String(a), cls: 't-num t-ink', o: split ? 1 : 0, fx: step === 1 ? 'pop' : '' },
        { k: 'lb', kind: 't', x: 312, y: 166, text: String(b), cls: 't-num t-violet', o: split ? 1 : 0, fx: step === 1 ? 'pop' : '', delay: step === 1 ? 150 : 0 },
        { k: 'cnt', kind: 't', x: 240, y: 204, text: last ? `${S.was} ${n}, ${S.now} ${n}: ${S.same}` : was, cls: last ? 't-md t-violet' : 't-md t-muted', ...drawn(first, 900) },
        mascot,
      ],
    };
  };
  return Array.from({ length: STEPS }, (_, s) => frame(s));
}

export function labels(p: P, S: any): string[] {
  const v = vars(p, S);
  return S.steps.map((s: string) => fill(s, v));
}

const chipKeys = (p: P) => Array.from({ length: p.n }, (_, i) => `c${i}`);
export const anim: Anim<P> = {
  viewBox: VIEWBOX, isValid, clamp, build, labels, vars,
  // шаг 0: ребёнок сам раскладывает фишки по двум тарелкам; шаг 2: сдвигает обратно одним нажатием
  taps: (p, S, step) => (step === 0 ? { keys: chipKeys(p), hint: S.tap[0] } : step === 2 ? { keys: chipKeys(p), hint: S.tap[1], need: 1 } : null),
  tapFrame(p, S, _step, done) {
    const f = build(p, S);
    const next = new Map(f[1].items.map((i) => [i.k, i]));
    // тарелки появляются с первой же фишкой, подписи с числами ждут конца
    return f[0].items.map((i) => (done.includes(i.k) || /^p[clr]$/.test(i.k) ? { ...next.get(i.k)!, fx: i.k.startsWith('c') ? 'hop' : '', delay: 0 } : { ...i, fx: '' }));
  },
};
export const initAll = () => mountAll('split-number', anim);
