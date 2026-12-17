/* Анимация «Равно как весы»: маскот рисует настоящие весы с чашами на цепочках. Слева выражение a + b (две группы цветов), справа a + b фишек, весы ровно.
   Убрали одну фишку слева: весы наклонились, «теперь не равно». */
import { clampInt, fill, mountAll, type Anim, type Frame, type Item } from './anim-core';
import { CHIP_SK, drawn, guide, plateD, scene, sparks, use } from './anim-art';

export interface P { a: number; b: number }

export const VIEWBOX = '0 0 420 250';
export const STEPS = 5;
export const AMIN = 1, AMAX = 9, BMIN = 2, BMAX = 9;
export const TILT = 7; // градусы; плюс: правая чаша ниже

export const isValid = (p: P) => Number.isInteger(p.a) && Number.isInteger(p.b) && p.a >= AMIN && p.a <= AMAX && p.b >= BMIN && p.b <= BMAX;
export const clamp = (p: P): P => ({ a: clampInt(p.a, AMIN, AMAX), b: clampInt(p.b, BMIN, BMAX) });

export function vars(p: P, _S?: any): Record<string, number | string> {
  return { a: p.a, b: p.b, sum: p.a + p.b, left: p.a + p.b - 1, b1: p.b - 1 };
}

const PIVOT: [number, number] = [210, 70];
const HALF = 150, DROP = 85, COLS = 5, PITCH = 17;
const GOLD = 'fill="url(#an-ggo)" stroke="#040725" stroke-width="1.8" stroke-linejoin="round"';
/** Чаша на цепочках: точка подвеса в начале координат. */
const PAN = `<path d="M0 0 L-54 ${DROP} M0 0 L54 ${DROP}" fill="none" stroke="#040725" stroke-width="1.6" stroke-dasharray="3 2.4"/><path d="M-62 ${DROP} H62 Q58 ${DROP + 22} 34 ${DROP + 22} H-34 Q-58 ${DROP + 22} -62 ${DROP} Z" ${GOLD}/><path d="M-50 ${DROP + 5}H20" stroke="#fff" stroke-opacity=".6" stroke-width="2.4" stroke-linecap="round"/><circle r="3.4" ${GOLD}/>`;
const POST = `<ellipse cx="210" cy="222" rx="50" ry="5" fill="#040725" opacity=".14"/><path d="M205 70H215L218 208H202Z" ${GOLD}/><path d="M176 220Q178 206 196 206H224Q242 206 244 220Z" ${GOLD}/>`;
const BEAM = `<rect x="-${HALF + 6}" y="-5" width="${HALF * 2 + 12}" height="10" rx="5" ${GOLD}/><path d="M-${HALF - 6}-1.6H${HALF - 20}" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-linecap="round"/>`;
const PIVOT_HTML = `<circle r="9" fill="#8239ff" stroke="#040725" stroke-width="2"/><circle cx="-2.6" cy="-2.6" r="2.6" fill="#fff" opacity=".6"/>`;
const SMALL = 0.58; // фишка радиуса 7.5
const MX = 276, MY = 240;

/** Смещения фишек внутри чаши: группы друг над другом, строки по центру, нижняя строка у дна. */
export function stack(groups: number[]): [number, number][][] {
  let row = 0;
  return groups.map((g) => {
    const out: [number, number][] = [];
    for (let i = 0; i < g; i += COLS) {
      const m = Math.min(COLS, g - i);
      for (let c = 0; c < m; c++) out.push([(c - (m - 1) / 2) * PITCH, DROP - 9 - row * PITCH]);
      row++;
    }
    return out;
  });
}

export const ends = (rot: number): { l: [number, number]; r: [number, number] } => {
  const t = (rot * Math.PI) / 180;
  return { l: [PIVOT[0] - HALF * Math.cos(t), PIVOT[1] - HALF * Math.sin(t)], r: [PIVOT[0] + HALF * Math.cos(t), PIVOT[1] + HALF * Math.sin(t)] };
};

