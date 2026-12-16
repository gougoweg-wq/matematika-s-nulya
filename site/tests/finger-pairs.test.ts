import { describe, expect, it } from 'vitest';
import { build, clamp, isValid, labels, vars, STEPS, KMIN, KMAX } from '../src/components/anim/finger-pairs';
import { fill, renderItems } from '../src/components/anim/anim-core';
import i18n from '../src/components/anim/finger-pairs.i18n.json';
import { LANGS, noBraces, sameKeys, text } from './helpers';

const S = (l: 'ru' | 'en') => ({ ...i18n[l], lang: l });
const fingers = (f: any) => f.items.filter((i: any) => /^f\d$/.test(i.k));

describe('finger-pairs: k=7', () => {
  const f = build({ k: 7 }, S('ru'));
  it('пять кадров, 10 пальцев', () => {
    expect(f).toHaveLength(STEPS);
    expect(sameKeys(f)).toBe(true);
    expect(fingers(f[0])).toHaveLength(10);
  });
  it('в кадре 0 никто не загнут, в кадре 1 загнуто 7 и торчит 3', () => {
    expect(fingers(f[0]).every((x: any) => x.sy === 1)).toBe(true);
    expect(fingers(f[1]).filter((x: any) => x.sy < 1)).toHaveLength(7);
    expect(fingers(f[1]).filter((x: any) => x.sy === 1)).toHaveLength(3);
  });
  it('счёт и подпись «пара для 7 это 3»', () => {
    expect(text(f[2], 'n6')).toBe('7');
    expect(text(f[3], 'n7')).toBe('1');
    expect(text(f[3], 'n9')).toBe('3');
    expect(text(f[2], 'cap')).toBe('загнуто: 7');
    expect(text(f[3], 'cap')).toBe('загнуто: 7, осталось: 3');
    expect(text(f[4], 'cap')).toBe('7 + 3 = 10');
    expect(labels({ k: 7 }, S('ru'))[4]).toContain('пара для 7 это 10 − 7 = 3');
  });
  it('торчащие пальцы окрашены в цвет ответа с шага 4', () => {
    expect(fingers(f[3])[9].cls).toContain('f-violet');
    expect(fingers(f[3])[0].cls).toContain('f-ink');
    expect(fingers(f[1])[9].cls).toContain('f-paper');
  });
});

describe('finger-pairs: все k', () => {
  it('k + (10 − k) = 10, подписи без {}, склонения', () => {
    for (let k = KMIN; k <= KMAX; k++) {
      expect(isValid({ k })).toBe(true);
      for (const lang of LANGS) {
        const f = build({ k }, S(lang));
        expect(sameKeys(f)).toBe(true);
        for (const fr of f.slice(1)) {
          expect(fingers(fr).filter((x: any) => x.sy < 1)).toHaveLength(k);
          expect(fingers(fr).filter((x: any) => x.sy === 1)).toHaveLength(10 - k);
        }
        expect(text(f[4], 'cap')).toBe(`${k} + ${10 - k} = 10`);
        const ls = labels({ k }, S(lang));
        expect(ls).toHaveLength(STEPS);
        expect(ls.every(noBraces)).toBe(true);
        expect(noBraces(fill(S(lang).svgLabel, vars({ k }, S(lang))))).toBe(true);
        expect(noBraces(renderItems(f[3].items))).toBe(true);
      }
    }
    expect(labels({ k: 1 }, S('ru'))[1]).toContain('1 палец');
    expect(labels({ k: 2 }, S('ru'))[1]).toContain('2 пальца');
    expect(labels({ k: 5 }, S('ru'))[1]).toContain('5 пальцев');
  });
  it('недопустимые входы отклоняются', () => {
    for (const k of [0, 10, -1, 3.5]) expect(isValid({ k })).toBe(false);
    expect(() => build({ k: 10 }, S('ru'))).toThrow();
    for (let k = -3; k < 14; k++) expect(isValid(clamp({ k }))).toBe(true);
  });
  it('нет длинного тире', () => expect(JSON.stringify(i18n)).not.toContain('—'));
});
