"""Hand-drawn shapes for the whiteboard films, on the 1280x720 board.

Every function draws a new object from parameters (curve algorithms, not
stored pictures), returning a Shape: ordered pen paths plus named anchor
points. Each path is one growing stroke on the single pen, in drawing order.

Placement conventions:
  people and devices: (x, y) is the centre of the ground line they stand on;
  flat things (documents, packets, locks, windows...): (x, y) is the centre;
  grids (stack, table): (x, y) is the top-left corner.
"""
import math
import random

INK = (22, 22, 22)
RED = (184, 41, 36)
GRAY = (128, 130, 136)
SOFT = (150, 152, 158)


def _rng(*args):
    return random.Random(hash(tuple(round(a, 1) if isinstance(a, float) else a for a in args)) & 0xFFFFFFFF)


def P(pts, role="object", color=INK):
    return {"pts": [(float(x), float(y)) for x, y in pts], "role": role, "color": color}


class Shape:
    def __init__(self, paths, anchors=None):
        self.paths = [p for p in paths if len(p["pts"]) >= 2]
        xs = [x for p in self.paths for x, _ in p["pts"]]
        ys = [y for p in self.paths for _, y in p["pts"]]
        self.box = (min(xs), min(ys), max(xs), max(ys)) if xs else (0, 0, 0, 0)
        self.anchors = dict(anchors or {})

    def __add__(self, other):
        s = Shape(self.paths + other.paths, {**other.anchors, **self.anchors})
        return s

    def __getitem__(self, name):
        if name in self.anchors:
            return self.anchors[name]
        x0, y0, x1, y1 = self.box
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        return {"left": (x0, cy), "right": (x1, cy), "top": (cx, y0), "bottom": (cx, y1), "center": (cx, cy),
                "tl": (x0, y0), "tr": (x1, y0), "bl": (x0, y1), "br": (x1, y1)}[name]

    @property
    def w(self):
        return self.box[2] - self.box[0]

    @property
    def h(self):
        return self.box[3] - self.box[1]

    def recolor(self, color):
        for p in self.paths:
            p["color"] = color
        return self


# ---------------------------------------------------------------- curves

def arc(cx, cy, rx, ry, a0, a1, n=None):
    n = n or max(6, int(abs(a1 - a0) / 9))
    return [(cx + math.cos(math.radians(a0 + (a1 - a0) * i / n)) * rx,
             cy + math.sin(math.radians(a0 + (a1 - a0) * i / n)) * ry) for i in range(n + 1)]


def bezier(p0, c, p1, n=18):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0],
             (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1]) for t in (i / n for i in range(n + 1))]


def smooth(points, n=8):
    """A Catmull-Rom curve through the points."""
    pts = [points[0]] + list(points) + [points[-1]]
    out = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t
                                    + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t ** 3) for j in (0, 1)))
    out.append(points[-1])
    return out


def rect_path(x0, y0, x1, y1, r=6, seed=0, overshoot=7):
    rng = _rng(x0, y0, x1, y1, seed)
    j = lambda a=1.3: rng.uniform(-a, a)
    r = min(r, (x1 - x0) / 3, (y1 - y0) / 3)
    pts = [(x0 + r + 2, y0 + j())]
    pts += [(x1 - r, y0 + j())] + arc(x1 - r, y0 + r, r, r, -90, 0, 4)[1:]
    pts += [(x1 + j(), y1 - r)] + arc(x1 - r, y1 - r, r, r, 0, 90, 4)[1:]
    pts += [(x0 + r, y1 + j())] + arc(x0 + r, y1 - r, r, r, 90, 180, 4)[1:]
    pts += [(x0 + j(), y0 + r)] + arc(x0 + r, y0 + r, r, r, 180, 270, 4)[1:]
    pts += [(x0 + r + 2 + overshoot, y0 + j(0.8) - 0.6)]
    return pts


def circle_path(cx, cy, rx, ry=None, start=-100, sweep=372, seed=0):
    ry = rx if ry is None else ry
    rng = _rng(cx, cy, rx, seed)
    k = rng.uniform(0.02, 0.05)
    n = max(14, int(sweep / 8))
    return [(cx + math.cos(math.radians(start + sweep * i / n)) * rx * (1 + k * math.sin(i * 0.5 + seed)),
             cy + math.sin(math.radians(start + sweep * i / n)) * ry * (1 - k * math.cos(i * 0.4 + seed))) for i in range(n + 1)]


# ---------------------------------------------------------------- generic marks

