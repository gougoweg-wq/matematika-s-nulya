import { describe, expect, it } from 'vitest';
import { anim, build, clamp, endOf, isValid, kindOf, labels, posAt, stepsCount, aRange, bRange, vars, type Op, type P , withStairs } from '../src/components/anim/staircase';
import { fill, renderItems } from '../src/components/anim/anim-core';
import i18n from '../src/components/anim/staircase.i18n.json';
import { LANGS, noBraces, sameKeys, text } from './helpers';

const S = (l: 'ru' | 'en') => ({ ...i18n[l], lang: l });
const man = (f: any) => f.items.find((i: any) => i.k === 'man');

describe('staircase: 8 + 5', () => {
  const p: P = { a: 8, b: 5, op: '+' };
  const f = build(p, S('ru'));
  it('b + 2 кадров, человечек идёт по одной ступеньке', () => {
    expect(f).toHaveLength(7);
    expect(stepsCount(p)).toBe(7);
    const xs = f.map((fr) => (man(fr).x - 10) / 20);
    expect(xs).toEqual([8, 9, 10, 11, 12, 13, 13]);
  });
  it('на 10 остановка: подсветка и подпись', () => {
    expect(f[2].items.find((i) => i.k === 'hl10')!.o).toBe(1);
    expect(text(f[2], 'tag')).toBe('стоп, десяток!');
    expect(labels(p, S('ru'))).toEqual(['8 + 5. Идём вверх на 5 ступенек', 'Шаг 1. Мы на ступеньке 9', 'Шаг 2. Стоп, десяток! Прошли 2, осталось 3', 'Шаг 3. Мы на ступеньке 11', 'Шаг 4. Мы на ступеньке 12', 'Шаг 5. Мы на ступеньке 13', '8 + 5 = 13. Прошли через десяток: 2 и ещё 3']);
  });
  it('по лестнице идёт маскот, ребёнок шагает сам, на десятке и в конце радость', () => {
    expect(man(f[0]).html).toContain('#an-ms');
    expect(man(f[2]).cls).toBe('ms-cheer');
    expect(man(f[6]).cls).toBe('ms-cheer');
    expect(man(f[1]).fx).not.toBe(man(f[2]).fx); // прыжок запускается на каждом шаге
    for (let s = 0; s < 5; s++) expect(anim.taps!(p, S('ru'), s)).toEqual({ keys: ['nx'], hint: 'Нажми на кружок: шагни' });
    expect(anim.taps!(p, S('ru'), 5)).toBeNull();
    const nx = (n: number) => f[n].items.find((i) => i.k === 'nx')!;
    expect((nx(0).x - 10) / 20).toBe(9);
    expect(nx(5).o).toBe(0);
  });
  it('итог', () => {
    expect(text(f[6], 'eq')).toBe('8 + 5 = 13');
    expect(text(f[6], 'tkE')).toBe('13');
    expect(kindOf(p)).toBe('cross');
  });
});

describe('staircase: переход не нужен', () => {
  it('8 + 2: ровно на 10, это ещё не переход', () => {
    const p: P = { a: 8, b: 2, op: '+' };
    expect(kindOf(p)).toBe('land');
    expect(labels(p, S('ru')).at(-1)).toContain('Встали ровно на 10. Это ещё не переход');
    expect(labels(p, S('ru'))[2]).toBe('Шаг 2. Мы на ступеньке 10');
    expect(text(build(p, S('ru'))[2], 'tag')).toBe('ровно на 10');
  });
  it('8 + 1: до 10 не дошли', () => {
    const p: P = { a: 8, b: 1, op: '+' };
    expect(kindOf(p)).toBe('short');
    expect(labels(p, S('ru')).at(-1)).toContain('До 10 не дошли');
  });
  it('вниз: 13 − 5 переход, 12 − 2 ровно на 10, 15 − 3 не дошли, 8 − 3 десяток позади, 10 + 4 старт с 10', () => {
    expect(kindOf({ a: 13, b: 5, op: '-' })).toBe('cross');
    expect(kindOf({ a: 12, b: 2, op: '-' })).toBe('land');
    expect(kindOf({ a: 15, b: 3, op: '-' })).toBe('short');
    expect(kindOf({ a: 8, b: 3, op: '-' })).toBe('past');
    expect(kindOf({ a: 12, b: 3, op: '+' })).toBe('past');
    expect(kindOf({ a: 10, b: 4, op: '+' })).toBe('start');
  });
  it('13 − 5: идёт вниз 13, 12, 11, 10, 9, 8', () => {
    const f = build({ a: 13, b: 5, op: '-' }, S('ru'));
    expect(f.map((fr) => (man(fr).x - 10) / 20)).toEqual([13, 12, 11, 10, 9, 8, 8]);
    expect(text(f[3], 'tag')).toBe('стоп, десяток!');
    expect(text(f[6], 'eq')).toBe('13 − 5 = 8');
  });
});

