import { describe, expect, it } from 'vitest';
import { HYST, sideOf, steady, steadyX } from '../src/components/mascot3d/steady';

describe('маскот: цель полёта без дрожи', () => {
  const hh = 186, vh = 860;
  it('у края окна прокрутка ±1 px не меняет решение «у рисунка или на поле»', () => {
    // рисунок уезжает вверх: центр у рисунка y = 56 + hh/2 - s (s = сдвиг прокрутки), граница видимости при s = 0
    for (const start of [false, true]) {
      let was = sideOf(start, 56 + hh / 2, hh, vh).side;
      const first = was;
      for (let i = 0; i < 200; i++) { was = sideOf(was, 56 + hh / 2 - (i % 2 ? 1 : 0), hh, vh).side; expect(was).toBe(first); }
    }
  });
  it('широкий экран: тело у границы высоты рисунка, прокрутка ±1 px сторону не меняет', () => {
    const lvl = (py: number) => ({ py, top: 300, bot: 320 });
    let was = sideOf(false, 310, hh, vh, lvl(323)).side; // долетел до высоты рисунка
    expect(was).toBe(true);
    for (let i = 0; i < 200; i++) { was = sideOf(was, 310, hh, vh, lvl(323 + (i % 2 ? 1 : -1))).side; expect(was).toBe(true); }
    expect(sideOf(true, 310, hh, vh, lvl(320 + 3 + HYST + 1)).side).toBe(false); // ушёл далеко: возвращается на поле
    expect(sideOf(false, 310, hh, vh, lvl(330)).side).toBe(false); // а входит только на высоте рисунка
  });
  it('сдвиг цели меньше 8 px не меняет её', () => {
    const s = steady();
    expect(steadyX(s, 1000, 0)).toBe(1000);
    for (let i = 1; i < 100; i++) expect(steadyX(s, 1000 + (i % 2 ? 7 : -7), i * 16)).toBe(1000);
    expect(steadyX(s, 1020, 2000)).toBe(1020);
  });
  it('цель скачет туда-сюда: после 4 смен направления за 2 с замирает на 1,5 с', () => {
    const s = steady();
    const xs = [1196, 979, 1196, 979, 1196, 979, 1196, 979];
    const out = xs.map((x, i) => steadyX(s, x, i * 100));
    expect(out.slice(0, 5)).toEqual([1196, 979, 1196, 979, 1196]); // три смены направления: пока слушается
    expect(out.slice(5)).toEqual([1196, 1196, 1196]); // четвёртая за 2 с: замер
    expect(steadyX(s, 979, 500 + 1499)).toBe(1196);
    expect(steadyX(s, 979, 500 + 1500)).toBe(979); // через 1,5 с снова слушается
  });
  it('плавное движение в одну сторону не замораживается', () => {
    const s = steady();
    for (let i = 0; i < 200; i++) expect(steadyX(s, 100 + i * 10, i * 16)).toBe(100 + i * 10);
  });
});
