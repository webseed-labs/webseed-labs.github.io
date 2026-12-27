"""Prints, as JSON, the messages that a lab's Python Checks can show: for each string of a script (adjacent literals
joined, as Python joins them) that reads as a sentence, [script, line, text], with every {placeholder} filled in with "7".
Usage: python3 -I check-messages.py LAB_DIR (test/locale.test.ts)."""
import ast
import json
import pathlib
import re
import sys

lab = pathlib.Path(sys.argv[1])
found = []


def text(node):
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        # A template for .format(), or plain text (a format spec cannot hold a brace here).
        return re.sub(r"\{[A-Za-z_][^{}\n]*\}", "7", node.value)
    if isinstance(node, ast.JoinedStr):
        return "".join(str(v.value) if isinstance(v, ast.Constant) else "7" for v in node.values)
    return None


def scan(name, source, first=0):
    tree = ast.parse(source)
    skip = set()
    for n in ast.walk(tree):
        if isinstance(n, (ast.Module, ast.FunctionDef, ast.ClassDef)) and n.body and isinstance(n.body[0], ast.Expr):
            skip.add(id(n.body[0].value))  # a docstring
        if isinstance(n, ast.JoinedStr):
            skip.update(id(v) for v in ast.walk(n) if v is not n)
    for n in ast.walk(tree):
        for line in (None if id(n) in skip else text(n) or "").split("\n") if id(n) not in skip else []:
            # A sentence: several words, and an end. SQL, JavaScript and the teachers' "Details:" are not for the student.
            if len(line) >= 30 and re.match(r"\s*[A-Z7]", line) and re.search(r"[A-Za-z][a-z']+ [a-z']+ [a-z']+", line) and re.search(r"[.:]\)?\s*$", line) and not re.search(r"\b(SELECT|INSERT|UPDATE|DELETE)\b|^Details: |[;{}]", line):
                found.append([name, n.lineno + first, line.strip()])


for path in sorted([*lab.glob("lib/**/*.py"), *lab.glob("checks/*.sh"), *lab.glob("lib/*.sh")]):
    source = path.read_text(encoding="utf-8")
    name = str(path.relative_to(lab))
    if path.suffix == ".py":
        scan(name, source)
    else:
        for m in re.finditer(r"<<-?\s*'?PY'?\n(.*?)\n\s*PY$", source, re.S | re.M):
            scan(name, m.group(1), source[: m.start(1)].count("\n"))
json.dump(found, sys.stdout)
