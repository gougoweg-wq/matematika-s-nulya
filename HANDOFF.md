# HANDOFF: Математика с нуля RTS

Обновлено: 16.12.2026. Главный документ проекта: `PROMPT_sait_matematika.md`.

## Решения Матвея (16.12)
- Программы: РФ (+ОГЭ/ЕГЭ), UK, Cambridge, IB, US, Израиль, Латвия, Германия (KMK + Бавария), Испания (LOMLOE). Узбекистан не нужен.
- Языки: ru (исходник), en, lv, he, uk, de, es. Сейчас на сайте ru и en.
- GitHub: `gougoweg-wq`. Публикация только после «да» Матвея (workflow `deploy.yml` запускается вручную).
- Дизайн: UI kit RTS из «Мозга» Hub (https://hub.rts.school/u/boris/brain-school/, раздел «Бренд и голос»), структура блоков как в PDF-методичках, страницы «тетрадь в клетку». Hub требует вход, Матвей логинится сам.
- Способы решения: основным показывается способ выбранной программы, ниже «Другие способы» (ТЗ 6.4, каталог `research/metody.csv`).
- Главный сценарий: выбрал программу и ступень (Year 4, 7 класс, MYP 1-3...) → видишь её пункты по порядку и темы сайта по ним.

## Где мы
- Этап 0 готов: 9 систем, 4252 пункта программ, карта ядра v2 (368 тем), у каждой темы есть пункт программы.
- Этап 1 (скелет сайта) в работе: см. ниже.

## Сайт (`site/`, Astro 7.4, Node 22.23)
- Данные: `python3 research/export_site_data.py` → `site/src/data/core.json`, `programs.json` (запускать после изменений карты/crosswalk).
- Страницы: `/[lang]/` главная (выбор системы → программы → ступени), `/[lang]/programma/<step>/` ступень программы, `/[lang]/klass/<n>/` карта класса ядра, `/[lang]/tema/<slug>/` тема, `/[lang]/print/tema/<slug>/` печать, `/[lang]/trenazher/`, `/[lang]/poisk/`.
- Контент тем: `content/topics/gNN/<id>/` (topic.json, ru.mdx, en.mdx, tasks*.json, teacher.ru.mdx). Тема «готова», если есть ru.mdx.
- MDX-компоненты: `site/src/components/theory/` (Callout, Rule, Steps/Step, Methods/Method, Mistake, Hinge, Teacher, ## = раздел), Tasks, Trainer, MakeTen.
- Прогресс, выбранная программа, режим педагога: localStorage (`site/src/lib/progress.ts`).
- Стиль: `site/src/styles/tokens.css`, `global.css`; анимации: `animations/STYLE.md`.

## Команды
```
python3 research/build_core_map.py      # карта ядра + проверка пререквизитов
python3 research/build_crosswalk.py     # crosswalk + покрытие (SYSTEMS: 9 систем)
python3 research/export_site_data.py    # данные для сайта
cd site && npm test                     # vitest
cd site && npm run build                # astro + pagefind + PDF
cd site && npm run test:e2e             # Playwright смоук (после build)
python3 verify/check_tasks.py && python3 verify/check_generators.py
```

## Открытые вопросы
- Израиль: сайты министерства закрыты вне Израиля, 1–6 классы собраны по заголовкам. Нужен PDF программы от кого-то из RTS.
- Испания: нет раскладки по годам (Primaria циклами, 1º–3º ESO блоком).
- Способы решения: по Латвии и Израилю основной способ не подтверждён.
