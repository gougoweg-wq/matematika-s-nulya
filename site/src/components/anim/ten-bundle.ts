/* Анимация «Связка палочек»: маскот рисует 10 разбросанных счётных палочек, ребёнок собирает их в пучок,
   резинка стягивает их в «1 десяток», рядом u отдельных палочек, потом число 1u с цифрами тех же цветов. */
import { clampInt, fill, mountAll, plural, roundRect, type Anim, type Frame, type Item } from './anim-core';
import { drawn, guide, scene, sparks, textW, use } from './anim-art';

export interface P { units: number }

export const VIEWBOX = '0 0 420 250';
export const STEPS = 5;
export const UMIN = 0;
export const UMAX = 9;

export const isValid = (p: P) => Number.isInteger(p.units) && p.units >= UMIN && p.units <= UMAX;
export const clamp = (p: P): P => ({ units: clampInt(p.units, UMIN, UMAX) });

/** Где лежат 10 палочек до связывания: x, y, поворот в градусах. */
export const SCATTER: [number, number, number][] = [
  [134, 84, -70], [170, 122, 35], [200, 80, 80], [238, 126, -20], [276, 84, 55],
  [152, 128, 12], [222, 96, -52], [184, 100, 68], [260, 118, -78], [304, 110, 24],
];
const BUNDLE_Y = 104, LOOSE_DX = 17;
/** Где стоят пучок и отдельные палочки: пока палочек рядом нет, пучок по центру; потом обе группы вместе по центру рисунка. */
const layout = (u: number, stage: number) => {
  if (stage < 3) return { bx: 210, lx: 210 };
  const wl = Math.max(LOOSE_DX * (u - 1) + 8, 100), left = 210 - (100 + 50 + wl) / 2; // пучок 100, промежуток 50, палочки wl (не уже подписи)
  return { bx: left + 50, lx: left + 150 + wl / 2 };
};
const STICK_SK = '<rect x="-3.6" y="-38" width="7.2" height="76" rx="3.4" pathLength="1"/>';
const BAND = '<rect x="-48" y="-7.5" width="96" height="15" rx="7.5" fill="#bbff2c" stroke="#040725" stroke-width="2"/><path d="M-40-3h80" stroke="#fff" stroke-opacity=".7" stroke-width="2" stroke-linecap="round"/>';
const MX = 44, MY = 242;

export function vars(p: P, S: any): Record<string, number | string> {
  const lang = S.lang ?? 'ru';
  return {
    u: p.units, number: 10 + p.units,
    tens: plural(1, S.forms?.ten ?? ['', '', ''], lang),
    onesWord: plural(p.units, S.forms?.one ?? ['', '', ''], lang),
  };
}

