#!/bin/bash
# Passes when ~/lab holds a picture encrypted with ECB and another one encrypted
# with a chaining mode such as CBC. The check does not know the key. It uses what
# each mode leaves behind: ECB turns equal plaintext blocks into equal ciphertext
# blocks, so a picture keeps its repeated 16-byte blocks; CBC and the other
# chaining modes leave almost none.
#
# Repeat ratio = the fraction of 16-byte blocks after the 54-byte header that
# equal an earlier block, at the best of the 16 possible block alignments (the
# student may encrypt the whole file, or only the body).
# Measured on pic_original.bmp (aes-128, whole file or body only, same ratio):
#   original 0.9965 (not encrypted), ecb 0.9963, cbc 0.0000, ctr 0.0000.
# T_ECB is about half the ECB value; T_CHAIN is 1%.
exec python3 - <<'PY'
import os, sys

ORIG = "/opt/seed/lab/files/pic_original.bmp"
LAB = "/home/seed/lab"
T_ECB, T_CHAIN = 0.5, 0.01
HDR, B = 54, 16

orig = open(ORIG, "rb").read()
obody = orig[HDR:]

def chunks(data, a):
    return [data[i:i + B] for i in range(a, len(data) - B + 1, B)]

def repeat_ratio(body):
    best = 0.0
    for a in range(B):
        c = chunks(body, a)
        if c:
            best = max(best, 1 - len(set(c)) / len(c))
    return best

def candidate(path):
    if os.path.islink(path) or not os.path.isfile(path) or os.path.basename(path) == "pic_original.bmp":
        return None
    if os.path.getsize(path) not in range(len(orig), len(orig) + B + 1):
        return None
    data = open(path, "rb").read()
    if data[:HDR] != orig[:HDR]:
        return None
    body = data[HDR:]
    same = sum(1 for x, y in zip(chunks(body, 0), chunks(obody, 0)) if x == y)
    n = len(chunks(obody, 0))
    if same >= 0.1 * n:
        return None
    return repeat_ratio(body)

ratios = []
for d, _, files in os.walk(LAB):
    for f in files:
        if f.lower().endswith(".bmp"):
            r = candidate(os.path.join(d, f))
            if r is not None:
                ratios.append(r)
ratios.sort()

ecb = [r for r in ratios if r >= T_ECB]
chain = [r for r in ratios if r <= T_CHAIN]
if ecb and chain:
    print("Found a picture with ECB's repeated blocks and one without.")
    sys.exit(0)
if not ecb and not chain:
    print("Found no encrypted picture yet. Encrypt pic_original.bmp with ECB and with CBC,")
    print("then put the original 54-byte header in front of each result.")
elif not ecb:
    print("No picture with ECB's repeated blocks.")
else:
    print("No picture from a chaining mode such as CBC.")
sys.exit(1)
PY
