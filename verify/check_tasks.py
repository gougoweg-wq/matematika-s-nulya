#!/usr/bin/env python3
"""Проверка ручных задач: content/topics/**/tasks.json.

Запуск: python3 verify/check_tasks.py [--root DIR]
--root: папка, где лежит topics/ (по умолчанию <проект>/content).
Проверяет: verify пересчитывается и равен answer; есть тексты (q, hints >= 2,
solution >= 1) в каждом tasks.<lang>.json темы; у тегов mistakes есть тексты; уровни 1..3.
"""
import argparse
import ast
import json
import operator
import sys
from fractions import Fraction
from pathlib import Path

DEFAULT_ROOT = Path(__file__).resolve().parent.parent / "content"

BIN = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul,
       ast.Div: operator.truediv, ast.Pow: operator.pow}
UN = {ast.USub: operator.neg, ast.UAdd: operator.pos}


def safe_eval(expr):
    """Только числа, + - * / ** и скобки. Всё считается в Fraction."""
    expr = expr.replace("−", "-").replace("×", "*").replace("·", "*").replace("÷", "/").replace(":", "/")
    expr = expr.replace("^", "**")

    def ev(n):
        if isinstance(n, ast.Expression):
            return ev(n.body)
        if isinstance(n, ast.Constant) and isinstance(n.value, (int, float)) and not isinstance(n.value, bool):
            return Fraction(str(n.value))
        if isinstance(n, ast.BinOp) and type(n.op) in BIN:
            a, b = ev(n.left), ev(n.right)
            if isinstance(n.op, ast.Pow):
                if b.denominator != 1 or abs(b) > 64:
                    raise ValueError("степень должна быть небольшим целым")
                return a ** int(b)
            return BIN[type(n.op)](a, b)
        if isinstance(n, ast.UnaryOp) and type(n.op) in UN:
            return UN[type(n.op)](ev(n.operand))
        raise ValueError(f"недопустимый элемент: {type(n).__name__}")

    return ev(ast.parse(expr.strip(), mode="eval"))


def answer_value(a):
    """Числовое значение ответа для сравнения с verify (None: нечисловой тип)."""
    t = a.get("type")
    if t in ("int", "decimal"):
        return Fraction(str(a["value"]))
    if t == "fraction":
        return Fraction(a["num"], a["den"])
    return None


def check_topic(d: Path, errs):
    tasks = json.loads((d / "tasks.json").read_text(encoding="utf-8"))
    langs = {f.name.split(".")[1]: json.loads(f.read_text(encoding="utf-8"))
             for f in sorted(d.glob("tasks.*.json")) if f.name != "tasks.json"}
    if not langs:
        errs.append(f"{d.name}: нет ни одного tasks.<lang>.json")
    ids = [t.get("id") for t in tasks]
    if len(ids) != len(set(ids)):
        errs.append(f"{d.name}: повторяются id")
    for t in tasks:
        tid = f"{d.name}/{t.get('id')}"
        if t.get("level") not in (1, 2, 3):
            errs.append(f"{tid}: level должен быть 1..3")
        if "answer" not in t or "type" not in t["answer"]:
            errs.append(f"{tid}: нет answer")
            continue
        if t.get("verify") is not None:
            want = answer_value(t["answer"])
            try:
                got = safe_eval(t["verify"])
                if want is None:
                    errs.append(f"{tid}: verify задан, но тип ответа {t['answer']['type']} не числовой")
                elif t["answer"]["type"] == "decimal":
                    tol = Fraction(str(t["answer"].get("tol", 0))) + Fraction(1, 10**9)
                    if abs(got - want) > tol:
                        errs.append(f"{tid}: verify={float(got)}, answer={float(want)}")
                elif got != want:
                    errs.append(f"{tid}: verify={got}, answer={want}")
            except Exception as e:  # noqa: BLE001
                errs.append(f"{tid}: verify не вычислился ({e})")
        tags = [m.get("tag") for m in t.get("mistakes", [])]
        for step in t.get("we_do", []):
            if "answer" not in step:
                errs.append(f"{tid}: у шага we_do нет answer")
        for lang, texts in langs.items():
            tx = texts.get(t["id"])
            if not tx:
                errs.append(f"{tid}: нет текста в tasks.{lang}.json")
                continue
            if not tx.get("q"):
                errs.append(f"{tid}/{lang}: пустое условие q")
            if len(tx.get("hints", [])) < 2:
                errs.append(f"{tid}/{lang}: подсказок меньше 2")
            if len(tx.get("solution", [])) < 1:
                errs.append(f"{tid}/{lang}: нет шагов решения")
            for tag in tags:
                if not tx.get("mistakes", {}).get(tag):
                    errs.append(f"{tid}/{lang}: нет текста для ошибки {tag!r}")
            if len(tx.get("we_do", [])) != len(t.get("we_do", [])):
                errs.append(f"{tid}/{lang}: число подсказок we_do не равно числу шагов")
    return len(tasks)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", type=Path, default=DEFAULT_ROOT)
    root = ap.parse_args().root
    errs, n_topics, n_tasks = [], 0, 0
    for f in sorted((root / "topics").glob("*/*/tasks.json")):
        n_topics += 1
        n_tasks += check_topic(f.parent, errs)
    for e in errs:
        print("FAIL", e)
    print(f"тем с задачами: {n_topics}, задач: {n_tasks}, ошибок: {len(errs)}")
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(main())
