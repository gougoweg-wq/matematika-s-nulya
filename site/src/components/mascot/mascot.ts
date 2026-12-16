/* Маскот RTS: официальный персонаж школы, лаймовый инопланетянин в фиолетовом худи с ракетой на груди.
   Чистые функции SVG-разметки, без градиентов и id, поэтому его можно вставлять сколько угодно раз на страницу.
   Подошвы в точке (0, 0), рост 66. */

export type Pose = 'idle' | 'points' | 'draws' | 'cheer' | 'think' | 'oops';
export const POSES: Pose[] = ['idle', 'points', 'draws', 'cheer', 'think', 'oops'];
export const VIEWBOX = '-30 -70 60 74';

const N = '#040725', LIME = '#c2ff2c', LIME2 = '#9fdc12', VIO = '#8239ff', VIO2 = '#6a2bd9', INK = '#0b0b16';

/** Низ: тень, ноги, кеды, худи с карманом и капюшоном сзади, шнурки, ракета на груди. */
export const BODY =
  `<ellipse cy="1.4" rx="14" ry="2.8" fill="${N}" opacity=".15"/>` +
  `<path d="M-8.5-11h6.5v9h-6.5ZM2-11h6.5v9H2Z" fill="#2b2470" stroke="${N}" stroke-width="1.4" stroke-linejoin="round"/>` +
  `<path d="M-10.5-.2q0-3.6 4.6-3.6t4.6 3.6ZM1.3-.2q0-3.6 4.6-3.6t4.6 3.6Z" fill="#fff" stroke="${N}" stroke-width="1.5" stroke-linejoin="round"/>` +
  `<path d="M-15-25Q-17-31-9-33H9Q17-31 15-25Z" fill="${VIO2}" stroke="${N}" stroke-width="1.8" stroke-linejoin="round"/>` +
  `<path d="M-12.5-29Q-15-13-12.5-8.5H12.5Q15-13 12.5-29Z" fill="${VIO}" stroke="${N}" stroke-width="1.8" stroke-linejoin="round"/>` +
  `<path d="M-7-10.5q0-4 3-4.6h8q3 .6 3 4.6" fill="${VIO2}" stroke="${N}" stroke-width="1.2" stroke-linejoin="round"/>` +
  `<path d="M-2.6-27v6.4M2.6-27v7.6" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>` +
  `<g transform="translate(7.4 -19.5) rotate(42)"><path d="M-1.1 2.6 0 5.2 1.1 2.6Z" fill="#ffb02e"/><path d="M0-4.2Q2.2-1.6 1.6 2.8H-1.6Q-2.2-1.6 0-4.2Z" fill="#fff" stroke="${N}" stroke-width=".7"/><path d="M0-4.2Q1.2-2.8 1.5-1.6H-1.5Q-1.2-2.8 0-4.2Z" fill="#ff5a6e"/></g>`;

/** Голова-капля: широкая сверху, узкий подбородок. Лицо рисуется отдельно. */
export const HEAD =
  `<path d="M0-67C14-67 22-57 22-47 22-37 9-26.5 0-26.5S-22-37-22-47C-22-57-14-67 0-67Z" fill="${LIME}" stroke="${N}" stroke-width="2" stroke-linejoin="round"/>` +
  `<path d="M19.6-42C17-34 7-27.6 0-27.6S-17-34-19.6-42C-14-34.5-6-30.6 0-30.6S14-34.5 19.6-42Z" fill="${LIME2}" opacity=".55"/>` +
  `<path d="M-15-56Q-11-63-4-64" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2.2" stroke-linecap="round"/>`;

const SH: [number, number][] = [[-12, -26], [12, -26]]; // плечи: левое, правое
const r2 = (v: number) => Math.round(v * 10) / 10;

const sleeve = (d: string, hx: number, hy: number, extra = '') =>
  `<path d="${d}" fill="none" stroke="${N}" stroke-width="8.6" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${VIO}" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>${extra}<circle cx="${hx}" cy="${hy}" r="3.7" fill="${LIME}" stroke="${N}" stroke-width="1.6"/>`;

