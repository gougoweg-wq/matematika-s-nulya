import { describe, expect, it } from 'vitest';
import { checkAnswer, formatAnswer } from '../src/lib/tasks/check';
import { mulberry32, randint } from '../src/lib/tasks/rng';
import type { Answer } from '../src/lib/tasks/types';

const ok = (input: string, a: Answer) => checkAnswer(input, a).ok;

describe('rng', () => {
  it('детерминирован', () => {
    const a = mulberry32(5), b = mulberry32(5);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it('randint в границах', () => {
    const r = mulberry32(1);
    for (let i = 0; i < 1000; i++) {
      const n = randint(r, 2, 9);
      expect(n >= 2 && n <= 9).toBe(true);
    }
  });
});

describe('int', () => {
  const a: Answer = { type: 'int', value: 13 };
  it('верно и неверно', () => {
    expect(ok('13', a)).toBe(true);
    expect(ok(' 13 ', a)).toBe(true);
    expect(ok('13.0', a)).toBe(true);
    expect(ok('12', a)).toBe(false);
    expect(ok('', a)).toBe(false);
    expect(ok('abc', a)).toBe(false);
  });
  it('отрицательные и юникод-минус', () => {
    expect(ok('−5', { type: 'int', value: -5 })).toBe(true);
    expect(ok('-5', { type: 'int', value: -5 })).toBe(true);
    expect(ok('5', { type: 'int', value: -5 })).toBe(false);
  });
});

describe('decimal', () => {
  it('запятая и точка, допуск', () => {
    const a: Answer = { type: 'decimal', value: 2.5 };
    expect(ok('2,5', a)).toBe(true);
    expect(ok('2.5', a)).toBe(true);
    expect(ok('2.6', a)).toBe(false);
    expect(ok('0.33', { type: 'decimal', value: 1 / 3, tol: 0.005 })).toBe(true);
    expect(ok('0.3', { type: 'decimal', value: 1 / 3, tol: 0.005 })).toBe(false);
  });
});

describe('fraction', () => {
  const a: Answer = { type: 'fraction', num: 3, den: 4 };
  it('эквивалентные принимаются', () => {
    expect(ok('3/4', a)).toBe(true);
    expect(ok('6/8', a)).toBe(true);
    expect(ok('3÷4', a)).toBe(true);
    expect(ok('3:4', a)).toBe(true);
    expect(ok('-3/-4', a)).toBe(true);
    expect(ok('3/5', a)).toBe(false);
    expect(ok('1/0', a)).toBe(false);
  });
  it('reduced требует несократимую', () => {
    const r: Answer = { type: 'fraction', num: 3, den: 4, reduced: true };
    expect(ok('3/4', r)).toBe(true);
    expect(ok('6/8', r)).toBe(false);
  });
  it('целое для 4/2', () => {
    expect(ok('2', { type: 'fraction', num: 4, den: 2 })).toBe(true);
    expect(ok('4/2', { type: 'fraction', num: 4, den: 2 })).toBe(true);
    expect(ok('3', { type: 'fraction', num: 4, den: 2 })).toBe(false);
  });
});

describe('choice', () => {
  it('буква с русской раскладки', () => {
    const a: Answer = { type: 'choice', value: 'a' };
    const wrong = [{ answer: 'b', tag: 'x' }, { answer: 'c', tag: 'y' }];
    for (const v of ['а', 'А', 'а)', 'a', 'A.']) expect(ok(v, a)).toBe(true);
    expect(checkAnswer('б', a, wrong)).toEqual({ ok: false, mistakeTag: 'x' });
    expect(checkAnswer('в', a, wrong)).toEqual({ ok: false, mistakeTag: 'y' });
    expect(checkAnswer('с', a, wrong)).toEqual({ ok: false, mistakeTag: 'y' });
  });
  it('регистр и скобка', () => {
    const a: Answer = { type: 'choice', value: 'b' };
    expect(ok('b', a)).toBe(true);
    expect(ok('B', a)).toBe(true);
    expect(ok('b)', a)).toBe(true);
    expect(ok('c', a)).toBe(false);
  });
});

describe('multi', () => {
  const a: Answer = { type: 'multi', values: [2, -3] };
  it('порядок не важен', () => {
    expect(ok('2; -3', a)).toBe(true);
    expect(ok('-3;2', a)).toBe(true);
    expect(ok('2, −3', a)).toBe(true);
    expect(ok('2', a)).toBe(false);
    expect(ok('2; 3', a)).toBe(false);
  });
  it('с «;» запятая десятичная', () => {
    expect(ok('1,5; 2', { type: 'multi', values: [2, 1.5] })).toBe(true);
  });
});

describe('point', () => {
  const a: Answer = { type: 'point', x: 2, y: 3 };
  it('форматы записи', () => {
    expect(ok('(2; 3)', a)).toBe(true);
    expect(ok('(2,3)', a)).toBe(true);
    expect(ok('2;3', a)).toBe(true);
    expect(ok('(3; 2)', a)).toBe(false);
    expect(ok('(2; 3; 4)', a)).toBe(false);
  });
  it('десятичная запятая при «;»', () => {
    expect(ok('(2,5; −3)', { type: 'point', x: 2.5, y: -3 })).toBe(true);
  });
});

describe('expr', () => {
  const a: Answer = { type: 'expr', value: '2x+3' };
  it('эквивалентные выражения', () => {
    expect(ok('2x+3', a)).toBe(true);
    expect(ok('3+2x', a)).toBe(true);
    expect(ok('2*x + 3', a)).toBe(true);
    expect(ok('x·2+3', a)).toBe(true);
    expect(ok('2x+4', a)).toBe(false);
    expect(ok('2x+', a)).toBe(false);
  });
  it('степени, скобки, деление', () => {
    expect(ok('(x+1)^2', { type: 'expr', value: 'x^2+2x+1' })).toBe(true);
    expect(ok('(x+1)(x+1)', { type: 'expr', value: 'x^2+2x+1' })).toBe(true);
    expect(ok('x^2+1', { type: 'expr', value: 'x^2+2x+1' })).toBe(false);
    expect(ok('(2x+4)/2', { type: 'expr', value: 'x+2' })).toBe(true);
    expect(ok('-x^2', { type: 'expr', value: '0-x^2' })).toBe(true);
    expect(ok('2(x+1)', { type: 'expr', value: '2x+2' })).toBe(true);
  });
  it('не выполняет код', () => {
    expect(ok('alert(1)', a)).toBe(false);
    expect(ok('process.exit()', a)).toBe(false);
  });
});

describe('mistakes', () => {
  const a: Answer = { type: 'int', value: 8 };
  const m = [{ answer: '32', tag: 'add-instead' }];
  it('распознаёт известную ошибку', () => {
    expect(checkAnswer('32', a, m)).toEqual({ ok: false, mistakeTag: 'add-instead' });
    expect(checkAnswer('32.0', a, m)).toEqual({ ok: false, mistakeTag: 'add-instead' });
    expect(checkAnswer('5', a, m)).toEqual({ ok: false });
    expect(checkAnswer('8', a, m)).toEqual({ ok: true });
  });
});

describe('formatAnswer', () => {
  it('форматы', () => {
    expect(formatAnswer({ type: 'point', x: 2, y: 3 })).toBe('(2; 3)');
    expect(formatAnswer({ type: 'fraction', num: 4, den: 2 })).toBe('4/2');
  });
});
