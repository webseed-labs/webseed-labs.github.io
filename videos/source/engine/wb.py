"""WebSeed lab films in the B9 whiteboard style: timeline, single pen, render, mix.

A storyboard records operations on a Film (scene, at, draw, write, drag, wait,
sfx). build() turns them into one global stroke ledger, timed against the
actual narration: each `at` anchors the next drawing to a spoken word, and a
segment's pen speed is fitted (within limits) to reach the next anchor.
Exactly one path grows at any moment (checked by the skill's
b9_check_stroke_schedule.py). Drags pause the pen.
"""
import bisect
import json
import math
import os
import re
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

SKILL = Path(os.environ.get("B9_SKILL", "~/.agents/skills/directing-stickman-videos")).expanduser()
sys.path.insert(0, str(SKILL / "scripts"))
import b9_sketch_kit as kit  # noqa: E402

import shapes as S  # noqa: E402
from glyphs import text_paths, text_width, covered, caption_glyphs  # noqa: E402
import hanzi  # noqa: E402

W, H, FPS, SS = 1280, 720, 24, 2
BG = kit.CANVAS_BG
INK, RED, GRAY = S.INK, S.RED, S.GRAY
LEAD_IN = 0.7          # the narration starts here
GAP = 0.42             # natural pause between sentences
MAX_GAP = (3.0, 1.9)   # longest pause before a new scene / within a scene
MAX_SPEED = 2.2
TAIL = 2.4             # held completed canvas after the last word
SCENE_HOLD = 0.8       # a completed page stays at least this long before the page turns
SAFE = (16, 16, 1264, 606)  # drawing area; the caption band is below
SPEED = {"contour": 540, "scenery": 640, "object": 580, "detail": 660, "fine": 600, "label": 640}
MIN_DUR = 0.07
# A Chinese character is many short strokes, written quickly: its strokes go a little faster, with a shorter
# shortest stroke and quicker lifts within the character, so it takes about as long as a short English word.
HAN_SPEED, HAN_MIN_DUR = 1.2, 0.035
HAN_WIDTH = 0.92       # and a slightly finer line, as its many strokes read heavier than Latin letters
WIDTH = dict(kit.PEN_WIDTHS)
AUDIO = SKILL / "assets/b-audio-library/audio"
MUSIC = AUDIO / "music/bgm-easy-lemon.mp3"
SFX = {
    "select": (AUDIO / "kenney-interface/select_002.ogg", 0.45),
    "drop": (AUDIO / "kenney-interface/drop_002.ogg", 0.45),
    "tick": (AUDIO / "kenney-interface/tick_001.ogg", 0.40),
    "confirm": (AUDIO / "kenney-interface/confirmation_002.ogg", 0.30),
    "error": (AUDIO / "kenney-interface/error_003.ogg", 0.30),
    "page": (AUDIO / "kenney-rpg/bookFlip2.ogg", 0.30),
}


LANG = "en"            # the narration's language (run.py --lang): "en" or "zh"


def norm(s):
    """A word as matched against the narration: lower-case letters, digits and Chinese characters."""
    return re.sub(r"[^a-z0-9\u3400-\u9fff]", "", s.lower())


def caption_text(cap):
    """A caption as shown: Chinese subtitles drop a line's closing comma or full stop."""
    if any(hanzi.is_han(ch) for ch in cap):
        return cap.rstrip().rstrip("，。、；：").rstrip()
    return cap


def spoken_units(text):
    """The narration's length: words, with each Chinese character one unit."""
    han = sum(1 for ch in text if hanzi.is_han(ch))
    latin = re.sub(r"[\u3400-\u9fff，。、；：？！（）《》“”·]", " ", text)
    return han + len(latin.split())


def ease_pen(u):
    u = max(0.0, min(1.0, u))
    return 0.5 * u + 0.5 * (u * u * (3 - 2 * u))


def ease_move(u):
    u = max(0.0, min(1.0, u))
    return 4 * u ** 3 if u < 0.5 else 1 - (-2 * u + 2) ** 3 / 2