def box(x, y, w, h, role="object", color=INK, r=6, seed=0):
    """A box with its top-left corner at (x, y)."""
    return Shape([P(rect_path(x, y, x + w, y + h, r, seed), role, color)])


def cbox(x, y, w, h, **kw):
    """A box centred on (x, y)."""
    return box(x - w / 2, y - h / 2, w, h, **kw)


def line(p0, p1, role="detail", color=INK):
    return Shape([P([p0, p1], role, color)])


def curve(points, role="detail", color=INK):
    return Shape([P(smooth(points), role, color)])


def circle(cx, cy, rx, ry=None, role="detail", color=RED, seed=0):
    """A loose hand-drawn loop, as when circling something to point at it."""
    return Shape([P(circle_path(cx, cy, rx, ry, seed=seed), role, color)])


def ring(cx, cy, r, role="object", color=INK, seed=0):
    return Shape([P(circle_path(cx, cy, r, r, start=-90, sweep=362, seed=seed), role, color)])


def dot(cx, cy, r=3.2, color=INK):
    return Shape([P(circle_path(cx, cy, r, r, start=0, sweep=360), "fine", color)])


def underline(x0, x1, y, color=RED, role="detail"):
    rng = _rng(x0, x1, y)
    return Shape([P(smooth([(x0, y + rng.uniform(-1, 1)), ((x0 + x1) / 2, y + 2.5), (x1, y - 1.5)]), role, color)])


