# Контент тем

Тема: `topics/gNN/<id>/` с файлами `topic.json`, `ru.mdx` (исходник), `en.mdx`, `tasks.json`, `tasks.<lang>.json`, `teacher.ru.mdx`. Тема появляется на сайте как готовая, когда есть `ru.mdx`.
Общий словарик терминов: `glossary/<lang>.json` (`{"id": {"term", "def", "example"}}`), ключи во всех языках одинаковые.

## MDX
Без frontmatter и import: компоненты передаёт страница. `##` = раздел методички (номер и содержание сайт делает сам), `###` = подраздел. Формулы `$...$` (KaTeX). Длинное тире «—» запрещено.

| Компонент | Пример |
|---|---|
| Слова темы | `<Words ids="desyatok,edinica" />` |
| Термин в тексте | `<Term id="desyatok">десятка</Term>` (не внутри `$...$`) |
| Выноска | `<Callout title="Главное">...</Callout>` |
| Правило | `<Rule title="Правило">...</Rule>` |
| Пошаговый пример | `<Steps title="8 + 5"><Step why="зачем">$8 + 2 = 10$</Step></Steps>` |
| Способы по программам | `<Methods><Method id="make-ten" title="..." main="ru,us" also="ib">...</Method></Methods>` |
| Типичная ошибка | `<Mistake wrong="..." why="..." right="..." />` |
| Вопрос-проверка | `<Hinge q="..." options={[{ text: '13', ok: true, why: '...' }, { text: '12', why: '...' }]} />` |
| Только педагогу | `<Teacher>...</Teacher>` |
| Задачи темы | `<Tasks lang="ru" topic="<id>" set="we-do|you-do|bank" />` |
| Тренажёр | `<Trainer lang="ru" gen="add-sub-bridge-10" />` |
| Анимация десятирамок | `<MakeTen lang="ru" a={8} b={5} />`, `op="-"`, `interactive` |

Коды систем в `Method`: ru, uk, cambridge, ib, us, il, lv, de, es.
