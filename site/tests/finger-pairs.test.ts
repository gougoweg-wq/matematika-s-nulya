import { describe, expect, it } from 'vitest';
import { anim, build, clamp, isValid, labels, vars, STEPS, KMIN, KMAX } from '../src/components/anim/finger-pairs';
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
    expect(labels({ k: 7 }, S('ru'))).toEqual(['Ищем пару для 7. Сколько не хватает до 10?', 'Загибаем 7 пальцев', 'Считаем загнутые: их 7', 'А торчат 3. Это пара для 7!', '7 + 3 = 10. Дай пять! И ещё пять']);
  });
  it('торчащие пальцы обведены с шага 4, загнутые темнее', () => {
    expect(fingers(f[3])[9].cls).toBe('hl');
    expect(fingers(f[3])[0].cls).toBe('fold'); // загнутый палец: класс для объёмной ладошки (props.ts)
    expect(fingers(f[1])[9].cls).toBe('');
    expect(fingers(f[1])[0].html).toContain('#an-gsk2');
    expect(fingers(f[1])[9].html).toContain('#an-gsk)');
  });
  it('ребёнок сам загибает 7 пальцев, маскот рисует и радуется паре', () => {
    const t = anim.taps!({ k: 7 }, S('ru'), 0)!;
    expect(t.keys).toEqual(['f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6']);
    expect(t.hint).toBe('Нажимай на пальцы: загни 7');
    expect(anim.taps!({ k: 7 }, S('ru'), 1)).toBeNull();
    expect(f[0].items.find((i) => i.k === '_ms')!.cls).toBe('ms-draws');
    expect(f[4].items.find((i) => i.k === '_ms')!.cls).toBe('ms-cheer');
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