def arrow(p0, p1, bend=0.0, head=15, role="detail", color=INK, both=False):
    """An arrow from p0 to p1; bend > 0 curves it to the left of its direction."""
    (x0, y0), (x1, y1) = p0, p1
    d = math.hypot(x1 - x0, y1 - y0) or 1
    nx, ny = -(y1 - y0) / d, (x1 - x0) / d
    c = ((x0 + x1) / 2 + nx * bend * d, (y0 + y1) / 2 + ny * bend * d)
    shaft = bezier(p0, c, p1)

    def tip(end, before):
        ang = math.atan2(end[1] - before[1], end[0] - before[0])
        a, b = ang + math.radians(152), ang - math.radians(152)
        return P([(end[0] + head * math.cos(a), end[1] + head * math.sin(a)), end,
                  (end[0] + head * math.cos(b), end[1] + head * math.sin(b))], role, color)

    paths = [P(shaft, role, color), tip(shaft[-1], shaft[-4])]
    if both:
        paths.append(tip(shaft[0], shaft[3]))
    return Shape(paths, {"start": p0, "end": p1, "mid": shaft[len(shaft) // 2]})


def check(x, y, s=34, color=(40, 120, 50)):
    return Shape([P([(x - 0.45 * s, y), (x - 0.12 * s, y + 0.35 * s), (x + 0.5 * s, y - 0.45 * s)], "object", color)])


def cross(x, y, s=34, color=RED):
    return Shape([P([(x - s / 2, y - s / 2), (x + s / 2, y + s / 2)], "object", color),
                  P([(x + s / 2, y - s / 2), (x - s / 2, y + s / 2)], "object", color)])


def strike(shape, color=RED, pad=8):
    """A red cross over a shape: this is wrong, or forbidden."""
    x0, y0, x1, y1 = shape.box
    return Shape([P([(x0 - pad, y0 - pad), (x1 + pad, y1 + pad)], "object", color),
                  P([(x1 + pad, y0 - pad), (x0 - pad, y1 + pad)], "object", color)])


def brace(x0, x1, y, depth=14, color=INK, down=True):
    """A horizontal curly brace; down=True points its middle downwards."""
    s = 1 if down else -1
    m = (x0 + x1) / 2
    return Shape([P(smooth([(x0, y), (x0 + 6, y + s * depth * 0.55), (m - 8, y + s * depth * 0.5), (m, y + s * depth),
                            (m + 8, y + s * depth * 0.5), (x1 - 6, y + s * depth * 0.55), (x1, y)], 5), "detail", color)],
                 {"tip": (m, y + s * depth)})


def vbrace(x, y0, y1, depth=14, color=INK, right=True):
    s = 1 if right else -1
    m = (y0 + y1) / 2
    return Shape([P(smooth([(x, y0), (x + s * depth * 0.55, y0 + 6), (x + s * depth * 0.5, m - 8), (x + s * depth, m),
                            (x + s * depth * 0.5, m + 8), (x + s * depth * 0.55, y1 - 6), (x, y1)], 5), "detail", color)],
                 {"tip": (x + s * depth, m)})


def wave(x0, x1, y, amp=10, periods=3, color=INK, role="detail"):
    n = int(periods * 16)
    return Shape([P([(x0 + (x1 - x0) * i / n, y - amp * math.sin(2 * math.pi * periods * i / n)) for i in range(n + 1)], role, color)])


def zigzag(x0, x1, y, amp=8, teeth=6, color=INK, role="detail"):
    pts = [(x0 + (x1 - x0) * i / (2 * teeth), y + (amp if i % 2 else -amp)) for i in range(2 * teeth + 1)]
    return Shape([P(pts, role, color)])


# ---------------------------------------------------------------- people

POSES = {  # (elbow, hand) per arm, in units of height, from the shoulder
    "stand": (((-0.10, 0.13), (-0.12, 0.27)), ((0.10, 0.13), (0.12, 0.27))),
    "point_r": (((-0.10, 0.13), (-0.12, 0.27)), ((0.17, 0.02), (0.34, -0.03))),
    "point_l": (((-0.17, 0.02), (-0.34, -0.03)), ((0.10, 0.13), (0.12, 0.27))),
    "wave": (((-0.10, 0.13), (-0.12, 0.27)), ((0.14, -0.05), (0.17, -0.21))),
    "arms_up": (((-0.12, -0.07), (-0.16, -0.23)), ((0.12, -0.07), (0.16, -0.23))),
    "shrug": (((-0.14, 0.08), (-0.21, -0.03)), ((0.14, 0.08), (0.21, -0.03))),
    "think": (((-0.10, 0.13), (-0.12, 0.27)), ((0.13, 0.12), (0.04, -0.03))),
    "hold_r": (((-0.10, 0.13), (-0.12, 0.27)), ((0.11, 0.13), (0.24, 0.08))),
    "hold_l": (((-0.11, 0.13), (-0.24, 0.08)), ((0.10, 0.13), (0.12, 0.27))),
    "type_r": (((0.05, 0.15), (0.20, 0.13)), ((0.13, 0.13), (0.27, 0.11))),
    "type_l": (((-0.13, 0.13), (-0.27, 0.11)), ((-0.05, 0.15), (-0.20, 0.13))),
    "hands_hips": (((-0.13, 0.08), (-0.06, 0.20)), ((0.13, 0.08), (0.06, 0.20))),
}


def person(x, y, h=230, pose="stand", face="happy", facing=0, hat=None, color=INK, seed=0):
    """A round-headed stick figure standing on (x, y).

    pose: stand, point_r, point_l, wave, arms_up, shrug, think, hold_r, hold_l,
          type_r, type_l, hands_hips
    face: happy, dots, neutral, worried, sly, surprised, sad
    hat: None or "beanie" (the attacker's woolly hat)
    """
    rng = _rng(x, y, h, seed)
    r = 0.115 * h
    hx, hy = x, y - h + r
    paths = [P(circle_path(hx, hy, r, r * 1.02, start=-95, sweep=366, seed=seed), "contour", color)]
    fx = facing * 0.22 * r
    ex, ey = 0.36 * r, -0.06 * r
    eyes = []
    if face in ("happy",):
        for s in (-1, 1):
            eyes.append(P(arc(hx + fx + s * ex, hy + ey + 0.06 * r, 0.12 * r, 0.10 * r, 200, 340, 6), "fine", color))
    elif face == "sly":
        for s in (-1, 1):
            eyes.append(P([(hx + fx + s * ex - 0.12 * r, hy + ey), (hx + fx + s * ex + 0.12 * r, hy + ey + 0.02 * r)], "fine", color))
            eyes.append(P([(hx + fx + s * (ex + 0.16 * r), hy + ey - 0.26 * r), (hx + fx + s * (ex - 0.14 * r), hy + ey - 0.14 * r)], "fine", color))
    else:
        for s in (-1, 1):
            eyes.append(P(circle_path(hx + fx + s * ex, hy + ey, 0.055 * r, 0.075 * r, start=0, sweep=360, seed=s), "fine", color))
        if face == "worried":
            for s in (-1, 1):
                eyes.append(P([(hx + fx + s * (ex + 0.15 * r), hy + ey - 0.20 * r), (hx + fx + s * (ex - 0.12 * r), hy + ey - 0.30 * r)], "fine", color))
    mx, my = hx + fx, hy + 0.36 * r
    mouth = {
        "happy": arc(mx, my - 0.08 * r, 0.30 * r, 0.16 * r, 20, 160, 8),
        "dots": arc(mx, my - 0.08 * r, 0.26 * r, 0.12 * r, 25, 155, 8),
        "neutral": [(mx - 0.2 * r, my), (mx + 0.2 * r, my + 0.01 * r)],
        "worried": smooth([(mx - 0.24 * r, my + 0.05 * r), (mx - 0.08 * r, my - 0.05 * r), (mx + 0.08 * r, my + 0.05 * r), (mx + 0.24 * r, my - 0.04 * r)], 4),
        "sly": smooth([(mx - 0.26 * r, my - 0.02 * r), (mx, my + 0.06 * r), (mx + 0.28 * r, my - 0.14 * r)], 5),
        "surprised": circle_path(mx, my + 0.02 * r, 0.10 * r, 0.13 * r, start=0, sweep=360),
        "sad": arc(mx, my + 0.12 * r, 0.26 * r, 0.14 * r, 200, 340, 8),
    }[face]
    feat = eyes + [P(mouth, "fine", color)]
    if hat == "beanie":
        feat.append(P(arc(hx, hy - 0.05 * r, r * 1.04, r * 1.06, 192, 348, 12), "detail", color))
        feat.append(P([(hx - r * 1.04, hy - 0.22 * r), (hx + r * 1.04, hy - 0.22 * r)], "detail", color))
        feat.append(P(circle_path(hx, hy - r * 1.14, 0.16 * r, 0.14 * r, start=0, sweep=360), "fine", color))
    neck_y = hy + r
    sx, sy = x, neck_y + 0.06 * h
    hip = (x + rng.uniform(-1, 1), y - 0.40 * h)
    body = P(smooth([(x, neck_y), (x + rng.uniform(-1.5, 1.5), (neck_y + hip[1]) / 2), hip], 6), "contour", color)
    arms = []
    for (ex_, ey_), (hx_, hy_) in POSES[pose]:
        arms.append(P(smooth([(sx, sy), (sx + ex_ * h, sy + ey_ * h), (sx + hx_ * h, sy + hy_ * h)], 6), "contour", color))
    legs = [P(smooth([hip, (x - 0.065 * h, y - 0.20 * h), (x - 0.14 * h, y)], 6) + [(x - 0.20 * h, y + 0.4)], "contour", color),
            P(smooth([hip, (x + 0.065 * h, y - 0.20 * h), (x + 0.14 * h, y)], 6) + [(x + 0.20 * h, y + 0.4)], "contour", color)]
    hands = {"l": (sx + POSES[pose][0][1][0] * h, sy + POSES[pose][0][1][1] * h),
             "r": (sx + POSES[pose][1][1][0] * h, sy + POSES[pose][1][1][1] * h)}
    return Shape([paths[0]] + feat + [body] + arms + legs,
                 {"head": (hx, hy - r), "face": (hx, hy), "hand_l": hands["l"], "hand_r": hands["r"],
                  "feet": (x, y), "chest": (x, sy + 0.05 * h), "above": (hx, hy - r - 18)})


# ---------------------------------------------------------------- devices

def laptop(x, y, w=150, lines=0, seed=0):
    sw, sh = 0.78 * w, 0.52 * w
    top = y - 0.07 * w - sh
    p = [P(rect_path(x - sw / 2, top, x + sw / 2, y - 0.07 * w, 5, seed), "object"),
         P([(x - sw / 2 - 0.02 * w, y - 0.07 * w), (x - 0.5 * w, y), (x + 0.5 * w, y), (x + sw / 2 + 0.02 * w, y - 0.07 * w)], "object"),
         P(rect_path(x - sw / 2 + 0.05 * w, top + 0.05 * w, x + sw / 2 - 0.05 * w, y - 0.12 * w, 3, seed + 1, 3), "detail")]
    for i in range(lines):
        ly = top + 0.12 * w + i * 0.09 * w
        p.append(P([(x - sw / 2 + 0.1 * w, ly), (x - sw / 2 + 0.1 * w + (0.45 - 0.12 * (i % 2)) * w, ly)], "fine"))
    return Shape(p, {"screen": (x, top + sh / 2), "top": (x, top), "base": (x, y)})


def monitor(x, y, w=150, seed=0):
    sh = 0.62 * w
    top = y - 0.25 * w - sh
    return Shape([P(rect_path(x - w / 2, top, x + w / 2, top + sh, 6, seed), "object"),
                  P([(x - 0.06 * w, top + sh), (x - 0.08 * w, y - 0.02 * w)], "object"),
                  P([(x + 0.06 * w, top + sh), (x + 0.08 * w, y - 0.02 * w)], "object"),
                  P([(x - 0.24 * w, y), (x + 0.24 * w, y)], "object")],
                 {"screen": (x, top + sh / 2), "top": (x, top)})


def server(x, y, w=110, h=170, seed=0):
    p = [P(rect_path(x - w / 2, y - h, x + w / 2, y, 6, seed), "object")]
    for i in range(3):
        sy = y - h + (i + 0.62) * h / 3.4
        p.append(P([(x - 0.34 * w, sy), (x + 0.12 * w, sy)], "detail"))
        p.append(P(circle_path(x + 0.30 * w, sy, 4.2, 4.2, start=0, sweep=360), "fine"))
    return Shape(p, {"top": (x, y - h)})


def router(x, y, w=130, seed=0):
    h = 0.34 * w
    p = [P(rect_path(x - w / 2, y - h, x + w / 2, y, 8, seed), "object"),
         P([(x - 0.30 * w, y - h), (x - 0.38 * w, y - h - 0.40 * w)], "detail"),
         P([(x + 0.30 * w, y - h), (x + 0.38 * w, y - h - 0.40 * w)], "detail")]
    for i in range(4):
        p.append(P(circle_path(x - 0.27 * w + i * 0.13 * w, y - h / 2, 3.6, 3.6, start=0, sweep=360), "fine"))
    return Shape(p, {"top": (x, y - h)})


def switch(x, y, w=200, seed=0):
    h = 0.22 * w
    p = [P(rect_path(x - w / 2, y - h, x + w / 2, y, 6, seed), "object")]
    for i in range(5):
        px = x - 0.36 * w + i * 0.18 * w
        p.append(P(rect_path(px - 0.045 * w, y - h * 0.68, px + 0.045 * w, y - h * 0.30, 1, seed + i, 2), "fine"))
    return Shape(p, {"top": (x, y - h), "ports": [(x - 0.36 * w + i * 0.18 * w, y - h * 0.5) for i in range(5)]})


def phone(x, y, h=120, seed=0):
    w = 0.52 * h
    return Shape([P(rect_path(x - w / 2, y - h, x + w / 2, y, 9, seed), "object"),
                  P(rect_path(x - w / 2 + 6, y - h + 14, x + w / 2 - 6, y - 20, 2, seed + 1, 3), "detail"),
                  P(circle_path(x, y - 10, 3.5, 3.5, start=0, sweep=360), "fine")],
                 {"screen": (x, y - h / 2 - 3), "top": (x, y - h)})


def cloud(x, y, w=200, seed=0):
    h = 0.5 * w
    rng = _rng(x, y, w, seed)
    pts = [(x - 0.42 * w, y + 0.18 * h)]
    pts += arc(x - 0.30 * w, y + 0.02 * h, 0.16 * w, 0.20 * h, 150, 270, 8)[1:]
    pts += arc(x - 0.06 * w, y - 0.18 * h, 0.20 * w, 0.30 * h, 200, 330, 9)[1:]
    pts += arc(x + 0.22 * w, y - 0.02 * h, 0.17 * w, 0.24 * h, 240, 360, 8)[1:]
    pts += arc(x + 0.34 * w, y + 0.12 * h, 0.10 * w, 0.14 * h, 270, 450, 8)[1:]
    pts += [(x - 0.42 * w + rng.uniform(-2, 2), y + 0.26 * h), (x - 0.43 * w, y + 0.17 * h)]
    return Shape([P(smooth(pts, 3), "object")])


# ---------------------------------------------------------------- things

def document(x, y, w=90, h=115, lines=4, seed=0, color=INK):
    x0, y0, x1, y1 = x - w / 2, y - h / 2, x + w / 2, y + h / 2
    f = 0.24 * w
    p = [P([(x1 - f, y0), (x0 + 3, y0), (x0, y0 + 4), (x0, y1 - 3), (x0 + 3, y1), (x1 - 3, y1), (x1, y1 - 3), (x1, y0 + f), (x1 - f, y0), (x1 - f, y0 + f), (x1, y0 + f)], "object", color)]
    for i in range(lines):
        ly = y0 + 0.36 * h + i * 0.15 * h
        p.append(P([(x0 + 0.16 * w, ly), (x1 - (0.18 + 0.12 * (i % 2)) * w, ly)], "fine", color))
    return Shape(p)


def certificate(x, y, w=130, h=100, seed=0):
    d = cbox(x, y, w, h, seed=seed)
    p = list(d.paths)
    for i in range(3):
        ly = y - h / 2 + 0.24 * h + i * 0.16 * h
        p.append(P([(x - w / 2 + 0.12 * w, ly), (x + (0.18 if i else 0.30) * w, ly)], "fine"))
    sx, sy = x + 0.30 * w, y + 0.22 * h
    p.append(P(circle_path(sx, sy, 0.11 * w, 0.11 * w, start=-90, sweep=362), "detail", RED))
    p.append(P([(sx - 0.05 * w, sy + 0.10 * w), (sx - 0.09 * w, sy + 0.24 * w)], "detail", RED))
    p.append(P([(sx + 0.05 * w, sy + 0.10 * w), (sx + 0.09 * w, sy + 0.24 * w)], "detail", RED))
    return Shape(p, {"seal": (sx, sy)})


def envelope(x, y, w=110, h=70, seed=0, color=INK):
    x0, y0, x1, y1 = x - w / 2, y - h / 2, x + w / 2, y + h / 2
    return Shape([P(rect_path(x0, y0, x1, y1, 4, seed), "object", color),
                  P([(x0 + 3, y0 + 4), (x, y0 + 0.58 * h), (x1 - 3, y0 + 4)], "detail", color)])


def packet(x, y, w=200, h=60, fields=2, header=None, seed=0, color=INK):
    """A packet or message: a box split into fields (header first). Returns field centres as anchors f0, f1..."""
    x0 = x - w / 2
    header = header or [1 / fields] * fields
    p = [P(rect_path(x0, y - h / 2, x0 + w, y + h / 2, 5, seed), "object", color)]
    cx, anchors = x0, {}
    for i, frac in enumerate(header):
        nx = cx + frac * w
        anchors[f"f{i}"] = ((cx + nx) / 2, y)
        if i < len(header) - 1:
            p.append(P([(nx, y - h / 2 + 2), (nx + 0.6, y + h / 2 - 2)], "detail", color))
        cx = nx
    return Shape(p, anchors)


def lock(x, y, s=60, open=False, color=INK, seed=0):
    bw, bh = s, 0.78 * s
    p = [P(rect_path(x - bw / 2, y - bh / 2 + 0.12 * s, x + bw / 2, y + bh / 2 + 0.12 * s, 6, seed), "object", color)]
    sx = x + (0.30 * s if open else 0)
    lift = 0.22 * s if open else 0
    p.append(P([(sx - 0.30 * s, y - bh / 2 + 0.12 * s - (0 if not open else 0.0))] + arc(sx, y - bh / 2 - 0.08 * s - lift, 0.30 * s, 0.36 * s, 180, 360, 10)
               + [(sx + 0.30 * s, y - bh / 2 + 0.12 * s - lift * (1 if open else 0))], "object", color))
    p.append(P(circle_path(x, y + 0.06 * s, 0.08 * s, 0.08 * s, start=0, sweep=360), "fine", color))
    p.append(P([(x, y + 0.12 * s), (x, y + 0.26 * s)], "fine", color))
    return Shape(p)


def key(x, y, s=80, color=INK, seed=0):
    """A key lying horizontally, its bow at the left, centred on (x, y)."""
    r = 0.20 * s
    bx = x - 0.5 * s + r
    return Shape([P(circle_path(bx, y, r, r, start=0, sweep=362, seed=seed), "object", color),
                  P([(bx + r, y), (x + 0.5 * s, y)], "object", color),
                  P([(x + 0.36 * s, y), (x + 0.36 * s, y + 0.16 * s)], "detail", color),
                  P([(x + 0.22 * s, y), (x + 0.22 * s, y + 0.12 * s)], "detail", color)],
                 {"bow": (bx, y), "tip": (x + 0.5 * s, y)})


def shield(x, y, s=80, color=INK, mark=True, seed=0):
    w, h = s, 1.15 * s
    t = y - h / 2
    pts = smooth([(x, t + 0.06 * h), (x + 0.25 * w, t), (x + 0.5 * w, t + 0.08 * h), (x + 0.46 * w, t + 0.52 * h),
                  (x + 0.22 * w, t + 0.84 * h), (x, t + h), (x - 0.22 * w, t + 0.84 * h), (x - 0.46 * w, t + 0.52 * h),
                  (x - 0.5 * w, t + 0.08 * h), (x - 0.25 * w, t), (x + 0.02, t + 0.06 * h)], 5)
    p = [P(pts, "object", color)]
    if mark:
        p.append(P([(x - 0.2 * s, y), (x - 0.04 * s, y + 0.17 * s), (x + 0.24 * s, y - 0.17 * s)], "detail", color))
    return Shape(p)


def bug(x, y, s=60, color=INK, seed=0):
    p = [P(circle_path(x, y + 0.06 * s, 0.26 * s, 0.34 * s, start=-90, sweep=362, seed=seed), "object", color),
         P(circle_path(x, y - 0.36 * s, 0.14 * s, 0.12 * s, start=0, sweep=360), "object", color),
         P([(x, y - 0.24 * s), (x, y + 0.38 * s)], "fine", color)]
    for k in (-1, 1):
        for dy in (-0.08, 0.08, 0.24):
            p.append(P([(x + k * 0.24 * s, y + dy * s), (x + k * 0.44 * s, y + (dy - 0.06) * s)], "fine", color))
        p.append(P([(x + k * 0.06 * s, y - 0.46 * s), (x + k * 0.18 * s, y - 0.62 * s)], "fine", color))
    return Shape(p)


def warning(x, y, s=70, color=RED):
    h = 0.88 * s
    return Shape([P([(x, y - h / 2), (x + s / 2, y + h / 2), (x - s / 2, y + h / 2), (x - 0.02 * s, y - h / 2 + 2)], "object", color),
                  P([(x, y - 0.14 * s), (x, y + 0.16 * s)], "detail", color),
                  P(circle_path(x, y + 0.30 * s, 0.03 * s, 0.03 * s, start=0, sweep=360), "detail", color)])


def magnifier(x, y, s=70, color=INK):
    r = 0.32 * s
    return Shape([P(circle_path(x - 0.1 * s, y - 0.1 * s, r, r, start=-60, sweep=364), "object", color),
                  P([(x - 0.1 * s + r * 0.72, y - 0.1 * s + r * 0.72), (x + 0.45 * s, y + 0.45 * s)], "contour", color)])


def eye(x, y, s=80, color=INK):
    return Shape([P(smooth([(x - s / 2, y), (x - s / 4, y - 0.26 * s), (x + s / 4, y - 0.26 * s), (x + s / 2, y)], 5), "object", color),
                  P(smooth([(x - s / 2, y), (x - s / 4, y + 0.24 * s), (x + s / 4, y + 0.24 * s), (x + s / 2, y)], 5), "object", color),
                  P(circle_path(x, y, 0.14 * s, 0.14 * s, start=0, sweep=362), "detail", color)])


def clock(x, y, r=40, color=INK, hour=2):
    p = [P(circle_path(x, y, r, r, start=-90, sweep=364), "object", color)]
    for a in range(0, 360, 90):
        c, s_ = math.cos(math.radians(a)), math.sin(math.radians(a))
        p.append(P([(x + c * r * 0.78, y + s_ * r * 0.78), (x + c * r * 0.9, y + s_ * r * 0.9)], "fine", color))
    ha = math.radians(-90 + 30 * hour)
    p.append(P([(x, y), (x + math.cos(ha) * r * 0.45, y + math.sin(ha) * r * 0.45)], "detail", color))
    p.append(P([(x, y), (x, y - r * 0.68)], "detail", color))
    return Shape(p)


def dice(x, y, s=60, n=5, color=INK, seed=0):
    p = [P(rect_path(x - s / 2, y - s / 2, x + s / 2, y + s / 2, 8, seed), "object", color)]
    spots = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, -1), (-1, 1), (1, 1)],
             5: [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1)], 6: [(-1, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (1, 1)]}[n]
    for a, b in spots:
        p.append(P(circle_path(x + a * 0.25 * s, y + b * 0.25 * s, 0.06 * s, 0.06 * s, start=0, sweep=360), "fine", color))
    return Shape(p)


