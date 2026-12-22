import { mulberry32, randint } from './rng';
import type { Answer, CheckResult, Mistake } from './types';

const EPS = 1e-9;

/** Пробелы убираем, знаки приводим к одному виду: минус, умножение *, деление /. */
export function normalize(s: string): string {
  return s
    .replace(/[\s  ]+/g, '')
    .replace(/[−–]/g, '-')
    .replace(/[×·⋅]/g, '*')
    .replace(/[÷:]/g, '/');
}

/** Число из строки; запятая или точка как десятичный знак. */
function parseNum(s: string, commaDecimal = true): number | null {
  const x = commaDecimal ? s.replace(',', '.') : s;
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(x) ? Number(x) : null;
}

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

/** Список чисел для multi/point: «;» делит и тогда запятая десятичная, иначе делит запятая. */
function parseList(s: string): number[] | null {
  const body = s.replace(/^[({[]/, '').replace(/[)}\]]$/, '');
  const semicolon = body.includes(';');
  const parts = body.split(semicolon ? ';' : ',');
  const nums = parts.map((p) => parseNum(p, semicolon));
  return nums.every((n) => n !== null) ? (nums as number[]) : null;
}

function parseFraction(s: string): [number, number] | null {
  const m = s.match(/^([+-]?\d+)\/([+-]?\d+)$/);
  if (m) return [Number(m[1]), Number(m[2])];
  const n = parseNum(s);
  return n !== null && Number.isInteger(n) ? [n, 1] : null;
}

// ---- Выражения: свой безопасный парсер, без eval ----

type Node =
  | { t: 'n'; v: number }
  | { t: 'v'; n: string }
  | { t: 'neg'; a: Node }
  | { t: 'bin'; op: string; a: Node; b: Node };

function parseExpr(src: string): Node | null {
  const toks = src.match(/\d+\.?\d*|\.\d+|[a-z]|[-+*/^()]|./g) ?? [];
  let i = 0;
  const fail = (): never => {
    throw new Error('parse');
  };
  const expr = (): Node => {
    let l = term();
    while (toks[i] === '+' || toks[i] === '-') {
      const op = toks[i++];
      l = { t: 'bin', op, a: l, b: term() };
    }
    return l;
  };
  const term = (): Node => {
    let l = unary();
    for (;;) {
      const p = toks[i];
      if (p === '*' || p === '/') {
        i++;
        l = { t: 'bin', op: p, a: l, b: unary() };
      } else if (p !== undefined && (p === '(' || /^[a-z\d.]/.test(p))) {
        l = { t: 'bin', op: '*', a: l, b: unary() }; // неявное умножение: 2x, 3(x+1)
      } else return l;
    }
  };
  const unary = (): Node => {
    if (toks[i] === '-') {
      i++;
      return { t: 'neg', a: unary() };
    }
    if (toks[i] === '+') {
      i++;
      return unary();
    }
    const base = atom();
    if (toks[i] === '^') {
      i++;
      return { t: 'bin', op: '^', a: base, b: unary() };
    }
    return base;
  };
  const atom = (): Node => {
    const p = toks[i++];
    if (p === undefined) return fail();
    if (/^[\d.]/.test(p)) {
      const v = Number(p);
      return Number.isNaN(v) ? fail() : { t: 'n', v };
    }
    if (/^[a-z]$/.test(p)) return { t: 'v', n: p };
    if (p === '(') {
      const e = expr();
      if (toks[i++] !== ')') fail();
      return e;
    }
    return fail();
  };
  try {
    const e = expr();
    return i === toks.length ? e : null;
  } catch {
    return null;
  }
}

function evalNode(n: Node, env: Record<string, number>): number {
  switch (n.t) {
    case 'n':
      return n.v;
    case 'v':
      return env[n.n];
    case 'neg':
      return -evalNode(n.a, env);
    case 'bin': {
      const a = evalNode(n.a, env);
      const b = evalNode(n.b, env);
      if (n.op === '+') return a + b;
      if (n.op === '-') return a - b;
      if (n.op === '*') return a * b;
      if (n.op === '/') return a / b;
      return Math.pow(a, b);
    }
  }
}

