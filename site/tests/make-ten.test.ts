import { describe, expect, it } from 'vitest';
import { anim, build, buildFrames, clampPair, counts, fill, isValid, labels, stepVars, STEPS, tapKeys, aRange, bRange } from '../src/components/anim/make-ten';
import { renderItems } from '../src/components/anim/anim-core';
import { sameKeys } from './helpers';
import i18n from '../src/components/anim/make-ten.i18n.json';

const pairs = (op: '+' | '-') => {
  const out: [number, number][] = [];
  const [amin, amax] = aRange(op);
  for (let a = amin; a <= amax; a++) {
    const [bmin, bmax] = bRange(op, a);
    for (let b = bmin; b <= bmax; b++) out.push([a, b]);
  }
  return out;
};

describe('make-ten: 8 + 5', () => {
  const f = buildFrames('+', 8, 5);
  it('пять кадров', () => expect(f).toHaveLength(STEPS));
  it('шаг 0: 8 и 5', () => expect(counts(f[0])).toEqual([8, 5]));
  it('шаг 1: подсвечены 2 пустые клетки (8, 9)', () => expect(f[1].hlCells).toEqual([8, 9]));
  it('шаг 2: 10 и 3, переехали 2 фишки', () => {
    expect(counts(f[2])).toEqual([10, 3]);
    expect(f[2].chips.filter((c) => c.kind === 'b' && c.frame === 1)).toHaveLength(2);
  });
  it('шаг 4: результат 13', () => {
    expect(f[4].result).toBe(true);
    expect(f[4].eq).toBe('10 + 3 = 13');
  });
  it('подписи ru', () => {
    const v = stepVars('+', 8, 5);
    const l = i18n.ru.add.steps.map((s) => fill(s, v));
    expect(l).toEqual(['8 + 5. Сколько всего?', 'До десяти не хватает 2', 'Ура, полный десяток!', 'А тут осталось 3', '10 и 3 это 13. Готово!']);
    expect(labels({ a: 8, b: 5, op: '+' }, i18n.ru)).toEqual(l);
  });
});

describe('make-ten: 13 - 5', () => {
  const f = buildFrames('-', 13, 5);
  it('шаг 0: 10 и 3', () => expect(counts(f[0])).toEqual([10, 3]));
  it('шаг 1: подсвечены 3 фишки второй рамки', () => expect(f[1].chips.filter((c) => c.hl).map((c) => c.frame)).toEqual([2, 2, 2]));
  it('шаг 2: 10 и 0', () => expect(counts(f[2])).toEqual([10, 0]));
  it('шаг 3: подсвечены 2 фишки первой рамки', () => expect(f[3].chips.filter((c) => c.hl).map((c) => c.frame)).toEqual([1, 1]));
  it('шаг 4: осталось 8', () => {
    expect(counts(f[4])).toEqual([8, 0]);
    expect(f[4].eq).toBe('10 − 2 = 8');
  });
});

