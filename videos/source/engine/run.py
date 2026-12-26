#!/usr/bin/env python3
"""Build one lab film.

  python3 run.py LAB            narrate (cached), plan, check, mix, render, poster, sheets
  python3 run.py LAB --plan     narrate and plan only: print the checks and the beat table
  python3 run.py LAB --force    render even if the plan has problems
  python3 run.py LAB --lang zh  the Chinese film: ../labs/zh/LAB.py into ../build/zh/LAB/

Storyboards live in ../labs/LAB.py (Chinese: ../labs/zh/LAB.py) and define TITLE, POSTER, LINES and film(f, S).
Output goes to ../build/LAB/: film.mp4, poster.webp, sheet-beats.png,
report.json, cues.json, strokes.json, stroke-schedule-review.json.
"""
import argparse
import hashlib
import importlib.util
import json
import os
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
import shapes as S  # noqa: E402
import wb  # noqa: E402
from PIL import Image, ImageDraw, ImageFont  # noqa: E402

TTS_PY = Path(os.environ.get("TTS_PY", "~/.local/share/directing-stickman-videos/tts-venv/bin/python")).expanduser()
# Each language's narrator: Edge's neural voices, at the same slightly unhurried rate.
VOICES = {"en": "en-US-AndrewMultilingualNeural", "zh": "zh-CN-YunxiNeural"}
VOICE = os.environ.get("WB_VOICE", VOICES["en"])
RATE = os.environ.get("WB_RATE", "-4%")
LANG_DIR = {"en": "", "zh": "zh"}


def load(lab):
    path = ROOT / "labs" / LANG_DIR[wb.LANG] / f"{lab}.py"
    spec = importlib.util.spec_from_file_location(f"story_{wb.LANG}_{lab.replace('-', '_')}", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def narrate(lines, out):
    """One clip per sentence, cached by voice, rate and text."""
    tdir = out / "tts"
    tdir.mkdir(exist_ok=True)
    groups = wb.sentences(lines)
    todo, clips = [], []
    for g in groups:
        text = ("" if wb.LANG == "zh" else " ").join(lines[i][1].strip() for i in g)
        key = hashlib.sha256(f"{VOICE}|{RATE}|{text}".encode()).hexdigest()[:16]
        mp3, js = tdir / f"{key}.mp3", tdir / f"{key}.json"
        if not (mp3.exists() and js.exists()):
            todo.append({"text": text, "mp3": str(mp3), "json": str(js)})
        clips.append({"lines": g, "path": mp3, "json": js, "text": text})
    if todo:
        spec = tdir / "batch.json"
        spec.write_text(json.dumps({"voice": VOICE, "rate": RATE, "items": todo}))
        if subprocess.run([str(TTS_PY), "-I", str(HERE / "tts.py"), str(spec)]).returncode != 0:
            raise SystemExit("narration failed (network?)")
    for c in clips:
        words = json.loads(c["json"].read_text())
        c["words"] = words
        c["t0"] = max(0.0, words[0]["t"] - 0.06)
        c["t1"] = words[-1]["t"] + words[-1]["d"] + 0.14
    (out / "narration.json").write_text(json.dumps({"lang": wb.LANG, "voice": VOICE, "rate": RATE, "engine": "edge-tts",
                                                    "sentences": [c["text"] for c in clips]}, indent=1))
    return clips


def fit(film, timing):
    """Lengthen the pause before the earliest sentence whose drawing runs late, rebuild, repeat.
    One at a time, as a late sentence often makes the next ones late too."""
    gaps = list(timing.gaps)
    for _ in range(60):
        film.build(timing)
        opens = set(film.scene_sentences)
        for lag in sorted(film.report["lag"], key=lambda l: l["sentence"]):
            k = lag["sentence"]
            cap = wb.MAX_GAP[0] if k in opens else wb.MAX_GAP[1]
            if k > 0 and gaps[k] < cap - 1e-6:
                gaps[k] = min(cap, gaps[k] + lag["late_by"] + 0.08)
                break
        else:
            return
        timing.layout(gaps)


# The review sheets' labels (not the film): a system face that has Chinese, where there is one.
SHEET_FONTS = ["/System/Library/Fonts/Hiragino Sans GB.ttc", "/System/Library/Fonts/STHeiti Light.ttc",
               "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"]


def font(size):
    for p in SHEET_FONTS:
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def last_frame_t(video):
    """The start time of the encoded video's last frame (-shortest can drop the final partial frame)."""
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries",
                        "stream=nb_read_packets", "-of", "csv=p=0", str(video)], capture_output=True, text=True, check=True)
    return (int(r.stdout.strip()) - 1) / wb.FPS


def grab(video, t):
    t = min(max(0, t), last_frame_t(video) - 0.01)
    r = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", str(video), "-frames:v", "1",
                        "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True)
    return Image.frombytes("RGB", (wb.W, wb.H), r.stdout)


