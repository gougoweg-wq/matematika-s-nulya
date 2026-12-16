# Анимация «Пары до 10 на пальцах» (FingerPairs)

Тема 1 класса: дополнить число до 10.

## Цель (одна строка)
Ученик видит, почему пара для k это 10 − k: каждый палец либо загнут, либо торчит.

## Шаги
1. Две ладони, 10 пальцев.
2. Загнуты k пальцев.
3. Загнутые пересчитаны 1 до k.
4. Торчащие пересчитаны 1 до 10 − k, они окрашены в цвет ответа.
5. «k + (10 − k) = 10», объяснение «каждый палец или загнут, или торчит».

## Как вставить в MDX
```mdx
<FingerPairs lang="ru" k={7} />
<FingerPairs lang="ru" interactive />
```
Компонент зарегистрирован в `site/src/components/TopicBody.astro`, import в MDX не нужен.

## Props
| prop | тип | по умолчанию | смысл |
|---|---|---|---|
| lang | 'ru' \| 'en' | обязателен | язык |
| k | number | 7 | сколько загнуть, целое 1 до 9 |
| interactive | boolean | false | ползунок k под рисунком |

Допустимо: k от 1 до 9. Загибаются пальцы слева направо.

## Управление
Кнопки «Назад / Дальше / Сначала» (ключи `anim.prev/next/reset`), стрелки ← и → при фокусе на анимации, подпись шага в `aria-live="polite"`, автозапуска нет. При `prefers-reduced-motion` кадры меняются мгновенно. Несколько экземпляров на странице независимы.

## Подписи
`site/src/components/anim/finger-pairs.i18n.json` (ru, en; для остальных языков берётся ru). Подстановки `{...}` заполняются в `finger-pairs.ts`.

## Печать и PDF
Все кадры рендерятся статичными SVG в `.anim-print` (в `@media print` показываются подряд с подписями).

## Файлы
- `site/src/components/anim/FingerPairs.astro` разметка
- `site/src/components/anim/finger-pairs.ts` чистые функции кадров, init
- `site/src/components/anim/finger-pairs.i18n.json` подписи
- `site/src/components/anim/anim-core.ts`, `anim-base.css`, `AnimShell.astro` общее ядро, стили, оболочка
- `site/tests/finger-pairs.test.ts` тесты (`npx vitest run tests/finger-pairs.test.ts`)
