#!/bin/bash
# Passes when two different regular files under ~/lab (up to 3 folders deep) have
# the same MD5 hash. It tests the outcome only: how the files were made does not matter.
exec python3 - <<'PY'
import hashlib, os, sys

LAB = "/home/seed/lab"
MAX_DEPTH = 3
groups = {}  # md5 -> {sha256: path}
for d, dirs, files in os.walk(LAB):
    depth = os.path.relpath(d, LAB).count(os.sep) + (0 if d == LAB else 1)
    if depth >= MAX_DEPTH:
        dirs[:] = []
    for f in files:
        p = os.path.join(d, f)
        if os.path.islink(p) or not os.path.isfile(p):
            continue
        try:
            data = open(p, "rb").read()
        except OSError:
            continue
        groups.setdefault(hashlib.md5(data).hexdigest(), {}).setdefault(hashlib.sha256(data).hexdigest(), p)

for md5, by_content in groups.items():
    if len(by_content) >= 2:
        print("Found two different files with the same MD5 hash.")
        sys.exit(0)
print("No two different files in ~/lab have the same MD5 hash yet.")
sys.exit(1)
PY
