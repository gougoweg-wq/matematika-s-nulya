/* Анимация «Пары до 10 на пальцах»: 10 пальцев, загибаем k, остаётся 10 − k. Пара для k это 10 − k. */
import { clampInt, fill, mountAll, plural, roundRect, type Anim, type Frame, type Item } from './anim-core';

export interface P { k: number }

export const VIEWBOX = '0 0 420 235';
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
const LEFT_LEN = [48, 60, 68, 62, 44];
const LEN = [...LEFT_LEN, ...[...LEFT_LEN].reverse()];
const FX = [...[45, 73, 101, 129, 157], ...[262, 290, 318, 346, 374]];
const BASE_Y = 130;
const FOLD = 0.28;
const finger = (len: number) => `M-11 0 V${-(len - 11)} A11 11 0 0 1 11 ${-(len - 11)} V0 Z`;

export function build(p: P, S: any): Frame[] {
  if (!isValid(p)) throw new Error(`finger-pairs: недопустимо k=${p.k}`);
  const { k } = p, left = 10 - k;
  const frames: Frame[] = [];
  for (let step = 0; step < STEPS; step++) {
    const folded = step >= 1;
    const items: Item[] = [
      { k: 'palmL', kind: 'p', x: 101, y: 152, d: roundRect(142, 56, 16), cls: 'f-lav s-ink sw2' },
      { k: 'palmR', kind: 'p', x: 318, y: 152, d: roundRect(142, 56, 16), cls: 'f-lav s-ink sw2' },
    ];
    for (let i = 0; i < 10; i++) {
      const isFolded = folded && i < k;
      const cls = isFolded ? 'f-ink s-ink sw2' : step >= 3 && i >= k ? 'f-violet s-violet sw2' : 'f-paper s-ink sw2';
      items.push({ k: `f${i}`, kind: 'p', x: FX[i], y: BASE_Y, d: finger(LEN[i]), cls, sy: isFolded ? FOLD : 1 });
    }
    for (let i = 0; i < 10; i++) {
      const isFolded = folded && i < k;
      const top = BASE_Y - LEN[i] * (isFolded ? FOLD : 1);
      let text = '', o = 0, cls = 't-tick t-ink';
      if (i < k && step >= 2) { text = String(i + 1); o = 1; }
      if (i >= k && step >= 3) { text = String(i - k + 1); o = 1; cls = 't-tick t-violet'; }
      items.push({ k: `n${i}`, kind: 't', x: FX[i], y: top - 8, text, cls, o });
    }
    const cap = step === 2 ? `${S.folded}: ${k}` : step === 3 ? `${S.folded}: ${k}, ${S.left}: ${left}` : step === 4 ? `${k} + ${left} = 10` : '';
    items.push({ k: 'cap', kind: 't', x: 210, y: 218, text: cap, cls: step === 4 ? 't-res' : 't-num t-ink', o: cap ? 1 : 0 });
    frames.push({ items });
  }
  return frames;
}

export function labels(p: P, S: any): string[] {
  const v = vars(p, S);
  return S.steps.map((s: string) => fill(s, v));
}

export const anim: Anim<P> = { viewBox: VIEWBOX, isValid, clamp, build, labels, vars };
export const initAll = () => mountAll('finger-pairs', anim);
