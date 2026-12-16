import { describe, expect, it } from 'vitest';
import { generate, meta } from '../../generators/add-sub-bridge-10';
import tpl from '../../generators/add-sub-bridge-10.i18n.json';
import { checkAnswer } from '../src/lib/tasks/check';
import { renderMsg } from '../src/lib/tasks/render';

type P = Record<string, number | string>;
const N = 1000;

describe('add-sub-bridge-10', () => {
  it('meta', () => {
    expect(meta.id).toBe('add-sub-bridge-10');
    expect(meta.levels).toEqual([1, 2, 3]);
  });

  it('детерминирован по seed', () => {
    for (const level of [1, 2, 3] as const)
      for (let seed = 0; seed < 200; seed++)
        expect(generate(seed, level)).toEqual(generate(seed, level));
  });

  it('уровень 1: a,b 2..9, a+b>10', () => {
    for (let seed = 1; seed <= N; seed++) {
      const g = generate(seed, 1);
      const { a, b } = g.params as { a: number; b: number };
      expect(a >= 2 && a <= 9 && b >= 2 && b <= 9 && a + b > 10).toBe(true);
      expect(g.answer).toEqual({ type: 'int', value: a + b });
    }
  });

  it('уровень 2: c 11..18, единицы c меньше b', () => {
    for (let seed = 1; seed <= N; seed++) {
      const g = generate(seed, 2);
      const { c, b } = g.params as { c: number; b: number };
      expect(c >= 11 && c <= 18 && b >= 2 && b <= 9 && c % 10 < b).toBe(true);
      expect(g.answer).toEqual({ type: 'int', value: c - b });
    }
  });

  it('уровень 3: пропуски и текстовые, ответ верный', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= N; seed++) {
      const g = generate(seed, 3);
      const p = g.params as P;
      kinds.add(p.kind as string);
      const { a, b, c } = p as { a: number; b: number; c: number };
      if (p.kind === 'gap-add') expect(a + b).toBe(c);
      if (p.kind === 'gap-sub') expect(c - b).toBe(a);
      if (p.kind === 'gap-add' || p.kind === 'gap-sub')
        expect(g.answer).toEqual({ type: 'int', value: b });
      if (p.kind === 'word-add') expect(g.answer).toEqual({ type: 'int', value: a + b });
      if (p.kind === 'word-sub') expect(g.answer).toEqual({ type: 'int', value: c - b });
      if (c !== undefined) expect(c <= 18).toBe(true);
    }
    expect([...kinds].sort()).toEqual(['gap-add', 'gap-sub', 'word-add', 'word-sub']);
  });

  it('тексты есть во всех языках, без «{...}» после подстановки', () => {
    for (const lang of ['ru', 'en'] as const)
      for (const level of [1, 2, 3] as const)
        for (let seed = 1; seed <= 200; seed++) {
          const g = generate(seed, level);
          for (const m of [g.text, ...g.steps, ...g.hints]) {
            const s = renderMsg(tpl[lang], m);
            expect(s).not.toMatch(/\{\w+\}/);
            expect(s).not.toBe(m.key);
          }
        }
  });

  it('верный ответ проходит проверку, неверный нет', () => {
    const g = generate(7, 1);
    if (g.answer.type !== 'int') throw new Error();
    expect(checkAnswer(String(g.answer.value), g.answer).ok).toBe(true);
    expect(checkAnswer(String(g.answer.value + 1), g.answer).ok).toBe(false);
  });
});
