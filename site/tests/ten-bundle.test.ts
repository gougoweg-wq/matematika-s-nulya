import { describe, expect, it } from 'vitest';
import { build, clamp, isValid, labels, vars, STEPS, SCATTER } from '../src/components/anim/ten-bundle';
import { fill, renderItems } from '../src/components/anim/anim-core';
import i18n from '../src/components/anim/ten-bundle.i18n.json';
import { LANGS, noBraces, sameKeys, text, visible } from './helpers';

const S = (l: 'ru' | 'en') => ({ ...i18n[l], lang: l });

describe('ten-bundle: units=3', () => {
  const f = build({ units: 3 }, S('ru'));
  it('пять кадров, 10 палочек всегда, отдельных 3 появляются на шаге 4', () => {
    expect(f).toHaveLength(STEPS);
    expect(sameKeys(f)).toBe(true);
    for (const fr of f) expect(visible(fr, 's')).toHaveLength(10);
    expect(visible(f[2], 'u')).toHaveLength(0);
    expect(visible(f[3], 'u')).toHaveLength(3);
  });
  it('резинка только после стягивания', () => {
    expect(visible(f[1], 'b')).toHaveLength(0);
    expect(visible(f[2], 'b')).toHaveLength(2);
  });
  it('в связке палочки ровно и рядом, до этого разбросаны с поворотами', () => {
    expect(f[0].items.filter((i) => /^s\d/.test(i.k)).some((i) => i.rot !== 0)).toBe(true);
    const xs = f[1].items.filter((i) => /^s\d/.test(i.k)).map((i) => i.x);
    expect(new Set(xs).size).toBe(10);
    expect(f[1].items.filter((i) => /^s\d/.test(i.k)).every((i) => i.rot === 0)).toBe(true);
  });
  it('подписи и число 13', () => {
    expect(text(f[2], 'lt')).toBe('1 десяток');
    expect(text(f[3], 'lu')).toBe('3 единицы');
    expect(text(f[4], 'd1') + text(f[4], 'd0')).toBe('13');
  });
  it('цвета цифр совпадают с цветами палочек', () => {
    const cls = (k: string) => f[4].items.find((i) => i.k === k)!.cls;
    expect(cls('d1')).toContain('t-ink');
    expect(cls('s0')).toContain('f-ink');
    expect(cls('d0')).toContain('t-violet');
    expect(cls('u0')).toContain('f-violet');
    expect(cls('lt')).toContain('t-ink');
    expect(cls('lu')).toContain('t-violet');
  });
});

describe('ten-bundle: все допустимые входы', () => {
  it('число 10 + u, склонения, подписи без {}', () => {
    expect(SCATTER).toHaveLength(10);
    for (let u = 0; u <= 9; u++) {
      expect(isValid({ units: u })).toBe(true);
      for (const lang of LANGS) {
        const f = build({ units: u }, S(lang));
        expect(sameKeys(f)).toBe(true);
        expect(visible(f[3], 'u')).toHaveLength(u);
        expect(visible(f[4], 's')).toHaveLength(10);
        expect(text(f[4], 'd1') + text(f[4], 'd0')).toBe(String(10 + u));
        const ls = labels({ units: u }, S(lang));
        expect(ls).toHaveLength(STEPS);
        expect(ls.every(noBraces)).toBe(true);
        expect(noBraces(fill(S(lang).svgLabel, vars({ units: u }, S(lang))))).toBe(true);
        expect(noBraces(renderItems(f[4].items))).toBe(true);
        const xs = f[3].items.filter((i) => i.k.startsWith('u') && /\d/.test(i.k)).map((i) => i.x);
        expect(xs.every((x) => x > 230 && x < 400)).toBe(true);
      }
    }
  });
  it('склонение единиц ru', () => {
    const lab = (u: number) => text(build({ units: u }, S('ru'))[3], 'lu');
    expect([lab(0), lab(1), lab(2), lab(4), lab(5), lab(9)]).toEqual(['0 единиц', '1 единица', '2 единицы', '4 единицы', '5 единиц', '9 единиц']);
    expect(text(build({ units: 1 }, S('en'))[3], 'lu')).toBe('1 one');
    expect(text(build({ units: 3 }, S('en'))[3], 'lu')).toBe('3 ones');
  });
  it('недопустимые входы отклоняются', () => {
    for (const u of [-1, 10, 2.5, NaN]) expect(isValid({ units: u })).toBe(false);
    expect(() => build({ units: 10 }, S('ru'))).toThrow();
    for (let u = -3; u < 14; u++) expect(isValid(clamp({ units: u }))).toBe(true);
  });
  it('нет длинного тире', () => expect(JSON.stringify(i18n)).not.toContain('—'));
});
