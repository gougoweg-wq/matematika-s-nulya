import { describe, expect, it } from 'vitest';
import { build, clamp, isValid, labels, vars, STEPS, NMIN, NMAX } from '../src/components/anim/split-number';
import { fill, renderItems } from '../src/components/anim/anim-core';
import i18n from '../src/components/anim/split-number.i18n.json';
import { LANGS, noBraces, noOverlap, sameKeys, text, visible } from './helpers';

const S = (l: 'ru' | 'en') => ({ ...i18n[l], lang: l });

describe('split-number: n=5, a=2', () => {
  const f = build({ n: 5, a: 2 }, S('ru'));
  it('пять кадров, ключи совпадают', () => { expect(f).toHaveLength(STEPS); expect(sameKeys(f)).toBe(true); });
  it('в кадре 0 все фишки в одной кучке (x от 150 до 270), в кадре 1 слева 2 и справа 3', () => {
    expect(f[0].items.filter((i) => i.k.startsWith('c')).every((i) => i.x > 150 && i.x < 270)).toBe(true);
    const c = f[1].items.filter((i) => /^c\d/.test(i.k));
    expect(c.filter((i) => i.x < 210)).toHaveLength(2);
    expect(c.filter((i) => i.x > 210)).toHaveLength(3);
  });
  it('над кучками a + b, в конце счётчик «было 5, стало 5»', () => {
    expect(text(f[2], 'top')).toBe('2 + 3');
    expect(text(f[4], 'top')).toBe('5 = 2 + 3');
    expect(text(f[4], 'cnt')).toBe('Было 5, стало 5: столько же');
    expect(text(f[1], 'la')).toBe('2');
    expect(text(f[1], 'lb')).toBe('3');
  });
  it('подписи ru', () => {
    const l = labels({ n: 5, a: 2 }, S('ru'));
    expect(l[0]).toBe('Вот 5 фишек в одной кучке. Запомни: было 5');
    expect(l[4]).toContain('Было 5, стало 5: столько же');
  });
  it('en: счётчик', () => expect(text(build({ n: 5, a: 2 }, S('en'))[4], 'cnt')).toBe('Was 5, now 5: the same amount'));
});

describe('split-number: все допустимые входы', () => {
  it('число фишек всегда n, обе кучки в сумме n, фишки не налезают, подписи без {}', () => {
    for (let n = NMIN; n <= NMAX; n++) for (let a = 1; a < n; a++) {
      const p = { n, a };
      expect(isValid(p)).toBe(true);
      for (const lang of LANGS) {
        const frames = build(p, S(lang));
        for (const fr of frames) {
          const chips = fr.items.filter((i) => /^c\d/.test(i.k));
          expect(chips).toHaveLength(n);
          expect(chips.filter((c) => (c.o ?? 1) > 0)).toHaveLength(n);
          expect(noOverlap(chips, 26)).toBe(true);
          expect(chips.every((c) => c.x > 0 && c.x < 420 && c.y > 0 && c.y < 215)).toBe(true);
        }
        const split = frames[1].items.filter((i) => /^c\d/.test(i.k));
        expect(split.filter((c) => c.x < 210)).toHaveLength(a);
        expect(split.filter((c) => c.x > 210)).toHaveLength(n - a);
        expect(sameKeys(frames)).toBe(true);
        const ls = labels(p, S(lang));
        expect(ls).toHaveLength(STEPS);
        expect(ls.every(noBraces)).toBe(true);
        expect(noBraces(fill(S(lang).svgLabel, vars(p, S(lang))))).toBe(true);
        expect(noBraces(renderItems(frames[4].items))).toBe(true);
      }
    }
  });
  it('недопустимые входы отклоняются', () => {
    expect(isValid({ n: 1, a: 1 })).toBe(false);
    expect(isValid({ n: 11, a: 3 })).toBe(false);
    expect(isValid({ n: 5, a: 0 })).toBe(false);
    expect(isValid({ n: 5, a: 5 })).toBe(false);
    expect(isValid({ n: 5.5, a: 2 })).toBe(false);
    expect(() => build({ n: 5, a: 5 }, S('ru'))).toThrow();
  });
  it('clamp возвращает допустимое', () => {
    for (let n = -2; n < 15; n++) for (let a = -2; a < 15; a++) expect(isValid(clamp({ n, a }))).toBe(true);
  });
  it('нет длинного тире', () => expect(JSON.stringify(i18n)).not.toContain('—'));
});
