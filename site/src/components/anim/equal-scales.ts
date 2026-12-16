/* Анимация «Равно как весы»: слева выражение a + b (две группы цветов), справа a + b фишек, весы ровно.
   Убрали одну фишку слева: весы наклонились, «теперь не равно». */
import { clampInt, fill, mountAll, type Anim, type Frame, type Item } from './anim-core';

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
const PAN = `M0 0 L-56 ${DROP} M0 0 L56 ${DROP} M-62 ${DROP} H62 Q58 ${DROP + 20} 36 ${DROP + 20} H-36 Q-58 ${DROP + 20} -62 ${DROP} Z`;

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
    const e = ends(rot[s]);
    const items: Item[] = [
      { k: 'post', kind: 'p', x: 0, y: 0, d: `M${PIVOT[0]} ${PIVOT[1]} V215 M165 215 H255`, cls: 'f-none s-ink sw4 rr' },
      { k: 'beam', kind: 'p', x: PIVOT[0], y: PIVOT[1], rot: rot[s], d: `M-${HALF} 0 H${HALF}`, cls: 'f-none s-ink sw6 rr' },
      { k: 'panL', kind: 'p', x: e.l[0], y: e.l[1], d: PAN, cls: 'f-lav s-ink sw2 rr' },
      { k: 'panR', kind: 'p', x: e.r[0], y: e.r[1], d: PAN, cls: 'f-lav s-ink sw2 rr' },
    ];
    leftOffs.forEach(([dx, dy], i) => {
      const gone = removed[s] && i === a + b - 1;
      items.push({ k: `l${i}`, kind: 'c', x: e.l[0] + dx, y: e.l[1] + dy - (gone ? 40 : 0), r: 7.5, o: gone ? 0 : 1, cls: i < a ? 'f-ink s-ink sw1' : 'f-violet s-violet sw1' });
    });
    rs.forEach(([dx, dy], j) => {
      items.push({ k: `r${j}`, kind: 'c', x: e.r[0] + dx, y: e.r[1] + dy - (rightOn[s] ? 0 : 30), r: 7.5, o: rightOn[s] ? 1 : 0, cls: 'f-soft s-ink sw1' });
    });
    items.push(
      { k: 'pivot', kind: 'c', x: PIVOT[0], y: PIVOT[1], r: 8, cls: 'f-violet s-ink sw2' },
      { k: 'top', kind: 't', x: 210, y: 30, text: top[s], cls: topCls[s] },
      { k: 'cl', kind: 't', x: 62, y: 240, text: String(removed[s] ? sum - 1 : sum), cls: 't-num t-ink' },
      { k: 'cr', kind: 't', x: 358, y: 240, text: rightOn[s] ? String(sum) : '0', cls: 't-num t-ink' },
    );
    frames.push({ items });
  }
  return frames;
}

export function labels(p: P, S: any): string[] {
  const v = vars(p);
  return S.steps.map((s: string) => fill(s, v));
}

export const anim: Anim<P> = { viewBox: VIEWBOX, isValid, clamp, build, labels, vars };
export const initAll = () => mountAll('equal-scales', anim);
