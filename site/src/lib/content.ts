// Контент тем лежит вне site/: content/topics/gNN/<id>/{ru,en}.mdx, teacher.<lang>.mdx, topic.json
import type { Lang, Topic } from './site';

const theory = import.meta.glob<any>('../../../content/topics/*/*/{ru,en}.mdx');
const teacher = import.meta.glob<any>('../../../content/topics/*/*/teacher.{ru,en}.mdx');

const key = (x: Topic, file: string) => `../../../content/topics/g${String(x.grade).padStart(2, '0')}/${x.id}/${file}`;

/** Тема готова, если есть русский исходник. */
export const isReady = (x: Topic) => key(x, 'ru.mdx') in theory;

/** Загрузчик MDX теории на языке (нет перевода: русский исходник). */
export function theoryFor(x: Topic, lang: Lang) {
  const k = key(x, `${lang}.mdx`);
  if (k in theory) return { load: theory[k], lang, fallback: false };
  const r = key(x, 'ru.mdx');
  return r in theory ? { load: theory[r], lang: 'ru' as Lang, fallback: lang !== 'ru' } : undefined;
}

export function teacherFor(x: Topic, lang: Lang) {
  const k = key(x, `teacher.${lang}.mdx`);
  const r = key(x, 'teacher.ru.mdx');
  return teacher[k] ?? teacher[r];
}

// Игры RTS (math-quests) к теме: topic.json → "games": [{ "id", "topic" }], каталог content/games.json
import catalog from '../../../content/games.json';
const meta = import.meta.glob<any>('../../../content/topics/*/*/topic.json', { eager: true, import: 'default' });
export function gamesFor(x: Topic, lang: Lang) {
  const list: { id: string; topic: string }[] = meta[key(x, 'topic.json')]?.games ?? [];
  return list.map(({ id, topic }) => {
    const g = (catalog.games as Record<string, any>)[id];
    if (!g) throw new Error(`Игра «${id}» не найдена в content/games.json`);
    return {
      id,
      title: g.title[lang] ?? g.title.ru,
      about: g.about[lang] ?? g.about.ru,
      three: !!g.three, // нужна 3D-графика (WebGL)
      warmup: !!g.warmup, // тренирует то, что нужно до темы
      href: `${catalog.base}${id}/?topic=${encodeURIComponent(topic)}&lang=${lang}`,
      thumb: `${catalog.base}${id}/${lang === 'ru' ? 'thumb.webp' : 'thumb-en.webp'}`,
    };
  });
}
