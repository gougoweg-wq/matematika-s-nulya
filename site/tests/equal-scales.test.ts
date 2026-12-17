import { describe, expect, it } from 'vitest';
import { anim, build, clamp, ends, isValid, labels, stack, vars, STEPS, TILT, AMIN, AMAX, BMIN, BMAX } from '../src/components/anim/equal-scales';
import { fill, renderItems } from '../src/components/anim/anim-core';
import i18n from '../src/components/anim/equal-scales.i18n.json';
import { LANGS, noBraces, noOverlap, sameKeys, text, visible } from './helpers';

const S = (l: 'ru' | 'en') => ({ ...i18n[l], lang: l });
const beam = (f: any) => f.items.find((i: any) => i.k === 'beam').rot;

describe('equal-scales: 8 + 5', () => {
  const f = build({ a: 8, b: 5 });
  it('пять кадров, ключи совпадают', () => { expect(f).toHaveLength(STEPS); expect(sameKeys(f)).toBe(true); });
  it('слева 13 фишек двух цветов (8 и 5), справа 13', () => {
    const l = f[1].items.filter((i) => /^l\d/.test(i.k));
    expect(l).toHaveLength(13);
    expect(l.filter((i) => i.html!.includes('#an-ca'))).toHaveLength(8);
    expect(l.filter((i) => i.html!.includes('#an-cv'))).toHaveLength(5);
    expect(visible(f[1], 'r')).toHaveLength(13);
  });
  it('наклон: пустая правая чаша, ровно, ровно, убрали фишку', () => {
    expect(f.map(beam)).toEqual([-TILT, 0, 0, TILT, TILT]);
    expect(visible(f[0], 'r')).toHaveLength(0);
  });
  it('сумма слева не видна раньше вопроса: появляется, когда правая чаша загружена', () => {
    const cl = (fr: (typeof f)[number]) => fr.items.find((i) => i.k === 'cl')!.o ?? 1;
    expect(f.map(cl)).toEqual([0, 1, 1, 1, 1]);
  });
  it('убрана ровно одна фишка слева', () => {
    expect(visible(f[2], 'l')).toHaveLength(13);
    expect(visible(f[3], 'l')).toHaveLength(12);
    expect(text(f[3], 'cl')).toBe('12');
    expect(text(f[3], 'cr')).toBe('13');
  });
  it('тексты', () => {
    expect(text(f[2], 'top')).toBe('8 + 5 = 13');
    expect(text(f[4], 'top')).toBe('8 + 4 ≠ 13');
    expect(labels({ a: 8, b: 5 }, S('ru'))).toEqual(['Слева 8 + 5. Справа пусто, вот и перекосило', 'Кладём справа 13. Весы ровно!', 'Поровну, значит 8 + 5 = 13', 'Убрали одну фишку. Ой, перекосило!', 'Слева 12, справа 13. Не поровну, пишем ≠']);
  });
  it('маскот ведёт: рисует, радуется ровным весам, «упс» при перекосе; ребёнок сам кладёт и снимает фишки', () => {
    const pose = (n: number) => f[n].items.find((i) => i.k === '_ms')!.cls;
    expect([0, 1, 3].map(pose)).toEqual(['ms-draws', 'ms-cheer', 'ms-oops']);
    expect(anim.taps!({ a: 8, b: 5 }, S('ru'), 0)).toEqual({ keys: ['panR'], hint: 'Нажми на правую чашу' });
    expect(anim.taps!({ a: 8, b: 5 }, S('ru'), 2)!.keys).toEqual(['l12']);
    expect(anim.taps!({ a: 8, b: 5 }, S('ru'), 1)).toBeNull();
  });
});

describe('equal-scales: все допустимые входы', () => {
  it('левая чаша = a + b, правая = a + b, фишки не налезают и лежат внутри чаши, подписи без {}', () => {
    for (let a = AMIN; a <= AMAX; a++) for (let b = BMIN; b <= BMAX; b++) {
      const p = { a, b };
      expect(isValid(p)).toBe(true);
      const f = build(p);
      expect(sameKeys(f)).toBe(true);
      expect(visible(f[1], 'l')).toHaveLength(a + b);
      expect(visible(f[1], 'r')).toHaveLength(a + b);
      expect(visible(f[4], 'l')).toHaveLength(a + b - 1);
      expect(text(f[1], 'cl')).toBe(text(f[1], 'cr'));
      for (const fr of f) {
        expect(noOverlap(fr.items.filter((i) => /^l\d/.test(i.k) && (i.o ?? 1) > 0), 15)).toBe(true);
        expect(noOverlap(fr.items.filter((i) => /^r\d/.test(i.k)), 15)).toBe(true);
        const L = fr.items.find((i) => i.k === 'panL')!, R = fr.items.find((i) => i.k === 'panR')!;
        for (const c of fr.items.filter((i) => /^l\d/.test(i.k) && (i.o ?? 1) > 0)) expect(Math.abs(c.x - L.x)).toBeLessThanOrEqual(56);
        for (const c of fr.items.filter((i) => /^r\d/.test(i.k))) expect(Math.abs(c.x - R.x)).toBeLessThanOrEqual(56);
        for (const c of fr.items.filter((i) => /^[lr]\d/.test(i.k) && (i.o ?? 1) > 0)) expect(c.y).toBeGreaterThan(75);
      }
      for (const lang of LANGS) {
        const ls = labels(p, S(lang));
        expect(ls).toHaveLength(STEPS);
        expect(ls.every(noBraces)).toBe(true);
        expect(noBraces(fill(S(lang).svgLabel, vars(p)))).toBe(true);
      }
      expect(noBraces(renderItems(f[4].items))).toBe(true);
    }
  });
  it('геометрия весов: ровно значит концы на одной высоте, наклон значит левая ниже или выше', () => {
    expect(ends(0).l[1]).toBe(ends(0).r[1]);
    expect(ends(-TILT).l[1]).toBeGreaterThan(ends(-TILT).r[1]);
    expect(ends(TILT).r[1]).toBeGreaterThan(ends(TILT).l[1]);
  });
  it('stack: нужное число смещений', () => {
    expect(stack([8, 5]).map((g) => g.length)).toEqual([8, 5]);
  });
  it('недопустимые входы отклоняются', () => {
    expect(isValid({ a: 0, b: 5 })).toBe(false);
    expect(isValid({ a: 10, b: 5 })).toBe(false);
    expect(isValid({ a: 8, b: 1 })).toBe(false);
    expect(isValid({ a: 8, b: 10 })).toBe(false);
    expect(isValid({ a: 8.5, b: 5 })).toBe(false);
    expect(() => build({ a: 0, b: 5 })).toThrow();
    for (let a = -3; a < 14; a++) for (let b = -3; b < 14; b++) expect(isValid(clamp({ a, b }))).toBe(true);
  });
  it('нет длинного тире', () => expect(JSON.stringify(i18n)).not.toContain('—'));
});
