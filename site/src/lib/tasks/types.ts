export type Answer =
  | { type: 'int'; value: number }
  | { type: 'decimal'; value: number; tol?: number }
  | { type: 'fraction'; num: number; den: number; reduced?: boolean }
  | { type: 'choice'; value: string }
  | { type: 'multi'; values: number[] }
  | { type: 'point'; x: number; y: number }
  | { type: 'expr'; value: string };

/** Известная ошибка: введённый ответ и тег, по которому берётся текст пояснения. */
export type Mistake = { answer: string; tag: string };

export type CheckResult = { ok: boolean; mistakeTag?: string };

/** Ссылка на строку-шаблон (ключ) с параметрами подстановки. */
export type Msg = { key: string; params: Record<string, string | number> };

/** Что возвращает generate() любого генератора. */
export type Generated = {
  params: Record<string, string | number>;
  answer: Answer;
  text: Msg;
  steps: Msg[];
  hints: Msg[];
};

/** Шаблоны текстов одного языка: ключ -> строка, плюс список имён. */
export type Templates = Record<string, string | string[]>;

/** Ручная задача: tasks.json темы. */
export type ManualTask = {
  id: string;
  level: 1 | 2 | 3;
  sets: string[];
  answer: Answer;
  verify?: string;
  mistakes?: Mistake[];
  exam_style?: string[];
  we_do?: { answer: Answer }[];
};

/** Тексты ручной задачи: tasks.<lang>.json темы. */
export type TaskTexts = {
  q: string;
  hints?: string[];
  solution?: string[];
  mistakes?: Record<string, string>;
  we_do?: string[];
  /** Помощь на каждом шаге we_do: общая подсказка и пояснения к частым неверным ответам (ключ: ответ). */
  we_do_help?: { hint: string; mistakes?: Record<string, string> }[];
};