def arclen(pts):
    return sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))


# ---------------------------------------------------------------- narration timing

def sentences(lines):
    """Group caption lines into sentences: each is synthesised as one continuous recording."""
    out, cur = [], []
    for i, (cap, _) in enumerate(lines):
        cur.append(i)
        if cap.rstrip().endswith((".", "?", "!", ":", "。", "？", "！", "：")) or i == len(lines) - 1:
            out.append(cur)
            cur = []
    return out


class Timing:
    """Word times (film seconds) for sentence clips laid out with silent gaps between them."""

    def __init__(self, lines, clips, gaps=None):
        self.lines, self.clips = lines, clips
        self.sentence_of = {li: k for k, c in enumerate(clips) for li in c["lines"]}
        self.layout(gaps or [LEAD_IN] + [GAP] * (len(clips) - 1))

    def layout(self, gaps):
        self.gaps = [round(g, 3) for g in gaps]
        self.words = [[] for _ in self.lines]
        self.unmatched, self.starts, self.ends = [], [], []
        t = 0.0
        for k, c in enumerate(self.clips):
            t += self.gaps[k]
            off = t - c["t0"]
            self.starts.append(t)
            stream, starts = "", []
            for li in c["lines"]:
                starts.append(len(stream))
                stream += norm(self.lines[li][1])
            cur = 0
            for w in c["words"]:
                nw = norm(w["w"])
                if not nw:
                    continue
                pos = stream.find(nw, cur)
                if pos < 0 or pos - cur > 60:
                    self.unmatched.append(w["w"])
                    continue
                li = c["lines"][bisect.bisect_right(starts, pos) - 1]
                self.words[li].append({"t": off + w["t"], "e": off + w["t"] + w["d"], "w": w["w"], "n": nw})
                cur = pos + len(nw)
            t += c["t1"] - c["t0"]
            self.ends.append(t)
        empty = [i for i, ws in enumerate(self.words) if not ws]
        if empty:
            raise ValueError(f"caption lines without matched words: {empty}")
        self.end = t

    def word(self, line, word=None):
        ws = self.words[line]
        if word is None:
            return ws[0]
        if isinstance(word, int):
            return ws[word]
        nw = norm(word)
        # The word itself, else the first word it starts, else the first word holding it ("one" is not "zone").
        for test in (lambda n: n == nw, lambda n: n.startswith(nw), lambda n: nw in n):
            for w in ws:
                if test(w["n"]):
                    return w
        raise ValueError(f"line {line}: no word {word!r} in {[w['w'] for w in ws]}")

    def anchor(self, line, word, lead):
        """(earliest, due, sentence): when the pen may start for this anchor, and when it is late.
        At a sentence's first word, the pause before it is drawing time: the pen may start at the end of the
        previous sentence, and is late only once the word itself is said."""
        w = self.word(line, word)
        k = self.sentence_of[line]
        due = max(0.0, w["t"] - lead)
        if line == self.clips[k]["lines"][0] and w is self.words[line][0]:
            return min(due, max(0.0, (self.ends[k - 1] + 0.12) if k else 0.0)), due, k
        return due, due, k

    def cues(self, cuts=()):
        """One caption per line. cuts: (time, sentence) for each page turn, the sentence that opened the page.
        A caption of the old page ends at the turn; the new page's first caption waits for it."""
        out = []
        for i, ws in enumerate(self.words):
            start = ws[0]["t"] - 0.08
            nxt = self.words[i + 1][0]["t"] - 0.08 if i + 1 < len(self.words) else None
            end = ws[-1]["e"] + 0.6
            if nxt is not None:
                end = min(nxt, end) if nxt - ws[-1]["e"] > 0.8 else nxt
            k = self.sentence_of[i]
            for c, sent in cuts:
                if k < sent and start < c < end:
                    end = c - 0.02
                elif k == sent and start < c and self.clips[k]["lines"][0] == i:
                    start = min(c, end - 0.6)
            out.append({"line": i, "start": round(start, 3), "end": round(end, 3), "text": caption_text(self.lines[i][0])})
        return out


