// Общий словарик терминов: content/glossary/<lang>.json, ключ = id термина.
// { "desyatok": { "term": "десяток", "def": "...", "example": "..." } }
import { LANGS, type Lang } from './site';

export interface Entry { term: string; def: string; example?: string }
const files = import.meta.glob<Record<string, Entry>>('../../../content/glossary/*.json', { eager: true, import: 'default' });
const data = (lang: Lang): Record<string, Entry> => files[`../../../content/glossary/${lang}.json`] ?? {};

/** Термин на языке страницы (нет перевода: русский). Нет термина вовсе: ошибка сборки. */
export function entry(id: string, lang: Lang): Entry {
  const e = data(lang)[id] ?? data('ru')[id];
  if (!e) throw new Error(`Словарик: нет термина «${id}» в content/glossary/ru.json`);
  return e;
}

export const allEntries = (lang: Lang) =>
  Object.entries({ ...data('ru'), ...data(lang) })
    .map(([id]) => ({ id, ...entry(id, lang) }))
    .sort((a, b) => a.term.localeCompare(b.term, lang));

/** Язык страницы по адресу (/<base>/<lang>/...). */
export const langOf = (u: URL): Lang =>
  (u.pathname.split('/').find((s) => (LANGS as readonly string[]).includes(s)) as Lang) ?? 'ru';
