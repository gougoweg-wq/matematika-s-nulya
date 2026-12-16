"""Сравнивает класс темы в ядре с классом, где её проходят программы.

Класс программы = возраст начала (первое число в колонке age) минус 6.
Печатает темы, где хотя бы одна система проходит тему на 2+ класса раньше или позже ядра.
Пишет research/grade_gaps.csv. Запуск: python3 research/report_grades.py
"""
import csv
import re
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).parent


def start_grade(age):
    m = re.search(r"\d+", age or "")
    return int(m.group()) - 6 if m else None


def main():
    core = {r["id"]: r for r in csv.DictReader((HERE / "core_map.csv").open(encoding="utf-8"))}
    grades = defaultdict(lambda: defaultdict(list))
    for r in csv.DictReader((HERE / "crosswalk_long.csv").open(encoding="utf-8")):
        g = start_grade(r["age"])
        if g is None or r["program"] in {"ru_oge", "ru_ege_base", "ru_ege_prof", "sat", "uz_dtm"}:
            continue  # экзамены проверяют накопленное, класс по ним не считаем
        for i in filter(None, r["core_ids"].split(";")):
            grades[i][r["system"]].append(g)
    rows = []
    for i, t in core.items():
        cg = int(t["grade_core"])
        for sys_, gs in grades[i].items():
            g = min(gs)
            if abs(g - cg) >= 2:
                rows.append([i, cg, sys_, g, g - cg])
    with (HERE / "grade_gaps.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["id", "grade_core", "system", "grade_in_system", "diff"])
        w.writerows(sorted(rows, key=lambda r: (r[0], r[2])))
    by_sys = defaultdict(lambda: [0, 0])
    for _, _, s, _, d in rows:
        by_sys[s][d > 0] += 1
    print(f"расхождений на 2+ класса: {len(rows)} (тем: {len({r[0] for r in rows})})")
    for s, (early, late) in sorted(by_sys.items()):
        print(f"  {s}: раньше ядра {early}, позже ядра {late}")


if __name__ == "__main__":
    main()
