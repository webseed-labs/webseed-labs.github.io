"""Handwritten Chinese for the lab films: each character's strokes, in writing order.

The strokes are Make Me a Hanzi's medians (graphics.txt, under the Arphic Public
License; see hanzi/ARPHICPL.TXT), as hanzi/make_medians.py extracts them into
hanzi/medians.json: one centre line per stroke, in stroke order,
in a 1024 box with y up, the top at 900 and the bottom at -124. They are drawn
with the same round pen as the Latin letters, in the same unit box (glyphs.py:
y=0 is cap height, y=1 the baseline), a character standing about 1.4 caps tall
and centred on the capitals, as Chinese sits beside Latin in a mixed line.

PUNCT draws the full-width punctuation the narration uses.
"""
import json
import math
import os
from functools import lru_cache
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = Path(os.environ.get("WB_HANZI", HERE / "hanzi" / "medians.json"))

EM = 1.40           # cap heights per em: the ink stands a little taller than the capitals
TOP = 0.5 - 0.498 * EM  # the em box's top, in caps: the ink (centred at 0.498 of the box) centres on the capitals
ADVANCE = 0.95 * EM     # handwriting packs characters closer than type


@lru_cache(maxsize=1)
def _medians():
    return json.loads(DATA.read_text(encoding="utf-8"))


def is_han(ch):
    return "㐀" <= ch <= "鿿" or "豈" <= ch <= "﫿"


def _chaikin(pts, cut=0.2):
    """One corner-cutting pass that keeps both ends: a stroke's turns stay crisp but not angular."""
    if len(pts) < 3:
        return pts
    out = [pts[0]]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        out.append((x0 + (x1 - x0) * cut, y0 + (y1 - y0) * cut))
        out.append((x0 + (x1 - x0) * (1 - cut), y0 + (y1 - y0) * (1 - cut)))
    out[1] = pts[0]
    out[-1] = pts[-1]
    return out[1:]


def _arc(cx, cy, rx, ry, a0, a1, n=10):
    return [(cx + math.cos(math.radians(a0 + (a1 - a0) * i / n)) * rx,
             cy + math.sin(math.radians(a0 + (a1 - a0) * i / n)) * ry) for i in range(n + 1)]


# Full-width punctuation, in the unit box. Chinese marks sit low and left in their cell.
PUNCT = {
    "，": ([[(0.20, 0.88), (0.25, 0.92), (0.26, 1.00), (0.21, 1.10), (0.13, 1.18)]], 0.62),
    "、": ([[(0.14, 0.84), (0.22, 0.92), (0.30, 1.04)]], 0.62),
    "。": ([_arc(0.24, 0.98, 0.12, 0.12, 200, 560, 16)], 0.62),
    "：": ([_arc(0.26, 0.38, 0.045, 0.045, 0, 360, 6), _arc(0.26, 0.90, 0.045, 0.045, 0, 360, 6)], 0.66),
    "；": ([_arc(0.26, 0.38, 0.045, 0.045, 0, 360, 6), [(0.28, 0.88), (0.29, 0.98), (0.21, 1.14)]], 0.66),
    "？": ([[(0.20, 0.22), (0.30, 0.06), (0.48, 0.0), (0.64, 0.06), (0.70, 0.20), (0.64, 0.36), (0.48, 0.48), (0.44, 0.66)],
           _arc(0.44, 0.94, 0.04, 0.04, 0, 360, 6)], 0.98),
    "！": ([[(0.34, 0.0), (0.33, 0.68)], _arc(0.33, 0.94, 0.04, 0.04, 0, 360, 6)], 0.70),
    "（": ([_arc(0.60, 0.50, 0.26, 0.64, 235, 125, 12)], 0.72),
    "）": ([_arc(0.12, 0.50, 0.26, 0.64, -55, 55, 12)], 0.72),
    "《": ([[(0.46, 0.20), (0.14, 0.52), (0.46, 0.84)], [(0.70, 0.20), (0.38, 0.52), (0.70, 0.84)]], 0.84),
    "》": ([[(0.14, 0.20), (0.46, 0.52), (0.14, 0.84)], [(0.38, 0.20), (0.70, 0.52), (0.38, 0.84)]], 0.84),
    "·": ([_arc(0.18, 0.50, 0.04, 0.04, 0, 360, 6)], 0.36),
}


@lru_cache(maxsize=4096)
def glyph(ch):
    """(strokes, advance) in the unit box, or None if there is no handwriting for ch."""
    if ch in PUNCT:
        return PUNCT[ch]
    if not is_han(ch):
        return None
    med = _medians().get(ch)
    if not med:
        return None
    strokes = []
    for s in med:
        pts = [(0.025 + x / 1024 * EM, TOP + (900 - y) / 1024 * EM) for x, y in s]
        strokes.append(_chaikin(pts))
    return strokes, ADVANCE


def has(ch):
    return glyph(ch) is not None