function frameOf(p: P, S: any) {
  if (!isValid(p)) throw new Error(`ten-bundle: недопустимо units=${p.units}`);
  const u = p.units;
  const v = vars(p, S);
  const labTen = `1 ${v.tens}`, labOne = `${u} ${v.onesWord}`;
  // число 1u двумя цветами: две надписи, вместе по центру таблички
  const w1 = textW('1', 44), w0 = textW(String(u), 44), d1x = 210 - (w1 + w0) / 2 + w1 / 2, d0x = d1x + (w1 + w0) / 2;

  const frame = (stage: number, got?: string[]): Frame => {
    const first = stage === 0 && !got;
    const { bx, lx: looseC } = layout(u, stage), looseX = (i: number) => looseC + (i - (u - 1) / 2) * LOOSE_DX;
    const sticks: Item[] = SCATTER.map(([sx, sy, sr], i) => {
      const bundled = stage >= 1 || !!got?.includes(`s${i}`);
      return {
        k: `s${i}`, kind: 'g', html: use('an-sa'), sk: STICK_SK, cls: '',
        x: bundled ? bx + (i - 4.5) * 8.4 : sx, y: bundled ? BUNDLE_Y : sy, rot: bundled ? 0 : sr,
        ...(first ? drawn(true, i * 110) : { fx: stage === 1 && !got ? 'hop' : '', delay: stage === 1 && !got ? i * 45 : 0 }),
      };
    });
    const loose: Item[] = Array.from({ length: u }, (_, i) => ({
      k: `u${i}`, kind: 'g', html: use('an-sv'), sk: STICK_SK, cls: '',
      x: looseX(i), y: BUNDLE_Y, o: stage >= 3 ? 1 : 0, ...drawn(stage === 3, i * 130),
    }));
    const mascot = first ? guide(MX, MY, 'draws', [210, 110]) : stage === 1 ? guide(MX, MY, 'points', [bx, BUNDLE_Y + 30]) : stage === 2 ? guide(MX, MY, 'cheer') : stage === 3 ? guide(MX, MY, 'draws', [looseC, 150]) : stage === 4 ? guide(MX, MY, 'cheer') : guide(MX, MY, 'points', [bx, BUNDLE_Y + 30]);
    return {
      items: [
        scene(420, 250),
        { k: 'glow', kind: 'p', x: bx, y: BUNDLE_Y, d: roundRect(100, 90, 20), cls: 'f-none s-lime sw6', o: stage >= 2 ? 1 : 0, fx: stage === 2 ? 'flash' : '' },
        ...sticks,
        ...loose,
        { k: 'band', kind: 'g', x: bx, y: BUNDLE_Y, html: BAND, cls: '', o: stage >= 2 ? 1 : 0, sx: stage >= 2 ? 1 : 1.8, sy: stage >= 2 ? 1 : 1.6 },
        ...sparks('_sp', bx, BUNDLE_Y, 74, 60, stage === 2),
        { k: 'cnt', kind: 't', x: bx, y: 36, text: String(got?.length ?? 10), cls: 't-num t-ink', o: got?.length ? 1 : 0, fx: got?.length ? (got.length % 2 ? 'pop' : 'hop2') : '' },
        { k: 'lt', kind: 't', x: bx, y: 169, text: labTen, cls: 't-md t-ink', o: stage >= 2 ? 1 : 0, fx: stage === 2 ? 'pop' : '' },
        { k: 'lu', kind: 't', x: looseC, y: 169, text: labOne, cls: 't-md t-violet', o: stage >= 3 ? 1 : 0, ...drawn(stage === 3, 500) },
        { k: 'numb', kind: 'p', x: 210, y: 216, d: roundRect(120, 56, 18), cls: 'card card-res', o: stage >= 4 ? 1 : 0, sy: stage >= 4 ? 1 : 0.4 },
        { k: 'd1', kind: 't', x: d1x, y: 216, text: '1', cls: 't-big t-ink', o: stage >= 4 ? 1 : 0, fx: stage === 4 ? 'pop' : '' },
        { k: 'd0', kind: 't', x: d0x, y: 216, text: String(u), cls: 't-big t-violet', o: stage >= 4 ? 1 : 0, fx: stage === 4 ? 'pop' : '', delay: stage === 4 ? 180 : 0 },
        mascot,
      ],
    };
  };
  return frame;
}

export function build(p: P, S: any): Frame[] {
  const frame = frameOf(p, S);
  return Array.from({ length: STEPS }, (_, s) => frame(s));
}

export function labels(p: P, S: any): string[] {
  const v = vars(p, S);
  return S.steps.map((s: string) => fill(s, v));
}

const STICKS = SCATTER.map((_, i) => `s${i}`);
export const anim: Anim<P> = {
  viewBox: VIEWBOX, isValid, clamp, build, labels, vars,
  // шаг 0: ребёнок сам собирает 10 палочек и считает их; шаг 1: надевает резинку
  taps: (_p, S, step) => (step === 0 ? { keys: STICKS, hint: S.tap[0] } : step === 1 ? { keys: STICKS, hint: S.tap[1], need: 1 } : null),
  tapFrame: (p, S, _step, done) => frameOf(p, S)(0, done).items,
};
export const initAll = () => mountAll('ten-bundle', anim);