describe('make-ten: все допустимые пары', () => {
  for (const op of ['+', '-'] as const) {
    it(`op ${op}: итог верный, клетки не пересекаются, подписи без пропусков`, () => {
      for (const [a, b] of pairs(op)) {
        expect(isValid(op, a, b)).toBe(true);
        const f = buildFrames(op, a, b);
        const [n1, n2] = counts(f[4]);
        expect(n1 + n2).toBe(op === '+' ? a + b : a - b);
        for (const fr of f) {
          const seen = new Set(fr.chips.filter((c) => !c.gone).map((c) => `${c.frame}:${c.cell}`));
          expect(seen.size).toBe(fr.chips.filter((c) => !c.gone).length);
          expect(fr.chips.every((c) => c.cell >= 0 && c.cell <= 9)).toBe(true);
        }
        if (op === '+') {
          expect(counts(f[2])[0]).toBe(10);
          expect(a + b).toBeLessThanOrEqual(18);
        } else {
          expect(counts(f[2])).toEqual([10, 0]);
        }
        for (const lang of ['ru', 'en'] as const) {
          const part = op === '+' ? i18n[lang].add : i18n[lang].sub;
          for (const s of part.steps) expect(fill(s, stepVars(op, a, b))).not.toMatch(/[{}]/);
        }
        const fr = build({ a, b, op }, i18n.ru);
        expect(sameKeys(fr)).toBe(true);
        expect(renderItems(fr[0].items)).toContain('data-k="eq"');
        for (const lang of ['ru', 'en'] as const) for (let st = 0; st < STEPS; st++) {
          const t = anim.taps!({ a, b, op }, i18n[lang], st);
          if (t) { expect(t.hint).not.toMatch(/[{}]/); expect(t.hint.length).toBeGreaterThan(0); }
        }
      }
    });
  }
  it('недопустимые пары отклоняются', () => {
    expect(isValid('+', 5, 3)).toBe(false); // 8, без перехода
    expect(isValid('+', 10, 5)).toBe(false);
    expect(isValid('-', 15, 3)).toBe(false); // 12, без перехода
    expect(() => buildFrames('+', 3, 4)).toThrow();
  });
  it('clampPair возвращает допустимую пару', () => {
    for (const op of ['+', '-'] as const) {
      for (let a = -2; a < 25; a++) for (let b = -2; b < 15; b++) {
        const [x, y] = clampPair(op, a, b);
        expect(isValid(op, x, y)).toBe(true);
      }
    }
  });
  it('картинка: фишки-спрайты, маскот рисует первый кадр и радуется десятку', () => {
    const fr = build({ a: 8, b: 5, op: '+' }, i18n.ru);
    const get = (n: number, k: string) => fr[n].items.find((i) => i.k === k)!;
    expect(get(0, 'a0').html).toContain('#an-ca');
    expect(get(0, 'b0').html).toContain('#an-cv');
    expect(get(0, 'a0').fx).toBe('draw');
    expect(get(0, '_ms').cls).toBe('ms-draws');
    expect(get(1, '_ms').cls).toBe('ms-points');
    expect(get(2, '_ms').cls).toBe('ms-cheer');
    expect(get(2, 'gl1').o).toBe(1);
    expect(get(1, 'gl1').o).toBe(0);
    expect(get(2, 'b4').fx).toBe('hop'); // переехавшая фишка подпрыгивает
    expect(get(2, 'n1').text).toBe('10');
  });
  it('ребёнок сам перекладывает фишки: по одной, счётчики идут за ним', () => {
    const p = { a: 8, b: 5, op: '+' as const };
    expect(tapKeys(p, 0)).toEqual([]);
    expect(tapKeys(p, 1)).toEqual(['b3', 'b4']);
    expect(tapKeys(p, 2)).toEqual([]);
    const mid = anim.tapFrame!(p, i18n.ru, 1, ['b4']);
    expect(mid.find((i) => i.k === 'n1')!.text).toBe('9');
    expect(mid.find((i) => i.k === 'n2')!.text).toBe('4');
    expect(mid.filter((i) => /^hl\d/.test(i.k) && i.o === 1)).toHaveLength(1);
    expect(mid.map((i) => i.k)).toEqual(build(p, i18n.ru)[1].items.map((i) => i.k));
    const sub = { a: 13, b: 5, op: '-' as const };
    expect(tapKeys(sub, 1)).toEqual(['c10', 'c11', 'c12']);
    expect(tapKeys(sub, 3)).toEqual(['c8', 'c9']);
    expect(anim.tapFrame!(sub, i18n.ru, 1, ['c12']).find((i) => i.k === 'n2')!.text).toBe('2');
    expect(anim.ranges!(p)).toEqual({ a: [2, 9], b: [3, 9] });
  });
  it('в ru-подписях нет длинного тире', () => {
    expect(JSON.stringify(i18n)).not.toContain('—');
  });
});