export function build(p: P, _S?: any): Frame[] {
  if (!isValid(p)) throw new Error(`equal-scales: недопустимо a=${p.a}, b=${p.b}`);
  const { a, b } = p, sum = a + b;
  const [la, lb] = stack([a, b]);
  const [rs] = stack([sum]);
  const leftOffs = [...la, ...lb];
  const frames: Frame[] = [];
  // по шагам: наклон, правая чаша загружена, убрана ли фишка, верхний текст
  const rot = [-TILT, 0, 0, TILT, TILT];
  const rightOn = [false, true, true, true, true];
  const removed = [false, false, false, true, true];
  const top = [`${a} + ${b} = ?`, `${a} + ${b} = ${sum}`, `${a} + ${b} = ${sum}`, `${a} + ${b - 1} ? ${sum}`, `${a} + ${b - 1} ≠ ${sum}`];
  const topCls = ['t-num t-ink', 't-num t-ink', 't-res', 't-num t-ink', 't-num t-bad'];
  for (let s = 0; s < STEPS; s++) {
    const e = ends(rot[s]), first = s === 0;
    const items: Item[] = [
      scene(420, 250),
      { k: 'post', kind: 'g', x: 0, y: 0, html: POST, cls: '', ...drawn(first) },
      { k: 'beam', kind: 'g', x: PIVOT[0], y: PIVOT[1], rot: rot[s], html: BEAM, cls: '', ...drawn(first, 200) },
      { k: 'panL', kind: 'g', x: e.l[0], y: e.l[1], html: PAN, cls: '', ...drawn(first, 400) },
      { k: 'panR', kind: 'g', x: e.r[0], y: e.r[1], html: PAN, cls: '', ...drawn(first, 550) },
    ];
    leftOffs.forEach(([dx, dy], i) => {
      const gone = removed[s] && i === a + b - 1;
      items.push({ k: `l${i}`, kind: 'g', x: e.l[0] + dx, y: e.l[1] + dy - (gone ? 60 : 0), s: SMALL, o: gone ? 0 : 1, html: use(i < a ? 'an-ca' : 'an-cv'), sk: CHIP_SK, cls: '', ...drawn(first, 700 + i * 60) });
    });
    rs.forEach(([dx, dy], j) => {
      items.push({ k: `r${j}`, kind: 'g', x: e.r[0] + dx, y: e.r[1] + dy - (rightOn[s] ? 0 : 60), s: SMALL, o: rightOn[s] ? 1 : 0, html: use('an-cn'), cls: '', delay: s === 1 ? j * 35 : 0 });
    });
    items.push(
      { k: 'pivot', kind: 'g', x: PIVOT[0], y: PIVOT[1], html: PIVOT_HTML, cls: '', ...drawn(first, 200) },
      ...sparks('_sp', 210, 60, 150, 26, s === 1 || s === 2),
      { k: 'topb', kind: 'p', x: 210, y: 26, d: plateD(top[s]), cls: s === 2 ? 'card card-res' : s === 4 ? 'card card-bad' : 'card', ...drawn(first, 900) },
      { k: 'top', kind: 't', x: 210, y: 26, text: top[s], cls: topCls[s], fx: first ? 'draw' : s % 2 ? 'pop' : 'hop2', delay: first ? 1000 : 0 },
      // сумма слева появляется, когда есть с чем сравнить (правая чаша загружена), иначе ответ виден раньше вопроса
      { k: 'cl', kind: 't', x: PIVOT[0] - HALF, y: 232, text: String(removed[s] ? sum - 1 : sum), cls: 't-num t-ink', o: rightOn[s] ? 1 : 0, fx: s === 1 || s === 3 ? 'pop' : '' },
      { k: 'cr', kind: 't', x: PIVOT[0] + HALF, y: 232, text: rightOn[s] ? String(sum) : '0', cls: 't-num t-ink', fx: s === 1 ? 'pop' : '' },
      s === 0 ? guide(MX, MY, 'draws', [150, 120], 0.8) : s === 1 ? guide(MX, MY, 'cheer', undefined, 0.8) : s === 2 ? guide(MX, MY, 'points', [220, 40], 0.8) : s === 3 ? guide(MX, MY, 'oops', undefined, 0.8) : guide(MX, MY, 'think', undefined, 0.8),
    );
    frames.push({ items });
  }
  return frames;
}

export function labels(p: P, S: any): string[] {
  const v = vars(p);
  return S.steps.map((s: string) => fill(s, v));
}

export const anim: Anim<P> = {
  viewBox: VIEWBOX, isValid, clamp, build, labels, vars,
  // шаг 0: ребёнок сам кладёт фишки на правую чашу; шаг 2: сам снимает одну фишку слева
  taps: (p, S, step) => (step === 0 ? { keys: ['panR'], hint: fill(S.tap[0], vars(p)) } : step === 2 ? { keys: [`l${p.a + p.b - 1}`], hint: S.tap[1] } : null),
};
export const initAll = () => mountAll('equal-scales', anim);
