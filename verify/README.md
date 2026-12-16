# verify/

Проверки, которые не берут логику из кода сайта: Python считает сам.

- `python3 verify/check_generators.py [--count N] [gen-id]`: для каждого `generators/*.ts` дамп 10 000 seed на уровень (`dump_generator.ts` через tsx из `site/`), независимый пересчёт ответа и шагов, ограничения уровня, наличие шаблонов во всех языках. Для нового генератора добавь функцию в `CHECKERS`.
- `python3 verify/check_tasks.py [--root DIR]`: обходит `content/topics/*/*/tasks.json`, считает `verify` безопасно через `ast` (числа, `+ - * / **`, скобки, `Fraction`), сравнивает с `answer`, проверяет тексты (`q`, `hints` не меньше 2, `solution` не меньше 1, тексты для тегов `mistakes`, `we_do`), уровни 1..3.
- Тесты движка: `cd site && npm test` (vitest, `site/tests/`).

Код возврата не 0 при любом расхождении. На пустом наборе задач проходят.
