"""Собирает research/core_map.csv из research/core_map_src.txt и проверяет карту.

Проверки: slug уникальны, пререквизиты существуют и стоят раньше темы, у каждой темы,
кроме стартовых (noauto без явных пререквизитов), есть хотя бы один пререквизит.
Запуск: python3 research/build_core_map.py
"""
import csv
import re
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).parent
SRC = HERE / "core_map_src.txt"
OUT = HERE / "core_map.csv"
STRANDS = {"num", "ari", "alg", "fun", "geo", "mea", "dat", "wrd", "log", "cal", "mec"}


def parse():
    topics, grade, order = [], None, 0
    for n, line in enumerate(SRC.read_text(encoding="utf-8").splitlines(), 1):
        line = line.strip()
        if not line or line.startswith("# "):
            continue
        if line.startswith("## "):
            grade, order = int(line[3:]), 0
            continue
        parts = [p.strip() for p in re.split(r"(?<=\s)\|(?=\s|$)", line)]
        if len(parts) != 6:
            sys.exit(f"строка {n}: ожидалось 6 полей, получено {len(parts)}: {line}")
        strand, slug, ru, en, extra, flags = parts
        if strand not in STRANDS:
            sys.exit(f"строка {n}: неизвестная ветка {strand}")
        order += 10
        flags = flags.split()
        topics.append({
            "grade": grade, "order": order, "strand": strand, "slug": slug,
            "ru": ru, "en": en,
            "extra": [s for s in extra.split(",") if s],
            "auto": "noauto" not in flags,
            "key": "key" in flags,
            "only": next((f[5:] for f in flags if f.startswith("only=")), ""),
        })
    return topics


def build(topics):
    errors = []
    dup = [s for s, c in Counter(t["slug"] for t in topics).items() if c > 1]
    if dup:
        errors.append(f"повторяются slug: {dup}")
    seen, last_in_strand = {}, {}
    for t in topics:
        t["id"] = f"g{t['grade']:02d}-{t['strand']}-{t['order']:04d}-{t['slug']}"
        prereq = []
        if t["auto"] and t["strand"] in last_in_strand:
            prereq.append(last_in_strand[t["strand"]])
        for s in t["extra"]:
            if s not in seen:
                errors.append(f"{t['slug']}: пререквизит {s} не найден или стоит позже")
            elif seen[s] not in prereq:
                prereq.append(seen[s])
        if not prereq and t["grade"] > 1:
            errors.append(f"{t['slug']}: нет пререквизитов")
        t["prereq"] = prereq
        seen[t["slug"]] = t["id"]
        last_in_strand[t["strand"]] = t["id"]
    leads = {t["id"]: [] for t in topics}
    for t in topics:
        for p in t["prereq"]:
            leads[p].append(t["id"])
    for t in topics:
        t["leads_to"] = leads[t["id"]]
    return errors


def main():
    topics = parse()
    errors = build(topics)
    if errors:
        print("\n".join(errors))
        sys.exit(1)
    with OUT.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["id", "grade_core", "strand", "order", "title_ru", "title_en",
                    "prerequisites", "leads_to", "key_topic", "only_in"])
        for t in topics:
            w.writerow([t["id"], t["grade"], t["strand"], t["order"], t["ru"], t["en"],
                        ";".join(t["prereq"]), ";".join(t["leads_to"]),
                        int(t["key"]), t["only"]])
    by_grade = Counter(t["grade"] for t in topics)
    print(f"тем: {len(topics)}, ключевых: {sum(t['key'] for t in topics)}")
    print("по классам:", ", ".join(f"{g}: {c}" for g, c in sorted(by_grade.items())))
    orphans = [t["slug"] for t in topics if not t["leads_to"] and t["grade"] < 11]
    print(f"тупики до 11 класса (ни на что не ведут): {len(orphans)}")


if __name__ == "__main__":
    main()
