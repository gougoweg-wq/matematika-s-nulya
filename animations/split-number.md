# Анимация «Фишки не пропадают» (SplitNumber)

Тема 1 класса: разложить число на две части.

## Цель (одна строка)
Ученик видит, что при разложении n = a + b фишек остаётся столько же, они только лежат по-другому.

## Шаги
1. n фишек в одной кучке, счётчик «Было n».
2. Фишки разъезжаются на две кучки: a (ink) и b (violet), под кучками числа a и b.
3. Над кучками появляется «a + b».
4. Кучки съезжаются обратно, цвета сохраняются: это те же фишки.
5. Счётчик «Было n, стало n: столько же», над фишками «n = a + b», пучок обведён.

## Как вставить в MDX
```mdx
<SplitNumber lang="ru" n={5} a={2} />
```
Компонент зарегистрирован в `site/src/components/TopicBody.astro`, import в MDX не нужен.

## Props
| prop | тип | по умолчанию | смысл |
|---|---|---|---|
| lang | 'ru' \| 'en' | обязателен | язык |
| n | number | 5 | сколько фишек, целое от 2 до 10 |
| a | number | 2 | размер первой кучки, целое от 1 до n − 1 |

Допустимо: n от 2 до 10, a от 1 до n − 1. Недопустимое значение останавливает сборку.

## Управление
Кнопки «Назад / Дальше / Сначала» (ключи `anim.prev/next/reset`), стрелки ← и → при фокусе на анимации, подпись шага в `aria-live="polite"`, автозапуска нет. При `prefers-reduced-motion` кадры меняются мгновенно. Несколько экземпляров на странице независимы.

## Подписи
`site/src/components/anim/split-number.i18n.json` (ru, en; для остальных языков берётся ru). Подстановки `{...}` заполняются в `split-number.ts`.

## Печать и PDF
Все кадры рендерятся статичными SVG в `.anim-print` (в `@media print` показываются подряд с подписями).

## Файлы
- `site/src/components/anim/SplitNumber.astro` разметка
- `site/src/components/anim/split-number.ts` чистые функции кадров, init
- `site/src/components/anim/split-number.i18n.json` подписи
- `site/src/components/anim/anim-core.ts`, `anim-base.css`, `AnimShell.astro` общее ядро, стили, оболочка
- `site/tests/split-number.test.ts` тесты (`npx vitest run tests/split-number.test.ts`)