# ---------------------------------------------------------------- the film builder

class Film:
    def __init__(self, lab, title, lines):
        self.lab, self.title_text = lab, title
        self.lines = [(l, l) if isinstance(l, str) else (l[0], l[1]) for l in lines]
        self.ops = []
        self.offset = {}      # gid -> (dx, dy) at the current point of the storyboard
        self.shapes = {}      # gid -> list of Shapes (as drawn, before offsets)
        self.n = 0

    # ---- recording
    def _gid(self, gid, prefix="g"):
        if gid is None:
            self.n += 1
            gid = f"{prefix}{self.n}"
        return gid

    def scene(self):
        self.ops.append(("scene",))

    def at(self, line, word=None, lead=0.15):
        self.ops.append(("anchor", line, word, lead))

    def wait(self, sec):
        self.ops.append(("wait", sec))

    def draw(self, shape, gid=None, speed=1.0):
        gid = self._gid(gid)
        self.shapes.setdefault(gid, []).append(shape)
        self.ops.append(("draw", gid, shape, speed))
        return shape

    def write(self, text, x, y, size=26, gid=None, color=INK, align="left", speed=1.0):
        """Handwrite text with its cap-height top at y."""
        bad = covered(text)
        if bad:
            raise ValueError(f"no pen strokes for {bad} in {text!r}")
        chars = []
        paths, _ = text_paths(text, x, y, size, align, chars=chars)
        width = WIDTH["label"] * (size / 26) ** 0.8
        shape = S.Shape([{"pts": p, "role": "label", "color": color, "han": hanzi.is_han(ch),
                          "width": width * (HAN_WIDTH if hanzi.is_han(ch) else 1.0)} for p, ch in zip(paths, chars)])
        shape.text = text
        return self.draw(shape, self._gid(gid, "t"), speed)

    @staticmethod
    def tw(text, size=26):
        """The width of handwritten text at this size."""
        return text_width(text, size)

    def card(self, text, x, y, size=26, gid="card", color=INK, box_color=None, align="left", speed=1.0):
        """Text in a hand-drawn box (a value, a message, a table entry). Returns [gid, gid_box] for drag()."""
        t = self.write(text, x, y, size, gid=gid, color=color, align=align, speed=speed)
        x0, y0, x1, y1 = t.box
        pad = 0.45 * size
        self.draw(S.box(x0 - pad, y0 - pad * 0.8, x1 - x0 + 2 * pad, y1 - y0 + 1.6 * pad, role="detail",
                        color=box_color or color, r=8), gid=gid + "_box")
        return [gid, gid + "_box"]

    def title(self, text=None, y=34, size=34):
        text = text or self.title_text
        t = self.write(text, W / 2, y, size, gid="title", align="center")
        x0, _, x1, y1 = t.box
        self.draw(S.underline(x0 - 6, x1 + 10, y1 + 10, color=GRAY), gid="title_line")
        return t

    def drag(self, gids, by=None, to=None, dur=1.0):
        """Select completed objects, carry them through the move, land and release."""
        gids = [gids] if isinstance(gids, str) else list(gids)
        x0, y0, x1, y1 = self.box(gids)
        if to is not None:
            by = (to[0] - (x0 + x1) / 2, to[1] - (y0 + y1) / 2)
        for g in gids:
            ox, oy = self.offset.get(g, (0, 0))
            self.offset[g] = (ox + by[0], oy + by[1])
        self.ops.append(("drag", gids, by, dur))

    def sfx(self, name):
        self.ops.append(("sfx", name))

    def box(self, gids):
        """The current bounds of drawn objects (after earlier drags)."""
        gids = [gids] if isinstance(gids, str) else gids
        xs0, ys0, xs1, ys1 = [], [], [], []
        for g in gids:
            dx, dy = self.offset.get(g, (0, 0))
            for s in self.shapes[g]:
                a, b, c, d = s.box
                xs0.append(a + dx); ys0.append(b + dy); xs1.append(c + dx); ys1.append(d + dy)
        return min(xs0), min(ys0), max(xs1), max(ys1)

    # ---- scheduling
    def build(self, timing):
        items, anchors = [], []
        prev_end = None
        pending_scene = 0
        for op in self.ops:
            kind = op[0]
            if kind == "scene":
                pending_scene += 1      # a scene change belongs to the anchor that follows it
                continue
            if kind != "anchor" and pending_scene:
                items.extend([("scene",)] * pending_scene)
                pending_scene = 0
            if kind == "anchor":
                _, line, word, lead = op
                at_t, due, sent = timing.anchor(line, word, lead)
                anchors.append(len(items))
                items.append(("anchor", at_t, f"{line}:{word if word is not None else 0}", sent, due))
                if pending_scene:
                    items.extend([("scene",)] * pending_scene)
                    pending_scene = 0
            elif kind == "draw":
                _, gid, shape, speed = op
                for i, p in enumerate(shape.paths):
                    pts = p["pts"]
                    travel = math.dist(prev_end, pts[0]) if prev_end else 0
                    lift = (0.11 + travel / 2600) if i == 0 else (0.025 + travel / 3400)
                    if p["role"] == "label" and i > 0:
                        lift = (0.008 + travel / 6400) if p.get("han") else (0.012 + travel / 5200)
                    if p.get("han"):
                        dur = max(HAN_MIN_DUR, arclen(pts) / (SPEED["label"] * HAN_SPEED * speed))
                    else:
                        dur = max(MIN_DUR, arclen(pts) / (SPEED[p["role"]] * speed))
                    items.append(("stroke", gid, p, dur, lift))
                    prev_end = pts[-1]
            else:
                items.append(op)
        # Scene changes before the first anchor belong to it.
        if anchors and anchors[0] > 0:
            head = items[:anchors[0]]
            if any(it[0] != "scene" for it in head):
                raise ValueError("only scene() may come before the first at()")
            items = [items[anchors[0]]] + head + items[anchors[0] + 1:]
            anchors = [0] + [a for a in anchors[1:]]
        # Segment speeds: fit each anchor-to-anchor segment's pen time to the speech.
        seg_bounds = anchors + [len(items)]
        t = 0.0
        self.strokes, self.moves, self.sfx_events, self.scenes, self.report = [], [], [], [], {"lag": [], "speed": []}
        self.scene_sentences = []
        scene = -1
        cur_off = {}
        film_end_hint = timing.end + 0.6
        idx = 0
        if not anchors or anchors[0] != 0:
            raise ValueError("a storyboard starts with scene() then at(...)" if not anchors else "ops before the first at()")
        for k, a in enumerate(anchors):
            _, at_t, label, sent, due = items[a]
            seg = items[a + 1: seg_bounds[k + 1]]
            # A new page waits until the last one has been complete for SCENE_HOLD.
            opens = k > 0 and any(it[0] == "scene" for it in seg)
            ready = t + SCENE_HOLD if opens else t
            start = max(ready, at_t)
            if start > due + 0.45:
                self.report["lag"].append({"anchor": label, "late_by": round(start - due, 2), "sentence": sent})
            nxt = items[seg_bounds[k + 1]][1] if k + 1 < len(anchors) else film_end_hint
            next_opens = k + 1 < len(anchors) and any(it[0] == "scene" for it in items[seg_bounds[k + 1] + 1: seg_bounds[k + 2]])
            pen = sum(it[3] + it[4] for it in seg if it[0] == "stroke")
            fixed = sum(self._drag_total(it[3]) for it in seg if it[0] == "drag") + sum(it[1] for it in seg if it[0] == "wait")
            avail = nxt - start - 0.10 - fixed - (SCENE_HOLD if next_opens else 0.0)
            f = pen / avail if avail > 0.2 else MAX_SPEED
            f = max(0.82, min(MAX_SPEED, f)) if pen > 0 else 1.0
            self.report["speed"].append({"anchor": label, "factor": round(f, 2), "pen_s": round(pen, 2), "avail_s": round(avail, 2)})
            t = start
            for it in seg:
                kind = it[0]
                if kind == "scene":
                    scene += 1
                    self.scenes.append(None)
                    self.scene_sentences.append(sent)
                elif kind == "stroke":
                    _, gid, p, dur, lift = it
                    if scene < 0:
                        raise ValueError("draw before the first scene()")
                    st = t + lift / f
                    en = st + dur / f
                    if self.scenes[scene] is None:
                        self.scenes[scene] = t   # the page turns as the pen sets off, not after its first travel
                    wob = 0.18 if p["role"] == "label" else 0.6
                    pts = kit.sample_organic(p["pts"], density=4.5, seed=len(self.strokes) + 3, wobble=wob)
                    self.strokes.append({"id": f"s{len(self.strokes):04d}", "scene": scene, "gid": gid,
                                         "start": round(st, 4), "end": round(en, 4), "pts": pts,
                                         "color": list(p["color"]), "width": p.get("width", WIDTH[p["role"]]),
                                         "role": p["role"], "off": cur_off.get(gid, (0, 0))})
                    t = en
                elif kind == "drag":
                    _, gids, by, dur = it
                    t = self._schedule_drag(scene, gids, by, dur, t, cur_off)
                elif kind == "wait":
                    t += it[1]
                elif kind == "sfx":
                    self.sfx_events.append({"t": round(t, 3), "name": it[1]})
            idx += 1
        if any(s is None for s in self.scenes):
            raise ValueError("a scene with nothing drawn")
        self.pen_end = t
        self.duration = round(max(timing.end + TAIL, t + 1.8), 3)
        self.cues = timing.cues(sorted(zip(self.scenes, self.scene_sentences)))
        return self

    @staticmethod
    def _drag_total(dur):
        return 0.30 + 0.16 + dur + 0.28 + 0.34

    def _schedule_drag(self, scene, gids, by, dur, t, cur_off):
        own = [s for s in self.strokes if s["gid"] in gids]
        if not own:
            raise ValueError(f"drag of {gids} before they are drawn")
        x0 = min(min(x for x, _ in s["pts"]) + s["off"][0] for s in own)
        y0 = min(min(y for _, y in s["pts"]) + s["off"][1] for s in own)
        x1 = max(max(x for x, _ in s["pts"]) + s["off"][0] for s in own)
        y1 = max(max(y for _, y in s["pts"]) + s["off"][1] for s in own)
        pad = 12
        bounds = (x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad)
        grab = (x0 + (x1 - x0) * 0.62, y0 + (y1 - y0) * 0.55)
        t_on = t
        t_press = t_on + 0.30
        t0 = t_press + 0.16
        t1 = t0 + dur
        t_release = t1 + 0.28
        t_off = t_release + 0.34
        self.moves.append({"scene": scene, "gids": list(gids), "by": list(by), "t_on": round(t_on, 3), "t_press": round(t_press, 3),
                           "t0": round(t0, 3), "t1": round(t1, 3), "t_release": round(t_release, 3), "t_off": round(t_off, 3),
                           "bounds": bounds, "grab": grab})
        self.sfx_events.append({"t": round(t_press, 3), "name": "select"})
        self.sfx_events.append({"t": round(t1, 3), "name": "drop"})
        for g in gids:
            ox, oy = cur_off.get(g, (0, 0))
            cur_off[g] = (ox + by[0], oy + by[1])
        return t_off

    # ---- checks
    def checks(self, out_dir):
        out_dir = Path(out_dir)
        ledger = [{k: s[k] for k in ("id", "scene", "gid", "start", "end")} for s in self.strokes]
        (out_dir / "strokes.json").write_text(json.dumps({"strokes": ledger}, indent=0))
        r = subprocess.run([sys.executable, str(SKILL / "scripts/b9_check_stroke_schedule.py"), str(out_dir / "strokes.json"),
                            "--report", str(out_dir / "stroke-schedule-review.json")], capture_output=True, text=True)
        sched = json.loads((out_dir / "stroke-schedule-review.json").read_text())
        problems = []
        if sched["status"] != "pass" or sched["peak_simultaneous_writing"] != 1:
            problems.append(f"single pen: {sched['status']}, peak {sched['peak_simultaneous_writing']}")
        for s in self.strokes:
            for x, y in s["pts"]:
                x += s["off"][0]; y += s["off"][1]
                if not (SAFE[0] <= x <= SAFE[2] and SAFE[1] <= y <= SAFE[3]):
                    problems.append(f"{s['gid']} leaves the drawing area at ({x:.0f},{y:.0f})")
                    break
        for m in self.moves:
            bx, by_, bw, bh = m["bounds"]
            ex, ey = bx + m["by"][0], by_ + m["by"][1]
            if not (SAFE[0] - 12 <= ex and ex + bw <= SAFE[2] + 12 and SAFE[1] - 12 <= ey and ey + bh <= SAFE[3] + 12):
                problems.append(f"drag of {m['gids']} lands outside the drawing area")
        for c in self.cues:
            bad = [ch for ch in set(c["text"]) if ch not in kit._letters() and ch not in "‘’“”–—" and not hanzi.has(ch)]
            if bad:
                problems.append(f"caption {c['line']} needs letters {bad}: {c['text']!r}")
            elif caption_width(c["text"]) > 1152:     # draw_b9_caption refuses wider
                problems.append(f"caption {c['line']} is {caption_width(c['text']):.0f} px wide (max 1152): {c['text']!r}")
            if c["end"] - c["start"] < 1.0:
                problems.append(f"caption {c['line']} shows for only {c['end'] - c['start']:.2f} s: {c['text']!r}")
        if not self.moves:
            problems.append("no editor drag (each film needs one meaningful select-move-release)")
        # Idle stretches: no new ink or edit for > 3.2 s while the voice continues.
        events = sorted([(s["start"], s["end"]) for s in self.strokes] + [(m["t_on"], m["t_off"]) for m in self.moves])
        idle, last = [], events[0][1]
        for a, b in events[1:]:
            if a - last > 3.2 and last < self.cues[-1]["end"]:
                idle.append([round(last, 2), round(a, 2)])
            last = max(last, b)
        if self.cues[-1]["end"] - last > 4.5:
            idle.append([round(last, 2), round(self.cues[-1]["end"], 2)])
        return {"problems": problems, "idle": idle, "lag": self.report["lag"], "speed": self.report["speed"],
                "schedule": {k: sched[k] for k in ("status", "stroke_count", "scene_count", "peak_simultaneous_writing")},
                "moves": len(self.moves), "duration": self.duration}