function varsOf(n: Node, out: Set<string>): Set<string> {
  if (n.t === 'v') out.add(n.n);
  else if (n.t === 'neg') varsOf(n.a, out);
  else if (n.t === 'bin') {
    varsOf(n.a, out);
    varsOf(n.b, out);
  }
  return out;
}

const close = (a: number, b: number) => Math.abs(a - b) <= EPS * Math.max(1, Math.abs(a), Math.abs(b));

/** Эквивалентность подстановкой случайных значений переменных. */
function sameExpr(input: string, answer: string): boolean {
  const prep = (s: string) => normalize(s).replace(/х/g, 'x').replace(/,/g, '.').toLowerCase();
  const a = parseExpr(prep(input));
  const b = parseExpr(prep(answer));
  if (!a || !b) return false;
  const vars = [...varsOf(b, varsOf(a, new Set<string>()))];
  const rng = mulberry32(2024);
  let valid = 0;
  for (let k = 0; k < 60 && valid < 5; k++) {
    const env: Record<string, number> = {};
    for (const v of vars) env[v] = randint(rng, -24, 24) / 2;
    const x = evalNode(a, env);
    const y = evalNode(b, env);
    if (!Number.isFinite(x) && !Number.isFinite(y)) continue;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !close(x, y)) return false;
    valid++;
    if (vars.length === 0) break;
  }
  return valid >= 1;
}

// ---- Проверка ----

/** Буква варианта: русская раскладка тоже годится (а б в г д по порядку, «с» как латинская c). */
const letter = (s: string) => s.toLowerCase().replace(/[).]$/, '').replace(/[абвгдс]/g, (c) => 'abcdec'['абвгдс'.indexOf(c)]);

function isCorrect(input: string, answer: Answer): boolean {
  const s = normalize(input);
  if (s === '') return false;
  switch (answer.type) {
    case 'int': {
      const n = parseNum(s);
      return n !== null && n === answer.value;
    }
    case 'decimal': {
      const n = parseNum(s);
      return n !== null && Math.abs(n - answer.value) <= (answer.tol ?? EPS);
    }
    case 'fraction': {
      const f = parseFraction(s);
      if (!f || f[1] === 0 || answer.den === 0) return false;
      if (f[0] * answer.den !== answer.num * f[1]) return false;
      return !answer.reduced || gcd(f[0], f[1]) === 1;
    }
    case 'choice':
      return letter(s) === letter(answer.value);
    case 'multi': {
      const nums = parseList(s);
      if (!nums || nums.length !== answer.values.length) return false;
      const got = [...nums].sort((x, y) => x - y);
      const want = [...answer.values].sort((x, y) => x - y);
      return got.every((v, i) => close(v, want[i]));
    }
    case 'point': {
      const nums = parseList(s);
      return !!nums && nums.length === 2 && close(nums[0], answer.x) && close(nums[1], answer.y);
    }
    case 'expr':
      return sameExpr(input, answer.value);
  }
}

export function checkAnswer(input: string, answer: Answer, mistakes: Mistake[] = []): CheckResult {
  if (isCorrect(input, answer)) return { ok: true };
  const fix = answer.type === 'choice' ? letter : (x: string) => x;
  const s = fix(normalize(input));
  const n = parseNum(s);
  for (const m of mistakes) {
    const ms = fix(normalize(m.answer));
    const mn = parseNum(ms);
    if (s === ms || (n !== null && mn !== null && n === mn)) return { ok: false, mistakeTag: m.tag };
  }
  return { ok: false };
}

/** Ответ в виде текста (режим педагога). */
export function formatAnswer(a: Answer): string {
  switch (a.type) {
    case 'int':
    case 'decimal':
    case 'choice':
    case 'expr':
      return String(a.value);
    case 'fraction':
      return a.den === 1 ? String(a.num) : `${a.num}/${a.den}`;
    case 'multi':
      return a.values.join('; ');
    case 'point':
      return `(${a.x}; ${a.y})`;
  }
}
