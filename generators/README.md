# Генераторы задач

Один тип задачи = один модуль `generators/<id>.ts` + файл шаблонов `generators/<id>.i18n.json`.
Движок проверки ответов: `site/src/lib/tasks/`. Тренажёр: `site/src/components/Trainer.astro`.

## Интерфейс

```ts
export const meta = { id: "add-sub-bridge-10", topic: "perehod-cherez-desyatok", levels: [1, 2, 3] };

export function generate(seed: number, level: 1 | 2 | 3): {
  params: Record<string, string | number>; // всё, из чего пересчитывается ответ (для verify/)
  answer: Answer;                          // тип Answer из site/src/lib/tasks/types.ts
  text: { key: string; params: {...} };    // условие: ключ шаблона и параметры
  steps: { key: string; params: {...} }[]; // шаги решения
  hints: { key: string; params: {...} }[]; // подсказки по порядку (лестница)
};
```

Правила:
- Одинаковый seed и уровень дают одинаковый результат. Случайность только через `mulberry32(seed)` из `rng.ts`.
- В генераторе нет текстов, только ключи и числа. Тексты лежат в `<id>.i18n.json`.
- Генератор сам отбрасывает вырожденные случаи (цикл с перебором по тому же ГСЧ).
- В `params` обязателен `kind` (вариант задачи) и все числа, нужные для пересчёта ответа.
- Имя персонажа: в `params` кладётся `nameIdx` (целое), имя берёт `renderMsg` из списка `names` нужного языка.

## Шаблоны (`<id>.i18n.json`)

```json
{ "ru": { "names": ["Саша"], "l1": "{a} + {b} = ?", "step.add.ten": "..." },
  "en": { "names": ["Alex"],  "l1": "{a} + {b} = ?", "step.add.ten": "..." } }
```
Подстановка `{a}`, `{b}`, `{name}`. Каждый ключ из `text`, `steps`, `hints` обязан быть во всех языках.
Рендер: `renderMsg(templates[lang], msg)` из `site/src/lib/tasks/render.ts`.

## Как добавить генератор

1. `generators/<id>.ts` и `generators/<id>.i18n.json`.
2. Добавить в реестр `GENS` в `site/src/lib/tasks/trainer-client.ts` (два import и одна строка).
3. Тесты в `site/tests/` (детерминизм, ограничения уровней).
4. В `verify/check_generators.py` добавить функцию независимого пересчёта для нового `kind` (словарь `CHECKERS`).
5. Прогнать: `cd site && npx vitest run`, `python3 verify/check_generators.py`.
