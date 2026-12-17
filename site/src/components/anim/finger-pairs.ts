/* Анимация «Пары до 10 на пальцах»: маскот рисует две детские ладошки, ребёнок загибает k пальцев, остаётся 10 − k. Пара для k это 10 − k. */
import { clampInt, fill, mountAll, plural, roundRect, type Anim, type Frame, type Item } from './anim-core';
import { drawn, guide, scene, sparks } from './anim-art';

export interface P { k: number }

export const VIEWBOX = '0 0 420 244';
export const STEPS = 5;
export const KMIN = 1;
export const KMAX = 9;

export const isValid = (p: P) => Number.isInteger(p.k) && p.k >= KMIN && p.k <= KMAX;
export const clamp = (p: P): P => ({ k: clampInt(p.k, KMIN, KMAX) });

export function vars(p: P, S: any): Record<string, number | string> {
  const lang = S.lang ?? 'ru';
  const f = S.forms?.finger ?? ['', '', ''];
  return { k: p.k, p: 10 - p.k, ten: 10, kFingers: plural(p.k, f, lang), pFingers: plural(10 - p.k, f, lang) };
}

/** Длины пальцев одной руки слева направо: мизинец, безымянный, средний, указательный, большой. */
const LEFT_LEN = [46, 58, 66, 60, 40];
const LEN = [...LEFT_LEN, ...[...LEFT_LEN].reverse()];
/** Основание пальца и наклон: большие пальцы растут сбоку ладони и смотрят в стороны. */
const LEFT_POS: [number, number, number][] = [[36, 122, -9], [62, 118, -4], [88, 117, 0], [114, 119, 5], [143, 146, 34]];
export const POS: [number, number, number][] = [...LEFT_POS, ...[...LEFT_POS].reverse().map(([x, y, r]): [number, number, number] => [420 - x, y, -r])];
const FOLD = 0.3;
const EDGE = '#a2603a';
const fingerD = (len: number) => `M-11.5 2V${-(len - 11.5)}A11.5 11.5 0 0 1 11.5 ${-(len - 11.5)}V2Z`;
const fingerHtml = (len: number, folded: boolean) =>
  `<path class="an-ring" d="M-15 4V${-(len - 11.5)}A15 15 0 0 1 15 ${-(len - 11.5)}V4"/><path d="${fingerD(len)}" fill="url(#${folded ? 'an-gsk2' : 'an-gsk'})" stroke="${EDGE}" stroke-width="1.7" stroke-linejoin="round"/>` +
  (folded ? `<path d="M-7 ${-len * 0.45}h14" stroke="${EDGE}" stroke-width="1.5" stroke-linecap="round" opacity=".7"/>` : `<path d="M-6.5 ${-(len - 13)}V${-(len - 6)}A6.5 6.5 0 0 1 6.5 ${-(len - 6)}V${-(len - 13)}Z" fill="#fff" opacity=".55"/><path d="M-5 ${-len * 0.36}h10" stroke="${EDGE}" stroke-width="1.2" stroke-linecap="round" opacity=".45"/>`);
/** Ладонь с фиолетовым рукавом худи. */
const PALM =
  `<path d="M-34 48H34V64H-34Z" fill="#8239ff" stroke="#040725" stroke-width="2" stroke-linejoin="round"/><path d="M-38 42H38V55H-38Z" fill="#6a2bd9" stroke="#040725" stroke-width="2" stroke-linejoin="round"/>` +
  `<path d="M-66 -12Q-68 46 -30 46H30Q68 46 66 -12Q40 -24 0 -24T-66 -12Z" fill="url(#an-gsk)" stroke="${EDGE}" stroke-width="1.8" stroke-linejoin="round"/><path d="M-30 8Q0 22 30 8" fill="none" stroke="${EDGE}" stroke-width="1.3" stroke-linecap="round" opacity=".4"/>`;
const MX = 210, MY = 200;

export function build(p: P, S: any): Frame[] {
  if (!isValid(p)) throw new Error(`finger-pairs: недопустимо k=${p.k}`);
  const { k } = p, left = 10 - k;
  const frames: Frame[] = [];
  for (let step = 0; step < STEPS; step++) {
    const folded = step >= 1, first = step === 0;
    const items: Item[] = [
      scene(420, 244),
      { k: 'palmL', kind: 'g', x: 89, y: 144, html: PALM, cls: '', ...drawn(first) },
      { k: 'palmR', kind: 'g', x: 331, y: 144, html: PALM, cls: '', sx: -1, ...drawn(first, 150) },
    ];
    for (let i = 0; i < 10; i++) {
      const isFolded = folded && i < k;
      const [x, y, rot] = POS[i];
      items.push({ k: `f${i}`, kind: 'g', x, y, rot, html: fingerHtml(LEN[i], isFolded), cls: isFolded ? 'fold' : step >= 3 && i >= k ? 'hl' : '', sy: isFolded ? FOLD : 1, ...(first ? drawn(true, 300 + i * 90) : { delay: step === 1 && i < k ? i * 70 : 0 }) });
    }
    for (let i = 0; i < 10; i++) {
      const isFolded = folded && i < k;
      const [x, y, rot] = POS[i], t = (rot * Math.PI) / 180, len = LEN[i] * (isFolded ? FOLD : 1) + 9;
      let text = '', o = 0, cls = 't-tick t-ink', on = false;
      if (i < k && step >= 2) { text = String(i + 1); o = 1; on = step === 2; }
      if (i >= k && step >= 3) { text = String(i - k + 1); o = 1; cls = 't-tick t-violet'; on = step === 3; }
      items.push({ k: `n${i}`, kind: 't', x: x + Math.sin(t) * len, y: y - Math.cos(t) * len + 2, text, cls, o, fx: on ? 'pop' : '', delay: on ? (i < k ? i : i - k) * 160 : 0 });
    }
    const cap = step === 2 ? `${S.folded}: ${k}` : step === 3 ? `${S.folded}: ${k}, ${S.left}: ${left}` : step === 4 ? `${k} + ${left} = 10` : '';
    items.push(
      { k: 'capb', kind: 'p', x: 210, y: 224, d: roundRect(step === 3 ? 290 : 200, 30, 14), cls: step === 4 ? 'card card-res' : 'card', o: cap ? 1 : 0 },
      { k: 'cap', kind: 't', x: 210, y: 231, text: cap, cls: step === 4 ? 't-res' : 't-md t-ink', o: cap ? 1 : 0, fx: cap ? (step % 2 ? 'pop' : 'hop2') : '' },
      ...sparks('_sp', 210, 150, 60, 46, step === 4),
      first ? guide(MX, MY, 'draws', [120, 130], 0.85) : step === 1 || step === 2 ? guide(MX, MY, 'points', [POS[Math.min(k, 4) - 1][0], 110], 0.85) : step === 3 ? guide(MX, MY, 'points', [POS[Math.max(k, 5)][0], 110], 0.85) : guide(MX, MY, 'cheer', undefined, 0.85),
    );
    frames.push({ items });
  }
  return frames;
}

export function labels(p: P, S: any): string[] {
  const v = vars(p, S);
  return S.steps.map((s: string) => fill(s, v));
}

export const anim: Anim<P> = {
  viewBox: VIEWBOX, isValid, clamp, build, labels, vars,
  // шаг 0: ребёнок сам загибает k пальцев
  taps: (p, S, step) => (step === 0 ? { keys: Array.from({ length: p.k }, (_, i) => `f${i}`), hint: fill(S.tap, vars(p, S)) } : null),
};
export const initAll = () => mountAll('finger-pairs', anim);
