import { describe, expect, it } from 'vitest';
import { buildFrames, clampPair, counts, fill, isValid, stepVars, STEPS, renderInner, aRange, bRange } from '../src/components/anim/make-ten';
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
    expect(l[0]).toBe('8 + 5: сколько всего?');
    expect(l[1]).toBe('До десяти не хватает 2');
    expect(l[2]).toBe('Берём 2 из 5, первая рамка полная: 10');
    expect(l[3]).toBe('Во второй осталось 3');
    expect(l[4]).toBe('10 + 3 = 13, значит 8 + 5 = 13');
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
        expect(renderInner(f[0])).toContain('data-k="eq"');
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
  it('в ru-подписях нет длинного тире', () => {
    expect(JSON.stringify(i18n)).not.toContain('—');
  });
});