def gear(x, y, r=40, teeth=8, color=INK):
    pts = []
    n = teeth * 4
    for i in range(n + 1):
        a = 2 * math.pi * i / n
        rr = r if (i // 2) % 2 == 0 else r * 0.78
        pts.append((x + math.cos(a) * rr, y + math.sin(a) * rr))
    return Shape([P(pts, "object", color), P(circle_path(x, y, 0.3 * r, 0.3 * r, start=0, sweep=362), "detail", color)])


def cookie(x, y, r=34, color=INK, seed=0):
    p = [P(circle_path(x, y, r, r, start=-90, sweep=364, seed=seed), "object", color)]
    for a, d in ((20, 0.5), (140, 0.45), (250, 0.55), (320, 0.2), (80, 0.25)):
        p.append(P(circle_path(x + math.cos(math.radians(a)) * d * r, y + math.sin(math.radians(a)) * d * r, 0.09 * r, 0.08 * r, start=0, sweep=360), "fine", color))
    return Shape(p)


def database(x, y, w=110, h=130, color=INK):
    ry = 0.13 * w
    t = y - h / 2 + ry
    b = y + h / 2 - ry
    return Shape([P(circle_path(x, t, w / 2, ry, start=180, sweep=362), "object", color),
                  P([(x - w / 2, t), (x - w / 2, b)] + arc(x, b, w / 2, ry, 180, 0, 14)[1:] + [(x + w / 2, t)], "object", color),
                  P(arc(x, (t + b) / 2, w / 2, ry, 180, 0, 14), "detail", color)])


def window(x, y, w=320, h=210, kind="browser", seed=0, color=INK):
    """An app window centred on (x, y). kind: browser (address bar), terminal, plain.
    Anchors: 'url' where to write an address, 'body' the top-left of the content area."""
    x0, y0 = x - w / 2, y - h / 2
    bar = 30
    p = [P(rect_path(x0, y0, x0 + w, y0 + h, 7, seed), "object", color),
         P([(x0 + 2, y0 + bar), (x0 + w - 2, y0 + bar)], "detail", color)]
    for i in range(3):
        p.append(P(circle_path(x0 + 16 + i * 15, y0 + bar / 2, 4.2, 4.2, start=0, sweep=360), "fine", color))
    anchors = {"body": (x0 + 16, y0 + bar + 14)}
    if kind == "browser":
        p.append(P(rect_path(x0 + 64, y0 + 6, x0 + w - 12, y0 + bar - 6, 6, seed + 3, 3), "fine", color))
        anchors["url"] = (x0 + 74, y0 + 9)
    if kind == "terminal":
        anchors["body"] = (x0 + 16, y0 + bar + 14)
    return Shape(p, anchors)


def stack(x, y, w=170, cell_h=44, n=5, color=INK, seed=0):
    """Memory cells stacked downward from the top-left (x, y). Anchors cell0..: each cell's centre."""
    p = [P(rect_path(x, y, x + w, y + n * cell_h, 4, seed), "object", color)]
    for i in range(1, n):
        p.append(P([(x + 2, y + i * cell_h), (x + w - 2, y + i * cell_h + 0.5)], "detail", color))
    return Shape(p, {f"cell{i}": (x + w / 2, y + (i + 0.5) * cell_h) for i in range(n)}
                 | {f"left{i}": (x, y + (i + 0.5) * cell_h) for i in range(n)}
                 | {f"right{i}": (x + w, y + (i + 0.5) * cell_h) for i in range(n)})


def table(x, y, cols=(160, 160), row_h=44, rows=3, color=INK, seed=0):
    """A grid from the top-left (x, y). Anchors c<r>_<c>: each cell's left text point."""
    w = sum(cols)
    p = [P(rect_path(x, y, x + w, y + rows * row_h, 4, seed), "object", color)]
    cx = x
    for c in cols[:-1]:
        cx += c
        p.append(P([(cx, y + 2), (cx + 0.6, y + rows * row_h - 2)], "detail", color))
    for r in range(1, rows):
        p.append(P([(x + 2, y + r * row_h), (x + w - 2, y + r * row_h + 0.4)], "detail", color))
    anchors = {}
    for r in range(rows):
        cx = x
        for ci, c in enumerate(cols):
            anchors[f"c{r}_{ci}"] = (cx + 12, y + r * row_h + row_h * 0.22)
            anchors[f"m{r}_{ci}"] = (cx + c / 2, y + r * row_h + row_h / 2)
            cx += c
    return Shape(p, anchors)


def desk(x, y, w=220):
    """A table top on (x, y) with two legs."""
    return Shape([P([(x - w / 2, y), (x + w / 2, y)], "scenery"),
                  P([(x - 0.42 * w, y), (x - 0.42 * w, y + 0.38 * w)], "scenery"),
                  P([(x + 0.42 * w, y), (x + 0.42 * w, y + 0.38 * w)], "scenery")])


def ground(x0, x1, y, color=GRAY):
    return Shape([P([(x0, y), (x1, y + 0.6)], "detail", color)])


def arc_arrow(cx, cy, r, a0=200, a1=520, head=15, color=INK, role="detail", ry=None):
    """A circular arrow (repeat, cycle) round (cx, cy), from angle a0 to a1 degrees."""
    ry = r if ry is None else ry
    pts = arc(cx, cy, r, ry, a0, a1, max(16, int(abs(a1 - a0) / 8)))
    end, before = pts[-1], pts[-3]
    ang = math.atan2(end[1] - before[1], end[0] - before[0])
    a, b = ang + math.radians(150), ang - math.radians(150)
    return Shape([P(pts, role, color), P([(end[0] + head * math.cos(a), end[1] + head * math.sin(a)), end,
                                          (end[0] + head * math.cos(b), end[1] + head * math.sin(b))], role, color)])
