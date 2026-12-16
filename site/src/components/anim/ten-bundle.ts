/* Анимация «Связка палочек»: 10 разбросанных палочек стягиваются резинкой в связку «1 десяток»,
   рядом u отдельных палочек «u единиц», потом число 1u с цифрами тех же цветов. */
import { clampInt, fill, mountAll, plural, roundRect, type Anim, type Frame, type Item } from './anim-core';

export interface P { units: number }

export const VIEWBOX = '0 0 420 245';
export const STEPS = 5;
export const UMIN = 0;
export const UMAX = 9;

export const isValid = (p: P) => Number.isInteger(p.units) && p.units >= UMIN && p.units <= UMAX;
export const clamp = (p: P): P => ({ units: clampInt(p.units, UMIN, UMAX) });

/** Где лежат 10 палочек до связывания: x, y, поворот в градусах. */
export const SCATTER: [number, number, number][] = [
  [52, 98, -70], [80, 125, 35], [110, 92, 80], [140, 122, -20], [165, 95, 55],
  [70, 100, 10], [125, 108, -50], [95, 132, 70], [155, 128, -75], [180, 108, 25],
];
const BUNDLE_X = 110, BUNDLE_Y = 110, LOOSE_X0 = 250, LOOSE_DX = 16;
const looseX = (i: number) => LOOSE_X0 + LOOSE_DX * i;
const STICK = 'M-3 -38 H3 V38 H-3 Z';

export function vars(p: P, S: any): Record<string, number | string> {
  const lang = S.lang ?? 'ru';
  return {
    u: p.units, number: 10 + p.units,
    tens: plural(1, S.forms?.ten ?? ['', '', ''], lang),
    onesWord: plural(p.units, S.forms?.one ?? ['', '', ''], lang),
  };
}

export function build(p: P, S: any): Frame[] {
  if (!isValid(p)) throw new Error(`ten-bundle: недопустимо units=${p.units}`);
  const u = p.units;
  const v = vars(p, S);
  const labTen = `1 ${v.tens}`, labOne = `${u} ${v.onesWord}`;
  const looseC = u > 0 ? looseX((u - 1) / 2) : looseX(2);

  const frame = (stage: number): Frame => {
    const bundled = stage >= 1;
    const sticks: Item[] = SCATTER.map(([sx, sy, sr], i) => ({
      k: `s${i}`, kind: 'p', d: STICK, cls: 'f-ink s-ink sw1',
      x: bundled ? BUNDLE_X + (i - 4.5) * 8 : sx, y: bundled ? BUNDLE_Y : sy, rot: bundled ? 0 : sr,
    }));
    const loose: Item[] = Array.from({ length: u }, (_, i) => ({
      k: `u${i}`, kind: 'p', d: STICK, cls: 'f-violet s-violet sw1',
      x: looseX(i), y: stage >= 3 ? BUNDLE_Y : BUNDLE_Y + 30, o: stage >= 3 ? 1 : 0,
    }));
    return {
      items: [
        ...sticks,
        ...loose,
        { k: 'bo', kind: 'p', x: BUNDLE_X, y: BUNDLE_Y, d: roundRect(92, 14, 6), cls: 'f-none s-ink sw6', o: stage >= 2 ? 1 : 0 },
        { k: 'bi', kind: 'p', x: BUNDLE_X, y: BUNDLE_Y, d: roundRect(92, 14, 6), cls: 'f-none s-lime sw3', o: stage >= 2 ? 1 : 0 },
        { k: 'lt', kind: 't', x: BUNDLE_X, y: 175, text: labTen, cls: 't-num t-ink', o: stage >= 2 ? 1 : 0 },
        { k: 'lu', kind: 't', x: looseC, y: 175, text: labOne, cls: 't-num t-violet', o: stage >= 3 ? 1 : 0 },
        { k: 'd1', kind: 't', x: 190, y: 232, text: '1', cls: 't-big t-ink', o: stage >= 4 ? 1 : 0 },
        { k: 'd0', kind: 't', x: 230, y: 232, text: String(u), cls: 't-big t-violet', o: stage >= 4 ? 1 : 0 },
      ],
    };
  };
  return Array.from({ length: STEPS }, (_, s) => frame(s));
}

export function labels(p: P, S: any): string[] {
  const v = vars(p, S);
  return S.steps.map((s: string) => fill(s, v));
}

export const anim: Anim<P> = { viewBox: VIEWBOX, isValid, clamp, build, labels, vars };
export const initAll = () => mountAll('ten-bundle', anim);