def caption_width(text, cap_h=26.0):
    letters = kit._letters()
    text = text.translate(str.maketrans("‘’“”–—", "''\"\"--"))
    return sum((letters[ch][1] if ch in letters else hanzi.glyph(ch)[1]) + 0.015
               for ch in text if ch in letters or hanzi.has(ch)) * cap_h


# ---------------------------------------------------------------- rendering

def caption_band(text):
    h, ss, margin = 26, 4, round(0.4 * 26)
    size = (W, round(2.2 * h))
    band = Image.new("RGBA", (size[0] * ss, size[1] * ss))
    kit.draw_b9_caption(ImageDraw.Draw(band), text, W / 2, margin, h, ss, stroke_width=1.75, glyphs=caption_glyphs(text))
    return band.resize(size, Image.Resampling.LANCZOS), 638 - margin


def paint(draw, s, t, off):
    pts = s["pts"]
    if t < s["end"]:
        u = ease_pen((t - s["start"]) / (s["end"] - s["start"]))
        total = arclen(pts) * u
        out = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            seg = math.dist(a, b)
            if total <= seg:
                k = total / seg if seg else 0
                out.append((a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k))
                break
            out.append(b)
            total -= seg
        pts = out
    if len(pts) < 2:
        return
    dx, dy = off
    px = [(round((x + dx) * SS), round((y + dy) * SS)) for x, y in pts]
    color = tuple(s["color"])
    width = max(1, round(SS * s["width"]))
    draw.line(px, fill=color, width=width, joint="curve")
    r = (width - 1) / 2
    if r >= 1:
        for x, y in (px[0], px[-1]):
            draw.ellipse((x - r, y - r, x + r, y + r), fill=color)