def sheet(video, shots, out_png, cols=3, tw=512):
    th = tw * 9 // 16
    rows = (len(shots) + cols - 1) // cols
    img = Image.new("RGB", (cols * tw, rows * (th + 34)), (235, 235, 235))
    d = ImageDraw.Draw(img)
    f = font(15)
    for i, (t, label) in enumerate(shots):
        fr = grab(video, t).resize((tw, th), Image.Resampling.LANCZOS)
        x, y = (i % cols) * tw, (i // cols) * (th + 34)
        img.paste(fr, (x, y))
        d.text((x + 6, y + th + 4), f"{t:6.2f}s  {label}"[:70], fill=(20, 20, 20), font=f)
    img.save(out_png)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("lab")
    ap.add_argument("--plan", action="store_true")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--lang", choices=sorted(VOICES), default="en")
    a = ap.parse_args()
    global VOICE
    wb.LANG = a.lang
    VOICE = os.environ.get("WB_VOICE", VOICES[a.lang])
    out = ROOT / "build" / LANG_DIR[a.lang] / a.lab
    out.mkdir(parents=True, exist_ok=True)
    mod = load(a.lab)
    film = wb.Film(a.lab, mod.TITLE, mod.LINES)
    mod.film(film, S)
    clips = narrate(film.lines, out)
    timing = wb.Timing(film.lines, clips)
    fit(film, timing)
    film.gaps = timing.gaps
    rep = film.checks(out)
    rep["unmatched_words"] = timing.unmatched
    rep["pauses"] = [g for g in timing.gaps]
    rep["speech_end"] = round(timing.end, 2)
    rep["scenes"] = [round(t, 2) for t in film.scenes]
    rep["lang"] = wb.LANG
    rep["words"] = sum(wb.spoken_units(l[1]) for l in film.lines)   # Chinese: characters
    beats = []
    for sp in rep["speed"]:
        line = int(sp["anchor"].split(":")[0])
        beats.append(f"{sp['anchor']:>8}  x{sp['factor']:<4} pen {sp['pen_s']:>5}s / {sp['avail_s']:>5}s  {film.lines[line][0][:60]}")
    (out / "report.json").write_text(json.dumps(rep, indent=1))
    (out / "cues.json").write_text(json.dumps(film.cues, indent=1))
    print(f"{a.lab}: {rep['duration']:.1f}s, {rep['schedule']['stroke_count']} strokes, {rep['schedule']['scene_count']} scenes, "
          f"{rep['moves']} drag(s), peak pen {rep['schedule']['peak_simultaneous_writing']}")
    for b in beats:
        print("  " + b)
    print(f"  pauses: {[round(g, 2) for g in timing.gaps]}")
    # Scale: the median drawn object (not text, not lines). The pilot's is about 19k px²; under about 8k the pages look empty.
    areas = sorted(sh.w * sh.h for g, shs in film.shapes.items() for sh in shs if not hasattr(sh, "text") and sh.w > 20 and sh.h > 20)
    if areas:
        med = areas[len(areas) // 2] / 1000
        rep["object_median_kpx2"] = round(med, 1)
        print(f"  scale: median object {med:.1f}k px²{'  (SMALL: aim for 9k or more; the pilot is 19k)' if med < 8 else ''}")
        (out / "report.json").write_text(json.dumps(rep, indent=1))
    for k in ("problems", "lag", "idle", "unmatched_words"):
        if rep[k]:
            print(f"  {k.upper()}: {rep[k]}")
    if a.plan:
        return
    if rep["problems"] and not a.force:
        raise SystemExit("fix the problems above (or --force)")
    t0 = time.time()
    wb.mix(film, timing, out / "audio.wav")
    wb.render(film, out / "film.mp4", out / "audio.wav", log=lambda m: None)
    # Poster: the completed page of POSTER (a 1-based scene number; default the last scene), no caption.
    k = getattr(mod, "POSTER", len(film.scenes))
    wb.still(film, k - 1).save(out / "poster.webp", quality=80, method=6)
    # Sheets: the result of each beat (just before the next anchor), each drag mid-move, the ending.
    anchors = [film.strokes[0]["start"]]
    shots = []
    starts = sorted({c["start"] for c in film.cues})
    for c in film.cues:
        nxt = next((s for s in starts if s > c["start"]), film.duration)
        shots.append((min(film.duration - 0.05, nxt - 0.06), c["text"]))
    for m in film.moves:
        shots.append(((m["t0"] + m["t1"]) / 2, f"DRAG {','.join(m['gids'])}"))
    for k, st in enumerate(film.scenes[1:], 1):
        shots.append((st - 0.08, f"END OF SCENE {k}"))
    shots.append((film.duration - 0.1, "END"))
    shots.sort()
    sheet(out / "film.mp4", shots, out / "sheet-beats.png")
    size = (out / "film.mp4").stat().st_size
    probe = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", str(out / "film.mp4")],
                                      capture_output=True, text=True).stdout)
    rep["encoded"] = {"bytes": size, "duration": float(probe["format"]["duration"]),
                      "sha256": hashlib.sha256((out / "film.mp4").read_bytes()).hexdigest(), "render_s": round(time.time() - t0, 1)}
    (out / "report.json").write_text(json.dumps(rep, indent=1))
    print(f"  film.mp4 {size / 1e6:.2f} MB, {rep['encoded']['duration']:.1f}s, rendered in {rep['encoded']['render_s']}s")


if __name__ == "__main__":
    main()
