#!/usr/bin/env python3
"""Проверка генераторов: 10 000 seed на уровень, ответ пересчитывается независимо.

Запуск из корня проекта: python3 verify/check_generators.py [--count N] [gen-id ...]
Для каждого generators/*.ts вызывается node-дамп (tsx), затем Python сам считает
ответ из params и проверяет ограничения уровня. Своя функция для каждого генератора
лежит в CHECKERS: она ничего не берёт из TS-кода.
"""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GEN_DIR = ROOT / "generators"
SITE = ROOT / "site"


# ---------- независимые проверки ----------

def check_add_sub_bridge_10(level, item):
    """Возвращает список ошибок для одного сгенерированного примера."""
    errs = []
    p = item["params"]
    kind = p.get("kind")
    want_kinds = {1: {"add"}, 2: {"sub"}, 3: {"gap-add", "gap-sub", "word-add", "word-sub"}}[level]
    if kind not in want_kinds:
        return [f"kind {kind!r} не для уровня {level}"]

    def is_add(a, b):
        return 2 <= a <= 9 and 2 <= b <= 9 and a + b > 10

    def is_sub(c, b):
        return 11 <= c <= 18 and 2 <= b <= 9 and c % 10 < b

    if kind in ("add", "word-add"):
        a, b = p["a"], p["b"]
        if not is_add(a, b):
            errs.append(f"ограничения сложения нарушены: {a}+{b}")
        want, step_args = a + b, ("add", a, b)
    elif kind in ("sub", "word-sub"):
        c, b = p["c"], p["b"]
        if not is_sub(c, b):
            errs.append(f"ограничения вычитания нарушены: {c}-{b}")
        want, step_args = c - b, ("sub", c, b)
    elif kind == "gap-add":
        a, b, c = p["a"], p["b"], p["c"]
        if not is_add(a, b) or a + b != c:
            errs.append(f"gap-add: {a}+{b}!={c} или нет перехода")
        want, step_args = c - a, ("sub", c, a)
    else:  # gap-sub
        a, b, c = p["a"], p["b"], p["c"]
        if not is_sub(c, b) or c - b != a:
            errs.append(f"gap-sub: {c}-{b}!={a} или нет перехода")
        want, step_args = c - a, ("sub", c, a)

    ans = item["answer"]
    if ans != {"type": "int", "value": want}:
        errs.append(f"ответ {ans}, пересчёт {want}")

    # шаги: числа в шагах должны быть согласованы с задачей
    op, x, y = step_args
    steps = {s["key"]: s["params"] for s in item["steps"]}
    if op == "add":
        need = 10 - x
        exp = {"step.add.split": dict(a=x, b=y, need=need, rest=y - need),
               "step.add.ten": dict(a=x, need=need),
               "step.add.final": dict(rest=y - need, ans=x + y)}
    else:
        u = x - 10
        exp = {"step.sub.split": dict(c=x, b=y, u=u, rest=y - u),
               "step.sub.ten": dict(c=x, u=u),
               "step.sub.final": dict(rest=y - u, ans=x - y)}
    for key, params in exp.items():
        if steps.get(key) != params:
            errs.append(f"шаг {key}: {steps.get(key)} != {params}")
    if len(item["hints"]) < 2:
        errs.append("меньше 2 подсказок")
    if level == 3 and kind.startswith("word") and "nameIdx" not in p:
        errs.append("нет nameIdx")
    return errs


CHECKERS = {"add-sub-bridge-10": check_add_sub_bridge_10}


# ---------- общее ----------

def check_templates(gen_id, seen_msgs):
    """Все ключи есть во всех языках, плейсхолдеры закрыты параметрами."""
    errs = []
    tpl = json.loads((GEN_DIR / f"{gen_id}.i18n.json").read_text(encoding="utf-8"))
    for lang, t in tpl.items():
        if not t.get("names"):
            errs.append(f"{lang}: нет списка names")
        for key, params in seen_msgs.items():
            s = t.get(key)
            if not isinstance(s, str):
                errs.append(f"{lang}: нет шаблона {key}")
                continue
            for ph in re.findall(r"\{(\w+)\}", s):
                if ph not in params and not (ph == "name" and "nameIdx" in params):
                    errs.append(f"{lang}: {key} использует {{{ph}}}, которого нет в params")
        if "—" in json.dumps(t, ensure_ascii=False):
            errs.append(f"{lang}: длинное тире в шаблонах")
    return errs


def dump(gen_id, level, count):
    tsx = SITE / "node_modules" / ".bin" / "tsx"
    cmd = [str(tsx)] if tsx.exists() else ["npx", "tsx"]
    cmd += ["../verify/dump_generator.ts", gen_id, str(level), str(count)]
    r = subprocess.run(cmd, cwd=SITE, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"дамп {gen_id} L{level} упал: {r.stderr[-500:]}")
    return json.loads(r.stdout)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--count", type=int, default=10000)
    ap.add_argument("gens", nargs="*")
    args = ap.parse_args()

    ids = args.gens or sorted(p.stem for p in GEN_DIR.glob("*.ts"))
    failed = False
    for gen_id in ids:
        checker = CHECKERS.get(gen_id)
        if not checker:
            print(f"FAIL {gen_id}: нет независимой проверки в CHECKERS")
            failed = True
            continue
        seen = {}
        for level in (1, 2, 3):
            bad, kinds = 0, set()
            items = dump(gen_id, level, args.count)
            for it in items:
                errs = checker(level, it)
                kinds.add(it["params"].get("kind"))
                for m in [it["text"], *it["steps"], *it["hints"]]:
                    seen.setdefault(m["key"], {}).update(m["params"])
                if errs:
                    bad += 1
                    if bad <= 3:
                        print(f"  {gen_id} L{level} seed {it['seed']}: {'; '.join(errs)}")
            ok = bad == 0 and len(items) == args.count
            failed |= not ok
            print(f"{'OK  ' if ok else 'FAIL'} {gen_id} L{level}: {len(items)} seed, ошибок {bad}, kind: {sorted(kinds)}")
        errs = check_templates(gen_id, seen)
        for e in errs:
            print("  шаблоны:", e)
        failed |= bool(errs)
        print(f"{'FAIL' if errs else 'OK  '} {gen_id}: шаблоны ({len(seen)} ключей)")
    print("ИТОГ:", "есть расхождения" if failed else "всё сходится")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
