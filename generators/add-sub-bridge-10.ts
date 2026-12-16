import { mulberry32, randint, pick, type Rng } from '../site/src/lib/tasks/rng';
import type { Generated, Msg } from '../site/src/lib/tasks/types';

export const meta = { id: 'add-sub-bridge-10', topic: 'perehod-cherez-desyatok', levels: [1, 2, 3] };

/** a + b с переходом через десяток: a, b от 2 до 9, a + b > 10. */
function addPair(rng: Rng): [number, number] {
  for (;;) {
    const a = randint(rng, 2, 9);
    const b = randint(rng, 2, 9);
    if (a + b > 10) return [a, b];
  }
}

/** c − b с переходом: c от 11 до 18, b однозначное, единицы c меньше b. */
function subPair(rng: Rng): [number, number] {
  for (;;) {
    const c = randint(rng, 11, 18);
    const b = randint(rng, 2, 9);
    if (c % 10 < b) return [c, b];
  }
}

// 8 + 5 = 8 + 2 + 3
function addSteps(a: number, b: number): Msg[] {
  const need = 10 - a;
  const rest = b - need;
  return [
    { key: 'step.add.split', params: { a, b, need, rest } },
    { key: 'step.add.ten', params: { a, need } },
    { key: 'step.add.final', params: { rest, ans: a + b } },
  ];
}

// 13 − 5 = 13 − 3 − 2
function subSteps(c: number, b: number): Msg[] {
  const u = c - 10;
  const rest = b - u;
  return [
    { key: 'step.sub.split', params: { c, b, u, rest } },
    { key: 'step.sub.ten', params: { c, u } },
    { key: 'step.sub.final', params: { rest, ans: c - b } },
  ];
}

function addHints(a: number, b: number): Msg[] {
  const need = 10 - a;
  return [
    { key: 'hint.add.1', params: { a } },
    { key: 'hint.add.2', params: { a, b, need, rest: b - need } },
  ];
}

function subHints(c: number, b: number): Msg[] {
  const u = c - 10;
  return [
    { key: 'hint.sub.1', params: { c } },
    { key: 'hint.sub.2', params: { c, b, u, rest: b - u } },
  ];
}

export function generate(seed: number, level: 1 | 2 | 3): Generated {
  const rng = mulberry32(seed);

  if (level === 1) {
    const [a, b] = addPair(rng);
    return {
      params: { kind: 'add', a, b },
      answer: { type: 'int', value: a + b },
      text: { key: 'l1', params: { a, b } },
      steps: addSteps(a, b),
      hints: addHints(a, b),
    };
  }

  if (level === 2) {
    const [c, b] = subPair(rng);
    return {
      params: { kind: 'sub', c, b },
      answer: { type: 'int', value: c - b },
      text: { key: 'l2', params: { c, b } },
      steps: subSteps(c, b),
      hints: subHints(c, b),
    };
  }

  const kind = pick(rng, ['gap-add', 'gap-sub', 'word-add', 'word-sub']);
  const nameIdx = randint(rng, 0, 99);

  if (kind === 'gap-add') {
    // a + □ = c, ищем b = c − a
    const [a, b] = addPair(rng);
    const c = a + b;
    return {
      params: { kind, a, b, c },
      answer: { type: 'int', value: b },
      text: { key: 'l3.gapadd', params: { a, c } },
      steps: [{ key: 'step.gap.intro', params: { a, c } }, ...subSteps(c, a)],
      hints: [{ key: 'hint.gap.1', params: { a, c } }, ...subHints(c, a)],
    };
  }

  if (kind === 'gap-sub') {
    // c − □ = a, ищем b = c − a
    const [c, b] = subPair(rng);
    const a = c - b;
    return {
      params: { kind, a, b, c },
      answer: { type: 'int', value: b },
      text: { key: 'l3.gapsub', params: { a, c } },
      steps: [{ key: 'step.gap.intro', params: { a, c } }, ...subSteps(c, a)],
      hints: [{ key: 'hint.gap.1', params: { a, c } }, ...subHints(c, a)],
    };
  }

  if (kind === 'word-add') {
    const [a, b] = addPair(rng);
    return {
      params: { kind, a, b, nameIdx },
      answer: { type: 'int', value: a + b },
      text: { key: 'l3.wordadd', params: { a, b, nameIdx } },
      steps: addSteps(a, b),
      hints: addHints(a, b),
    };
  }

  const [c, b] = subPair(rng);
  return {
    params: { kind, c, b, nameIdx },
    answer: { type: 'int', value: c - b },
    text: { key: 'l3.wordsub', params: { c, b, nameIdx } },
    steps: subSteps(c, b),
    hints: subHints(c, b),
  };
}