def render(film, video_path, audio_path, log=print):
    n = int(math.ceil(film.duration * FPS))
    strokes = film.strokes
    scene_at = film.scenes

    def offset(gid, t):
        dx = dy = 0.0
        for m in film.moves:
            if gid in m["gids"] and t > m["t0"]:
                k = 1.0 if t >= m["t1"] else ease_move((t - m["t0"]) / (m["t1"] - m["t0"]))
                dx += m["by"][0] * k
                dy += m["by"][1] * k
        return dx, dy

    bands = {c["line"]: caption_band(c["text"]) for c in film.cues}
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
           "-i", str(audio_path), "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "slow", "-tune", "animation",
           "-crf", "27", "-pix_fmt", "yuv420p", "-g", "96", "-c:a", "aac", "-b:a", "64k", "-ac", "1",
           "-movflags", "+faststart", "-shortest", str(video_path)]
    enc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    baked = None
    baked_scene, baked_dyn, done = None, None, set()
    last_key, last_bytes = None, None
    order = sorted(range(len(strokes)), key=lambda i: strokes[i]["end"])
    for fi in range(n):
        t = fi / FPS
        scene = max([i for i, st in enumerate(scene_at) if st <= t + 1e-9], default=0)
        dyn_moves = [m for m in film.moves if m["t_press"] <= t < m["t_release"] and m["scene"] == scene]
        dyn = frozenset(g for m in dyn_moves for g in m["gids"])
        if scene != baked_scene or dyn != baked_dyn:
            baked = Image.new("RGB", (W * SS, H * SS), BG)
            done = set()
            baked_scene, baked_dyn = scene, dyn
        bd = ImageDraw.Draw(baked)
        for i in order:
            s = strokes[i]
            if s["end"] > t:
                break
            if i in done or s["scene"] != scene or s["gid"] in dyn:
                continue
            paint(bd, s, t, offset(s["gid"], t))
            done.add(i)
        active = [s for s in strokes if s["scene"] == scene and s["start"] <= t < s["end"]]
        ui = [m for m in film.moves if m["t_on"] <= t < m["t_off"] and m["scene"] == scene]
        cue = next((c["line"] for c in film.cues if c["start"] <= t < c["end"]), None)
        key = (scene, len(done), tuple((s["id"], round((t - s["start"]) / (s["end"] - s["start"]) * 300)) for s in active),
               tuple((g, tuple(round(v, 1) for v in offset(g, t))) for g in sorted(dyn)),
               tuple(round(t, 3) for m in ui), cue)
        if key == last_key and not ui:
            enc.stdin.write(last_bytes)
            continue
        if active or dyn or ui:
            frame = baked.copy()
            d = ImageDraw.Draw(frame)
            for s in strokes:
                if s["scene"] == scene and s["gid"] in dyn and s["end"] <= t:
                    paint(d, s, t, offset(s["gid"], t))
            for s in active:
                paint(d, s, t, offset(s["gid"], t))
            for m in ui:
                ox, oy = 0.0, 0.0
                if t > m["t0"]:
                    k = 1.0 if t >= m["t1"] else ease_move((t - m["t0"]) / (m["t1"] - m["t0"]))
                    ox, oy = m["by"][0] * k, m["by"][1] * k
                gx, gy = m["grab"][0] + ox, m["grab"][1] + oy
                if t < m["t_press"]:
                    u = ease_move((t - m["t_on"]) / (m["t_press"] - m["t_on"]))
                    cx, cy = gx + 70 * (1 - u), gy + 56 * (1 - u)
                elif t >= m["t_release"]:
                    u = ease_move((t - m["t_release"]) / (m["t_off"] - m["t_release"]))
                    cx, cy = gx + 46 * u, gy + 40 * u
                else:
                    cx, cy = gx, gy
                if m["t_press"] <= t < m["t_release"]:
                    bx, by_, bw, bh = m["bounds"]
                    kit.draw_handles(d, (bx + ox, by_ + oy, bw, bh), ss=SS)
                kit.draw_cursor(d, cx, cy, "arrow", ss=SS)
        else:
            frame = baked
        img = frame.reduce(SS)
        if cue is not None:
            band, top = bands[cue]
            img.paste(band, (0, top), band)
        last_bytes = img.tobytes()
        last_key = key
        enc.stdin.write(last_bytes)
        if fi % (FPS * 20) == 0:
            log(f"  frame {fi}/{n}")
    enc.stdin.close()
    if enc.wait() != 0:
        raise RuntimeError("ffmpeg encode failed")


