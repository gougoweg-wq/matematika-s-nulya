"""Собирает crosswalk из research/crosswalk/<sys>.csv и research/core_map.csv.

Выход:
  research/crosswalk_long.csv  одна строка = пункт программы -> id тем ядра
  research/crosswalk.csv       одна строка = тема ядра -> пункты всех систем
Печатает покрытие: темы ядра без единого пункта программ.
Запуск (после build_core_map.py): python3 research/build_crosswalk.py
"""
import csv
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).parent
SYSTEMS = ["ru", "uk", "cambridge", "ib", "us", "il", "lv", "de", "es"]

# Предложенные агентами новые slug -> slug в карте ядра v1
ALIAS = {
    "beskonechnaya-geometricheskaya-summa": "beskonechnaya-gp",
    "dvusstoronnie-tablicy-chastot": "dvusstoronnie-tablicy",
    "impuls-energiya": "impuls-soudareniya;rabota-energiya",
    "proizvodyashchie-funkcii-veroyatnostey": "proizvodyashchie-funkcii",
    "rabota-energiya-moshchnost": "rabota-energiya",
    "racionalnye-funkcii-asimptoty": "racionalnye-funkcii",
    "sobstvennye-znacheniya-matric": "sobstvennye-znacheniya",
    "summirovanie-ryadov-metod-raznostey": "summirovanie-ryadov",
    "teoremy-hord-i-sekushchih": "teoremy-hord-sekushchih",
    "teoremy-o-srednem-znachenii": "teoremy-o-srednem",
    "vyborochnoe-srednee-doveritelnye-intervaly": "doveritelnye-intervaly",
    "zakon-guka-uprugaya-energiya": "zakon-guka",
}


def main():
    core = list(csv.DictReader((HERE / "core_map.csv").open(encoding="utf-8")))
    by_slug = {r["id"].split("-", 3)[3]: r["id"] for r in core}
    long_rows, per_topic, errors = [], defaultdict(lambda: defaultdict(list)), []
    for sys_ in SYSTEMS:
        for r in csv.DictReader((HERE / "crosswalk" / f"{sys_}.csv").open(encoding="utf-8")):
            if r["match"] == "skip":
                continue
            raw = r["new_slug"] if r["match"] == "new" else r["core_slugs"]
            slugs = []
            for s in filter(None, raw.split(";")):
                slugs += ALIAS.get(s, s).split(";")
            ids = []
            for s in slugs:
                if s in by_slug:
                    ids.append(by_slug[s])
                else:
                    errors.append(f"{sys_} {r['code']}: нет темы {s}")
            long_rows.append([sys_, r["program"], r["grade_label"], r["age"], r["code"],
                              r["topic_ru"], ";".join(ids), r["match"]])
            for i in ids:
                per_topic[i][sys_].append(f"{r['grade_label']}: {r['code']}")
    if errors:
        print("\n".join(errors))
        sys.exit(1)
    with (HERE / "crosswalk_long.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["system", "program", "grade_label", "age", "code", "topic_ru", "core_ids", "match"])
        w.writerows(long_rows)
    with (HERE / "crosswalk.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["id", "grade_core", "title_ru", "n_systems"] + SYSTEMS)
        for t in core:
            cov = per_topic.get(t["id"], {})
            w.writerow([t["id"], t["grade_core"], t["title_ru"], len(cov)]
                       + [" | ".join(cov.get(s, [])) for s in SYSTEMS])
    empty = [t["id"] for t in core if t["id"] not in per_topic]
    print(f"пунктов сопоставлено: {len(long_rows)}, тем ядра: {len(core)}")
    print(f"тем без единого пункта программ: {len(empty)}")
    for e in empty:
        print("  ", e)
    hist = defaultdict(int)
    for t in core:
        hist[len(per_topic.get(t["id"], {}))] += 1
    print("тем по числу систем, где они есть:", dict(sorted(hist.items())))


if __name__ == "__main__":
    main()
