"""Выгрузка карты ядра и программ в данные сайта: site/src/data/core.json и programs.json.
Запуск: python3 research/export_site_data.py (из корня проекта или из research/)."""
import csv, json
from pathlib import Path

R = Path(__file__).resolve().parent
OUT = R.parent / "site" / "src" / "data"

SYSTEMS = [  # порядок на сайте
    ("ru", "Россия", "Russia"),
    ("uk", "Англия (UK)", "England (UK)"),
    ("cambridge", "Cambridge International", "Cambridge International"),
    ("ib", "International Baccalaureate (IB)", "International Baccalaureate (IB)"),
    ("us", "США (Common Core)", "USA (Common Core)"),
    ("il", "Израиль", "Israel"),
    ("lv", "Латвия", "Latvia"),
    ("de", "Германия", "Germany"),
    ("es", "Испания", "Spain"),
]
PROGRAMS = {  # код программы -> (ru, en)
    "ru_frp": ("Федеральная рабочая программа", "Federal curriculum"),
    "ru_oge": ("ОГЭ", "OGE (grade 9 exam)"),
    "ru_ege_base": ("ЕГЭ база", "EGE basic"),
    "ru_ege_prof": ("ЕГЭ профиль", "EGE advanced"),
    "uk_nc": ("National Curriculum", "National Curriculum"),
    "gcse": ("GCSE", "GCSE"),
    "alevel": ("A-level", "A-level"),
    "alevel_fm": ("A-level Further Maths", "A-level Further Maths"),
    "cam_primary": ("Cambridge Primary", "Cambridge Primary"),
    "cam_lowersec": ("Cambridge Lower Secondary", "Cambridge Lower Secondary"),
    "igcse_0580": ("IGCSE 0580", "IGCSE 0580"),
    "igcse_0607": ("IGCSE 0607", "IGCSE 0607"),
    "cam_as_a": ("AS & A Level 9709", "AS & A Level 9709"),
    "cam_fm": ("Further Mathematics 9231", "Further Mathematics 9231"),
    "ib_pyp": ("IB PYP", "IB PYP"),
    "ib_myp": ("IB MYP", "IB MYP"),
    "ib_dp_aa": ("IB DP Analysis & Approaches", "IB DP Analysis & Approaches"),
    "ib_dp_ai": ("IB DP Applications & Interpretation", "IB DP Applications & Interpretation"),
    "us_cc": ("Common Core K-8", "Common Core K-8"),
    "us_hs": ("High School", "High School"),
    "ap_calc_ab": ("AP Calculus AB", "AP Calculus AB"),
    "sat": ("SAT", "SAT"),
    "il": ("Программа Минпросвещения", "Ministry of Education curriculum"),
    "il_bagrut": ("Багрут", "Bagrut"),
    "lv": ("Skola2030, 1-9 класс", "Skola2030, grades 1-9"),
    "lv_vid": ("Средняя школа: Matemātika I/II", "Secondary: Matemātika I/II"),
    "lv_exam": ("Экзамены", "Exams"),
    "de_kmk": ("Стандарты KMK", "KMK standards"),
    "de_land": ("Бавария: LehrplanPLUS", "Bavaria: LehrplanPLUS"),
    "de_abitur": ("Abitur", "Abitur"),
    "es_primaria": ("Primaria", "Primaria"),
    "es_eso": ("ESO", "ESO"),
    "es_bach": ("Bachillerato", "Bachillerato"),
    "es_pau": ("PAU", "PAU"),
}

EN_WORDS = [  # порядок важен: длинные раньше
    ("вероятность и статистика", "Probability and statistics"), ("алгебра", "Algebra"), ("геометрия", "Geometry"),
    ("база", "basic"), ("углубл.", "advanced"), ("задания", "tasks"),
    ("темы", "topics"), ("(стандарт)", "(standard)"), ("(общий блок RD 217/2022)", "(common block RD 217/2022)"),
    ("יח\"ל", "units"), ("Багрут", "Bagrut"), ("Экзамен", "Exam"), ("КЭС (кодификатор)", "content codifier"), ("ОГЭ", "OGE"), ("ЕГЭ", "EGE"), ("профиль", "advanced"), ("КЭС", "content codifier"),
]

def label_en(label):
    """Английская подпись ступени: «7 кл. алгебра» -> «Grade 7, Algebra»."""
    if " / " in label and label.startswith("כיתה"):  # иврит / N кл.
        label = label.split(" / ", 1)[1]
    import re
    m = re.match(r"^(\d+) кл\.\s*(.*)$", label)
    if m:
        rest = label_en(m.group(2)) if m.group(2) else ""
        return f"Grade {m.group(1)}" + (f", {rest}" if rest else "")
    m = re.match(r"^Экзамен (\d+) кл\.\s*(.*)$", label)
    if m:
        return f"Exam, grade {m.group(1)}" + (f" {m.group(2)}" if m.group(2) else "")
    for ru, en in EN_WORDS:
        label = label.replace(ru, en)
    return label[0].upper() + label[1:] if label and label[0].islower() else label

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    topics = []
    for r in csv.DictReader((R / "core_map.csv").open()):
        topics.append({
            "id": r["id"], "slug": r["id"].split("-", 3)[3], "grade": int(r["grade_core"]),
            "strand": r["strand"], "order": int(r["order"]),
            "title": {"ru": r["title_ru"], "en": r["title_en"]},
            "prerequisites": [x for x in r["prerequisites"].split(";") if x],
            "leads_to": [x for x in r["leads_to"].split(";") if x],
            "key": r["key_topic"] == "1",
        })
    ids = {t["id"] for t in topics}

    systems = {s: {"id": s, "title": {"ru": ru, "en": en}, "programs": []} for s, ru, en in SYSTEMS}
    progs, steps = {}, {}
    for r in csv.DictReader((R / "crosswalk_long.csv").open()):
        sysd = systems[r["system"]]
        p = r["program"]
        if p not in progs:
            ru, en = PROGRAMS[p]
            progs[p] = {"id": p, "title": {"ru": ru, "en": en}, "steps": []}
            sysd["programs"].append(progs[p])
        key = (p, r["grade_label"])
        if key not in steps:
            st = {"id": f"{p}-{len(progs[p]['steps']) + 1}", "label": r["grade_label"], "label_en": label_en(r["grade_label"]), "age": r["age"], "items": []}
            steps[key] = st
            progs[p]["steps"].append(st)
        core = [x for x in r["core_ids"].split(";") if x]
        assert all(c in ids for c in core), (r["code"], core)
        steps[key]["items"].append({"code": r["code"], "title": r["topic_ru"], "topics": core, "match": r["match"]})

    # обратные ссылки: где тема встречается в программах
    refs = {t["id"]: [] for t in topics}
    for s in systems.values():
        for p in s["programs"]:
            for st in p["steps"]:
                for it in st["items"]:
                    for c in it["topics"]:
                        ref = {"system": s["id"], "program": p["id"], "step": st["id"], "label": st["label"], "label_en": st["label_en"]}
                        if ref not in refs[c]:
                            refs[c].append(ref)
    for t in topics:
        t["programs"] = refs[t["id"]]

    (OUT / "core.json").write_text(json.dumps(topics, ensure_ascii=False, indent=0))
    (OUT / "programs.json").write_text(json.dumps(list(systems.values()), ensure_ascii=False, indent=0))
    n_steps = sum(len(p["steps"]) for s in systems.values() for p in s["programs"])
    print(f"тем: {len(topics)}, систем: {len(systems)}, программ: {len(progs)}, ступеней: {n_steps}")

if __name__ == "__main__":
    main()