def still(film, scene):
    """A scene's completed page, without a caption (for the poster)."""
    img = Image.new("RGB", (W * SS, H * SS), BG)
    d = ImageDraw.Draw(img)
    for s in sorted(film.strokes, key=lambda s: s["end"]):
        if s["scene"] != scene:
            continue
        dx = sum(m["by"][0] for m in film.moves if s["gid"] in m["gids"] and m["scene"] == scene)
        dy = sum(m["by"][1] for m in film.moves if s["gid"] in m["gids"] and m["scene"] == scene)
        paint(d, s, s["end"] + 1, (dx, dy))
    return img.reduce(SS)


def mix(film, timing, out_wav):
    """Sentence clips at their offsets, Easy Lemon under them, the edit cues; loudness-normalised."""
    total = film.duration
    inputs = ["-stream_loop", "-1", "-i", str(MUSIC)]
    fl = [f"[0:a]aresample=48000,aformat=channel_layouts=mono,atrim=0:{total:.3f},volume=0.105,"
          f"afade=t=in:d=1.2,afade=t=out:st={max(0, total - 2.6):.3f}:d=2.6[m]"]
    labels = ["[m]"]
    n = 1
    for k, c in enumerate(timing.clips):
        inputs += ["-i", str(c["path"])]
        fl.append(f"[{n}:a]aresample=48000,aformat=channel_layouts=mono,atrim={c['t0']:.3f}:{c['t1']:.3f},asetpts=PTS-STARTPTS,"
                  f"afade=t=in:d=0.02,afade=t=out:st={max(0, c['t1'] - c['t0'] - 0.03):.3f}:d=0.03,"
                  f"adelay={int(round(timing.starts[k] * 1000))}:all=1[n{k}]")
        labels.append(f"[n{k}]")
        n += 1
    for k, e in enumerate(film.sfx_events):
        path, gain = SFX[e["name"]]
        inputs += ["-i", str(path)]
        fl.append(f"[{n}:a]aresample=48000,aformat=channel_layouts=mono,volume={gain},adelay={int(e['t'] * 1000)}:all=1[s{k}]")
        labels.append(f"[s{k}]")
        n += 1
    fl.append(f"{''.join(labels)}amix=inputs={len(labels)}:normalize=0:duration=longest,apad,atrim=0:{total:.3f},"
              f"loudnorm=I=-16:TP=-1.5:LRA=11[out]")
    script = Path(out_wav).with_suffix(".filter")
    script.write_text(";".join(fl))
    cmd = ["ffmpeg", "-v", "error", "-y", *inputs, "-/filter_complex", str(script), "-map", "[out]", "-ar", "48000", "-ac", "1", str(out_wav)]
    subprocess.run(cmd, check=True)