describe('staircase: все допустимые входы', () => {
  it('ответ верный, шаги по одной ступеньке, подписи без {}, ключи кадров совпадают', () => {
    let n = 0;
    for (const op of ['+', '-'] as Op[]) {
      const [amin, amax] = aRange(op);
      for (let a = amin; a <= amax; a++) {
        const [bmin, bmax] = bRange(op, a);
        for (let b = bmin; b <= bmax; b++) {
          const p: P = { a, b, op };
          expect(isValid(p)).toBe(true);
          n++;
          const end = op === '+' ? a + b : a - b;
          expect(endOf(p)).toBe(end);
          for (const lang of LANGS) {
            const f = build(p, S(lang));
            expect(f).toHaveLength(b + 2);
            expect(sameKeys(f)).toBe(true);
            const pos = f.map((fr) => (man(fr).x - 10) / 20);
            for (let s = 0; s <= b; s++) expect(pos[s]).toBe(posAt(p, s));
            for (let s = 1; s <= b; s++) expect(Math.abs(pos[s] - pos[s - 1])).toBe(1);
            expect(pos[b + 1]).toBe(end);
            expect(text(f[b + 1], 'tkE')).toBe(String(end));
            expect(f[b + 1].items.find((i) => i.k === 'tkE')!.o).toBe(1);
            expect(f[0].items.find((i) => i.k === 'tkE')!.o).toBe(0);
            const ls = labels(p, S(lang));
            expect(ls).toHaveLength(b + 2);
            expect(ls.every(noBraces)).toBe(true);
            expect(noBraces(fill(S(lang).svgLabel, withStairs(p, S(lang))))).toBe(true);
            expect(noBraces(renderItems(f[b + 1].items))).toBe(true);
            // остановка на десятке подписывается только при настоящем переходе
            const stops = f.filter((fr) => text(fr, 'tag') === S(lang).stopSvg).length;
            expect(stops).toBe(kindOf(p) === 'cross' ? 1 : 0);
          }
        }
      }
    }
    expect(n).toBe(288);
  });
  it('недопустимые входы отклоняются', () => {
    expect(isValid({ a: 18, b: 5, op: '+' })).toBe(false); // 23
    expect(isValid({ a: 3, b: 5, op: '-' })).toBe(false); // -2
    expect(isValid({ a: 8, b: 0, op: '+' })).toBe(false);
    expect(isValid({ a: 8, b: 10, op: '+' })).toBe(false);
    expect(isValid({ a: 21, b: 1, op: '-' })).toBe(false);
    expect(isValid({ a: 8, b: 5, op: '*' as Op })).toBe(false);
    expect(() => build({ a: 18, b: 5, op: '+' }, S('ru'))).toThrow();
  });
  it('clamp возвращает допустимое', () => {
    for (const op of ['+', '-'] as Op[]) for (let a = -3; a < 25; a++) for (let b = -3; b < 14; b++) expect(isValid(clamp({ a, b, op }))).toBe(true);
  });
  it('нет длинного тире', () => expect(JSON.stringify(i18n)).not.toContain('—'));
});

describe('staircase: склонение «ступенька»', () => {
  it('на 1 ступеньку, на 2 ступеньки, на 5 ступенек', () => {
    const ru = (b: number) => labels({ a: 8, b, op: '+' } as any, (i18n as any).ru)[0];
    expect(ru(1)).toContain('на 1 ступеньку');
    expect(ru(2)).toContain('на 2 ступеньки');
    expect(ru(5)).toContain('на 5 ступенек');
  });
});