/** Рука от плеча под углом deg (0 вправо, 90 вниз) длиной len, с ладошкой. tool: маркер в руке. */
function arm(side: 0 | 1, deg: number, len = 11, tool = false): string {
  const [sx, sy] = SH[side], t = (deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  const ex = r2(sx + c * len), ey = r2(sy + s * len);
  const mk = tool
    ? `<path d="M${ex} ${ey}L${r2(ex + c * 11)} ${r2(ey + s * 11)}" stroke="${N}" stroke-width="5.6" stroke-linecap="round"/><path d="M${ex} ${ey}L${r2(ex + c * 7.5)} ${r2(ey + s * 7.5)}" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`
    : '';
  return `<g class="ms-arm ms-arm${side}${tool ? ' ms-pen' : ''}" style="transform-origin:${sx}px ${sy}px">${sleeve(`M${sx} ${sy}L${ex} ${ey}`, ex, ey, mk)}</g>`;
}

/** Большой миндалевидный глаз с бликами. dir: −1 левый, 1 правый. squash: прищур. look: сдвиг бликов. */
function eye(dir: -1 | 1, squash = 1, look: [number, number] = [0, 0]): string {
  const [lx, ly] = look;
  return `<g transform="translate(${dir * 9.6} -45.5) rotate(${dir * 24}) scale(1 ${squash})"><path d="M0-9.6C5.8-9.6 7.2-2.6 4.6 4 3 8.4-3 8.4-4.6 4-7.2-2.6-5.8-9.6 0-9.6Z" fill="${INK}" stroke="${N}" stroke-width=".8"/><ellipse cx="${r2(-dir * 1.6 + lx)}" cy="${r2(-4.6 + ly)}" rx="1.7" ry="2.7" fill="#fff"/><circle cx="${r2(dir * 1.6 + lx)}" cy="${r2(2.6 + ly)}" r=".9" fill="#fff" opacity=".75"/></g>`;
}

function face(pose: Pose, look: [number, number]): string {
  const eyes = (sq = 1, l = look) => `<g class="ms-eyes">${eye(-1, sq, l)}${eye(1, sq, l)}</g>`;
  if (pose === 'cheer') return eyes(1, [0, -0.6]) + `<path d="M-7.4-35.6Q0-33.4 7.4-35.6 5.6-28 0-28T-7.4-35.6Z" fill="${N}" stroke="${N}" stroke-width="1.3" stroke-linejoin="round"/><path d="M-6.2-34.9Q0-33 6.2-34.9L5.6-33Q0-31.4-5.6-33Z" fill="#fff"/><ellipse cy="-29.6" rx="2.6" ry="1.2" fill="#ff7fa3"/>`;
  if (pose === 'oops') return eyes(1.06, [0, 0.8]) + `<ellipse cy="-32.6" rx="2.3" ry="2.7" fill="${N}"/><path d="M17.5-60q2.6 4.2 0 5.6-2.6-1.4 0-5.6Z" fill="#8fd3ff" stroke="${N}" stroke-width=".9" stroke-linejoin="round"/>`;
  if (pose === 'think') return `<g class="ms-eyes">${eye(-1, 1, [0.8, -1.6])}${eye(1, 0.72, [0.8, -1.6])}</g><path d="M-3.2-33.4q3.4 2 6.6-.8" fill="none" stroke="${N}" stroke-width="1.7" stroke-linecap="round"/>`;
  return eyes() + `<path d="M-6.6-35.2Q0-32.2 6.8-35.8 2-27.4-6.6-35.2Z" fill="#fff" stroke="${N}" stroke-width="1.4" stroke-linejoin="round"/>`;
}

export interface Opts {
  /** Угол указывающей руки в градусах (0 вправо, −90 вверх). Влево показывает левая рука. */
  angle?: number;
  /** Сдвиг бликов в глазах, единицы viewBox. */
  look?: [number, number];
}

/** Руки для позы. */
export function arms(pose: Pose, o: Opts = {}): string {
  const a = o.angle ?? -30;
  const left = Math.cos((a * Math.PI) / 180) < 0;
  if (pose === 'points') return left ? arm(0, a, 13) + arm(1, 78) : arm(0, 102) + arm(1, a, 13);
  if (pose === 'draws') return left ? arm(0, a, 12, true) + arm(1, 78) : arm(0, 102) + arm(1, a, 12, true);
  if (pose === 'cheer') return arm(0, -118, 13) + arm(1, -62, 13);
  if (pose === 'think') return arm(0, 102) + `<g class="ms-arm ms-arm1">${sleeve('M12-26 18.5-22 13-30.5', 12.6, -31)}</g>`;
  if (pose === 'oops') return arm(0, 160, 11) + arm(1, 20, 11);
  return arm(0, 102) + arm(1, 78);
}

/** Руки, голова и лицо поверх BODY. */
export function parts(pose: Pose, o: Opts = {}, head = HEAD): string {
  const a = ((o.angle ?? -30) * Math.PI) / 180;
  const look: [number, number] = o.look ?? (pose === 'points' || pose === 'draws' ? [Math.cos(a) * 1.3, Math.sin(a) * 1.2] : [0, 0]);
  return arms(pose, o) + head + face(pose, look);
}

/** Весь маскот: содержимое для <svg viewBox={VIEWBOX}> или для <g>. */
export const inner = (pose: Pose, o: Opts = {}) => BODY + parts(pose, o);
