/* Цель полёта маскота без дрожи (чистые функции, тест: tests/mascot-steady.test.ts).
   Без них цель скакала между местом у рисунка и полем: решение «у рисунка или на поле» зависело от положения
   на ±1 px прокрутки, а тело, долетев до границы, само меняло решение обратно. */

export const HYST = 24; // px: решение «у рисунка» держится, пока граница не ушла дальше этого

/** Встать у рисунка (side) или держаться поля. was: решение прошлого кадра (гистерезис HYST).
    y: центр кадра у рисунка, hh: высота кадра, vh: высота окна. level: широкий экран, в колонку входим только
    на высоте рисунка: py = центр тела сейчас, top..bot = допустимые центры у рисунка. */
export function sideOf(was: boolean, y: number, hh: number, vh: number, level?: { py: number; top: number; bot: number }) {
  const m = was ? HYST : 0;
  const onScreen = y - hh / 2 >= 56 - m && y + hh / 2 <= vh - 4 + m;
  const side = onScreen && (!level || (level.py >= level.top - 3 - m && level.py <= level.bot + 3 + m));
  return { onScreen, side };
}

export interface Steady { x: number; dir: number; turns: number[]; until: number }
export const steady = (): Steady => ({ x: NaN, dir: 0, turns: [], until: 0 });

/** Цель по x: сдвиг меньше 8 px не меняет её; если за 2 с она 4+ раза сменила направление (любая будущая петля),
    замирает на 1,5 с. now: мс. */
export function steadyX(s: Steady, x: number, now: number): number {
  if (Number.isNaN(s.x)) return (s.x = x);
  if (now < s.until) return s.x;
  const d = x - s.x;
  if (Math.abs(d) < 8) return s.x;
  const dir = Math.sign(d);
  if (s.dir && dir !== s.dir) {
    s.turns = s.turns.filter((t) => now - t < 2000);
    s.turns.push(now);
    if (s.turns.length >= 4) { s.turns = []; s.dir = 0; s.until = now + 1500; return s.x; }
  }
  s.dir = dir;
  return (s.x = x);
}
