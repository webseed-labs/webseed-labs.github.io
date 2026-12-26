"""Handwritten on-board lettering for the lab videos.

The pen alphabet is the B9 skill's own (assets/b9/pen-alphabet.json, the
approved V29/V30 letter paths). EXTRA adds the symbols security labels need
and that alphabet lacks, drawn in the same unit box: x grows right, y=0 is cap
height and y=1 the baseline, descenders reach about 1.45.
Chinese characters and full-width punctuation come from hanzi.py, in the same box.
"""
import json
import math
import os
from pathlib import Path

import hanzi

SKILL = Path(os.environ.get("B9_SKILL", "~/.agents/skills/directing-stickman-videos")).expanduser()
ALPHA = {k: (v[0], v[1]) for k, v in json.loads((SKILL / "assets/b9/pen-alphabet.json").read_text()).items()}


def _arc(cx, cy, rx, ry, a0, a1, n=12):
    return [(cx + math.cos(math.radians(a0 + (a1 - a0) * i / n)) * rx,
             cy + math.sin(math.radians(a0 + (a1 - a0) * i / n)) * ry) for i in range(n + 1)]


EXTRA = {
    "(": ([_arc(0.46, 0.50, 0.26, 0.62, 235, 125, 12)], 0.42),
    ")": ([_arc(0.02, 0.50, 0.26, 0.62, -55, 55, 12)], 0.42),
    "[": ([[(0.32, -0.08), (0.12, -0.08), (0.12, 1.10), (0.32, 1.10)]], 0.42),
    "]": ([[(0.08, -0.08), (0.28, -0.08), (0.28, 1.10), (0.08, 1.10)]], 0.42),
    "{": ([[(0.36, -0.08)] + _arc(0.36, 0.14, 0.14, 0.22, 270, 180, 5) + [(0.22, 0.38), (0.08, 0.50), (0.22, 0.62)]
           + _arc(0.36, 0.86, 0.14, 0.22, 180, 90, 5) + [(0.36, 1.10)]], 0.46),
    "}": ([[(0.08, -0.08)] + _arc(0.08, 0.14, 0.14, 0.22, 270, 360, 5) + [(0.22, 0.38), (0.36, 0.50), (0.22, 0.62)]
           + _arc(0.08, 0.86, 0.14, 0.22, 0, 90, 5) + [(0.08, 1.10)]], 0.46),
    "=": ([[(0.08, 0.46), (0.56, 0.46)], [(0.08, 0.74), (0.56, 0.74)]], 0.66),
    "<": ([[(0.52, 0.30), (0.08, 0.60), (0.52, 0.90)]], 0.62),
    ">": ([[(0.10, 0.30), (0.54, 0.60), (0.10, 0.90)]], 0.62),
    "_": ([[(0.02, 1.08), (0.62, 1.08)]], 0.66),
    "|": ([[(0.16, -0.06), (0.16, 1.16)]], 0.32),
    "*": ([[(0.30, 0.12), (0.30, 0.58)], [(0.10, 0.22), (0.50, 0.48)], [(0.50, 0.22), (0.10, 0.48)]], 0.62),
    "#": ([[(0.26, 0.10), (0.18, 1.0)], [(0.52, 0.10), (0.44, 1.0)], [(0.06, 0.38), (0.62, 0.38)], [(0.04, 0.72), (0.60, 0.72)]], 0.70),
    "&": ([[(0.66, 1.0), (0.22, 0.42), (0.16, 0.26), (0.22, 0.08), (0.34, 0.03), (0.44, 0.10), (0.46, 0.24),
            (0.38, 0.38), (0.14, 0.62), (0.08, 0.80), (0.16, 0.96), (0.32, 1.0), (0.48, 0.92), (0.62, 0.66)]], 0.74),
    "@": ([_arc(0.46, 0.60, 0.17, 0.20, 0, 360, 14), [(0.63, 0.40), (0.63, 0.74)] + _arc(0.76, 0.74, 0.13, 0.12, 180, 90, 4)
           + _arc(0.46, 0.56, 0.42, 0.46, 20, -300, 22)], 0.94),
    "$": ([*ALPHA["S"][0], [(0.41, -0.12), (0.41, 1.12)]], ALPHA["S"][1]),
    ";": ([_arc(0.13, 0.38, 0.035, 0.035, 0, 360, 6), [(0.15, 0.92), (0.09, 1.14)]], 0.30),
    "~": ([[(0.06, 0.62)] + [(0.06 + 0.5 * i / 12, 0.60 - 0.09 * math.sin(i / 12 * 2 * math.pi)) for i in range(1, 13)]], 0.64),
    "^": ([[(0.08, 0.34), (0.30, 0.04), (0.52, 0.34)]], 0.60),
    "`": ([[(0.08, 0.04), (0.18, 0.20)]], 0.30),
    "\\": ([[(0.06, -0.04), (0.46, 1.10)]], 0.52),
}


def glyph(ch):
    if ch in ALPHA:
        return ALPHA[ch]
    if ch in EXTRA:
        return EXTRA[ch]
    g = hanzi.glyph(ch)
    if g:
        return g
    raise ValueError(f"no pen stroke for {ch!r}")


SUBST = str.maketrans("‘’“”–—…", "''\"\"--.")


def text_paths(text, x, y, size=26.0, align="left", jitter=1.0, chars=None):
    """Paths for `text` with its cap top at y. Returns (paths, width).
    `chars`, a list, receives the character each path belongs to.

    Small per-letter changes in stretch, slant and baseline give the line a
    handwritten rhythm, as the skill's caption painter does.
    """
    text = text.translate(SUBST)
    paths, cursor = [], 0.0
    for i, ch in enumerate(text):
        strokes, advance = glyph(ch)
        stretch = 1 + 0.022 * jitter * math.sin(i * 2.38 + 0.4)
        slant = 0.018 * jitter * math.sin(i * 1.9)
        shift = 0.012 * jitter * math.sin(i * 1.7)
        for s in strokes:
            if len(s) >= 2:
                paths.append([((px + slant * py) * size + cursor, (py * stretch + shift) * size) for px, py in s])
                if chars is not None:
                    chars.append(ch)
        cursor += (advance + 0.015) * size
    width = cursor - 0.015 * size
    dx = {"left": 0.0, "center": -width / 2, "right": -width}[align]
    return [[(x + dx + px, y + py) for px, py in p] for p in paths], width


def text_width(text, size=26.0):
    return sum(glyph(ch)[1] + 0.015 for ch in text.translate(SUBST)) * size - 0.015 * size


def covered(text):
    return [ch for ch in set(text.translate(SUBST)) if ch not in ALPHA and ch not in EXTRA and not hanzi.has(ch)]


def caption_glyphs(text):
    """The handwriting draw_b9_caption lacks for text: Chinese characters and punctuation."""
    return {ch: hanzi.glyph(ch) for ch in set(text) if ch not in ALPHA and hanzi.has(ch)}
