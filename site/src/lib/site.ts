import ru from '../i18n/ru.json';
import en from '../i18n/en.json';
import coreData from '../data/core.json';
import programsData from '../data/programs.json';

export const LANGS = ['ru', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export const RTL_LANGS: string[] = ['he'];
export const dir = (lang: string) => (RTL_LANGS.includes(lang) ? 'rtl' : 'ltr');

const DICTS: Record<Lang, Record<string, string>> = { ru, en };

/** Перевод строки интерфейса с подстановкой {n}. Нет строки в языке: берём русскую. */
export function t(lang: Lang, key: string, vars: Record<string, string | number> = {}): string {
  let s = DICTS[lang][key] ?? DICTS.ru[key] ?? key;
  for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}

/** Ссылка внутри сайта с учётом base (GitHub Pages). */
export function url(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}/${path.replace(/^\//, '')}`;
}

export type Localized = { ru: string; en: string; [k: string]: string };
export type Topic = {
  id: string; slug: string; grade: number; strand: string; order: number;
  title: Localized; prerequisites: string[]; leads_to: string[]; key: boolean;
  programs: { system: string; program: string; step: string; label: string; label_en: string }[];
};
export type Step = { id: string; label: string; label_en: string; age: string; items: { code: string; title: string; topics: string[]; match: string }[] };
export type Program = { id: string; title: Localized; steps: Step[] };
export type System = { id: string; title: Localized; programs: Program[] };

export const topics = coreData as Topic[];
export const systems = programsData as System[];
export const topicById = new Map(topics.map((x) => [x.id, x]));
export const topicBySlug = new Map(topics.map((x) => [x.slug, x]));
export const grades = [...new Set(topics.map((x) => x.grade))].sort((a, b) => a - b);

export const loc = (v: Localized, lang: Lang) => v[lang] || v.ru;
/** Подпись ступени на языке страницы (для не-ru берём английскую). */
export const stepLabel = (st: { label: string; label_en: string }, lang: Lang) => (lang === 'ru' ? st.label : st.label_en);
export const topicUrl = (lang: Lang, x: Topic) => url(`${lang}/tema/${x.slug}/`);

export function findStep(stepId: string) {
  for (const s of systems) for (const p of s.programs) for (const st of p.steps) if (st.id === stepId) return { system: s, program: p, step: st };
  return undefined;
}

/** Названия веток ядра (strand). */
export const STRANDS: Record<string, Localized> = {
  num: { ru: 'Числа', en: 'Number' },
  ari: { ru: 'Вычисления', en: 'Calculation' },
  alg: { ru: 'Алгебра', en: 'Algebra' },
  fun: { ru: 'Функции', en: 'Functions' },
  geo: { ru: 'Геометрия', en: 'Geometry' },
  mea: { ru: 'Величины', en: 'Measures' },
  dat: { ru: 'Данные и вероятность', en: 'Data and probability' },
  wrd: { ru: 'Текстовые задачи', en: 'Word problems' },
  log: { ru: 'Логика', en: 'Logic' },
  cal: { ru: 'Анализ', en: 'Calculus' },
  mec: { ru: 'Механика', en: 'Mechanics' },
};
