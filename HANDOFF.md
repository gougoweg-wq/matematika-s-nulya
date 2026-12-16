# HANDOFF: Математика с нуля RTS

Обновлено: 16.12.2026. Главный документ проекта: `PROMPT_sait_matematika.md`.

## Где мы
Этап 0 (исследование и карта) готов 16.12, итог и спорные места: `research/ETAP0_itog.md`. Следующий: этап 1 (скелет сайта).

| Что | Статус |
|---|---|
| Конспекты программ 6 систем | готовы: `research/programmy/`, 3072 пункта, источники в `research/istochniki.md` |
| Карта тем ядра v1 | 355 тем, 47 ключевых; v0 сохранена в `core_map_src_v0.txt`, правки v0→v1 в `apply_v1.py` |
| Crosswalk | `research/crosswalk.csv`, `crosswalk_long.csv`; сопоставления агентов в `research/crosswalk/<sys>.csv` |
| Расхождения по классам | `research/grade_gaps.csv` (`report_grades.py`) |
| Вопросы Матвею (языки, аккаунт GitHub) | заданы 16.12, ответа нет |

## Карта тем ядра
- Исходник: `research/core_map_src.txt` (править тут, порядок строк = порядок изучения).
- Сборка и проверка: `python3 research/build_core_map.py` → `research/core_map.csv`.
- Класс ядра = класс РФ, где тема появляется впервые; темы не из РФ стоят по возрасту самой ранней программы; 12 = выше программы РФ.
- Пререквизит по умолчанию: предыдущая тема той же ветки; явные дописаны в 5-й колонке.
- Флаг `only=` помечает темы не всех программ (37 тем). После crosswalk заменить на точный список.

## Команды
```
python3 research/build_core_map.py   # карта ядра + проверка пререквизитов
python3 research/build_crosswalk.py  # crosswalk + покрытие
python3 research/report_grades.py    # расхождения классов
```

## Дальше
1. Этап 1: скелет сайта (Astro). Сначала снять стиль с `reference_style/*.pdf` (pdftoppm → png) в `site/src/styles/tokens.css` и `animations/STYLE.md`.
2. Раскладка по программам: из `crosswalk_long.csv` порядок тем по Year/Stage/Grade для фильтра на сайте (`programs` в topic.json).
3. Мелкие правки карты, отложенные: разбить `proizvodnye-elementarnyh`, `regressiya`, `kombinatorika`; уточнить `veroyatnost-chastota-7` и `planirovanie-issledovaniy` (агент отметил пограничные привязки).

## Открытые вопросы к Матвею
- Финальный список языков переводов.
- Аккаунт GitHub для репозитория и сайта (раньше `gougoweg-wq`).
