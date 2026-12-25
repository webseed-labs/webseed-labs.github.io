# Authoring a WebSeed lab film

Each lab gets one short whiteboard film (style B9 of the directing-stickman-videos skill). A self-learner
watches it at the top of the lab's Concepts step, before doing the lab. It teaches the lab's ideas;
it is not a walkthrough.

The pilot was `labs/arp-cache-poisoning.py`: render it and look at its sheet
(`build/arp-cache-poisoning/sheet-beats.png`) for the standard to match.

## Files

    engine/       the engine
      run.py      python3 run.py LAB [--plan] [--force]
      wb.py       Film API, timing, schedule, render, mix
      shapes.py   hand-drawn shapes (S.*)
      glyphs.py   the pen alphabet
      tts.py      the voice (edge-tts), run by run.py in its own Python
    labs/LAB.py   one storyboard per lab
    build/LAB/    (git-ignored) film.mp4, poster.webp, sheet-beats.png, report.json, cues.json, tts/ (cached voice)

`LAB` is the lab id, the directory name under the repository's `labs/` (`labs/LAB/learn.md`). What
the engine needs is in `../README.md`.

## Running

Run from `videos/source/engine`:

    python3 run.py LAB --plan    # voice (cached), timing, checks; prints the beat table
    python3 run.py LAB           # also mixes, renders (~15 s), poster, sheet

* The first run of each sentence fetches the voice from Edge TTS, about 15 s per sentence, and caches it
  under `build/LAB/tts/`. If TTS fails after its retries, run the command again; cached sentences are not
  fetched again.
* To publish, copy `build/LAB/film.mp4` to `videos/LAB.mp4` and `build/LAB/poster.webp` to `videos/LAB.webp`.

## The storyboard file

```python
TITLE = "ARP Cache Poisoning"        # the lab's title as on the site (lab.json "title")
POSTER = 2                           # 1-based scene whose completed page is the poster
LINES = [                            # one caption per entry
    "In this lab you attack ARP, the Address Resolution Protocol.",
    ("who has 10.9.0.6?", "who has ten dot nine dot zero dot six?"),   # (caption, spoken)
    ...
]

def film(f, S):                      # f: the Film; S: the shapes module
    f.scene()
    f.at(0)
    f.title()
    f.at(1, "network")               # the pen starts this beat as "network" is said
    f.draw(S.laptop(290, 470, 260), gid="laptop1")
    ...
```

## Narration

* **Source.** Take the ideas from `labs/LAB/learn.md` only (plus `intro.md`, `lab.json` and the task titles
  in `tasks/` for the final "In this lab you..." lines). Say nothing that learn.md does not support. Use its
  examples, names and addresses where they fit, and its spelling (British: defence, behaviour).
* **Length.** 170 to 230 words, 20 to 28 lines, so the film runs 80 to 110 seconds.
* **Shape.** Open by naming the topic and the problem in plain words. Explain the concepts in order, with one
  running example. If learn.md has defences, give them one short beat. End with one or two lines saying what
  the student does in this lab.
* **Voice.** Concept narration in short spoken sentences, addressed to "you". No commands to type, no menus,
  no "click", no "in this video". Define a term the first time you use it.
* **Lines.** Each entry is one caption cue of at most about 58 characters (the engine checks for ≤ 1152 px, the caption renderer's limit).
  A sentence ends with `. ? ! :` and may run over several lines. Split long sentences at a natural phrase
  break, never mid-phrase.
* **Characters.** Captions may use only letters, digits, space and `! " % ' + , - . / : ?` (the caption
  font). Board text (`f.write`) may also use `( ) [ ] { } = < > _ | * # & @ $ ; ~ ^ \` and the backtick, so code
  goes on the board and the caption says it in words. No curly quotes, dashes other than `-`, or accented
  letters. The engine refuses others.
* **Spoken spellings.** Use `(caption, spoken)` when the voice would misread the caption: IP addresses
  ("ten dot nine dot zero dot five"), tool names (Scapy → "Scay-pee", arpwatch → "arp watch"), code names
  (`strcpy` → "string copy"), symbols. Keep the spoken words close to the caption so word timing still lines up.

## Pictures (B9 whiteboard)

* **Board.** 1280×720, near-white page. Draw only inside x 16–1264, y 16–606; the caption band is below 606.
* **Scenes.** 3 to 5 pages, one idea per page. Keep useful ink on the page while that idea lasts; start a new
  page (`f.scene()`) for a new idea. Scene 1 starts with `f.title()`. The film ends on a completed page.
* **Draw what is said, when it is said.** Every object appears on the beat where the narration names it.
  Nothing decorative that the narration does not explain.
* **Scale.** `--plan` prints `scale: median object N k px²` (the median size of drawn objects, not text or lines).
  The pilot's is 19k; under 8k it is flagged SMALL and the pages look empty. Aim for 9k or more.
* **Fill the page.** Each page's completed state fills roughly 80% of the 1280×606 area with big, clear objects
  (icons 100–160 px, diagrams as large as the page allows). No empty half-page, no small cluster in a corner.
  Spread related things so arrows have room.
* **Text sizes.** Headings 34, main labels 28–34, secondary notes 24–26 (never smaller than 24).
  Black for the main thing, `S.GRAY` for secondary notes, `S.RED` only for the attack, danger or the key change.
* **No collisions.** Keep at least 12 px between text and any other ink. Arrows end next to labels, not on them;
  labels sit beside arrows, not across them. `f.tw(text, size)` gives a label's width, so place the next
  item from it (`x + f.tw("IP", 34) + 26`).
* **People.** `S.person(...)`: the attacker wears `hat="beanie"` with `face="sly"` and a red name label;
  users and victims are `happy`, `neutral` or `worried`. Use a pose that acts the line (point, type, shrug...).
* **One meaningful drag at least.** `f.drag(gids, to=(x, y), dur=1.1)` selects finished objects, moves them,
  lands and releases them, with handles and a cursor, like an editor. Use it for a move that *is* the idea:
  a forged reply into a cache, input into a buffer, a value onto the stack, a cookie into a request. Give it
  about 2.5 s of speech before the next anchor. `f.card(text, x, y, size)` makes a boxed value to drag
  (returns its two gids).
* **Poster.** Set `POSTER` to the scene whose completed page best shows the lab's idea (usually the central
  attack). It is shown on the lab page before the film plays.

## Pacing

`f.at(line, word)` starts a beat: the pen begins as that word is said (`word` is the word itself, or else the first word it starts, or else the first word holding it; omit it for the
line's first word). The engine fits each beat's drawing speed to the time until the next beat (×0.82 to ×2.2),
and lengthens pauses between sentences where needed. At a sentence's first word, the pen may already start
in the pause before it.

Run `--plan` until the output has **no PROBLEMS, LAG or IDLE lines**. In the beat table (`x factor  pen / window`):

* Many beats in a row at ×2.2 look rushed: move ink to a beat with slack (×0.82 with a big window), split a
  heavy scene opening over the next beats, shorten labels, drop a detail.
* LAG means the pen is still busy when the next beat should start; IDLE means a long stretch with nothing drawn.
* A drag beat shows `pen 0s`; the drag itself takes about `dur + 1.1` s.
* Draw something at each scene's first anchor, and do not open a scene with `f.wait`: the page turns when the
  pen sets off, and that scene's first caption waits for the turn.
* A completed page stays on screen at least 0.8 s before the next page turns (the engine reserves it), so a
  scene's last beat is drawn a little faster. LAG at a sentence's first word means its ink starts more than
  0.45 s after that word; the engine lengthens the pause before it, up to the caps.

## Review (do every step, for every film)

1. Render, then open `build/LAB/sheet-beats.png` with the Read tool. It shows each caption's beat, each drag
   mid-move, and the end of each scene. Look for: text or arrows overlapping, text cut off, labels too small,
   empty half-pages, a caption that does not match the picture, a drawing that appears too early or late.
2. Grab full-size frames at each scene's end and read them:
   `ffmpeg -v error -y -ss T -i ../build/LAB/film.mp4 -frames:v 1 $TMPDIR/LAB_T.png`
   (scene start times are in `report.json` → `scenes`).
3. Look at the poster: `build/LAB/poster.webp` (the completed page of scene POSTER, without its caption).
4. Fix, re-render, look again, until it is clean.

## Shapes (`S.`)

People and devices stand on `(x, y)` = the centre of their ground line. Flat things are centred on `(x, y)`.
`box`, `stack` and `table` take the top-left corner. Every shape has anchors: `s["left"]`, `"right"`, `"top"`,
`"bottom"`, `"center"`, `"tl"`, `"tr"`, `"bl"`, `"br"`, plus its own (below); `s.box`, `s.w`, `s.h`.

* Marks: `box(x,y,w,h)`, `cbox(cx,cy,w,h)`, `line(p0,p1)`, `curve(points)`, `circle(cx,cy,rx)` (red loop),
  `ring`, `dot`, `underline(x0,x1,y,color)`, `arrow(p0,p1,bend=0,head=15,color,both=False)`,
  `arc_arrow(cx,cy,r,a0,a1,color)` (a cycle), `check(x,y,s)`, `cross(x,y,s)`, `strike(shape)`,
  `brace(x0,x1,y)`, `vbrace(x,y0,y1)`, `wave(x0,x1,y)`, `zigzag(x0,x1,y)`.
* People: `person(x,y,h,pose,face,facing,hat)`. Poses: stand, point_r, point_l, wave, arms_up, shrug, think,
  hold_r, hold_l, type_r, type_l, hands_hips. Faces: happy, dots, neutral, worried, sly, surprised, sad.
  Anchors: head, face, hand_l, hand_r, feet, chest, above.
* Devices: `laptop(x,y,w,lines)`, `monitor`, `server`, `router`, `switch`, `phone`, `cloud`.
* Things: `document`, `certificate`, `envelope`, `packet(x,y,w,h,fields,header)`, `lock(open=)`, `key`,
  `shield`, `bug`, `warning`, `magnifier`, `eye`, `clock`, `dice`, `gear`, `cookie`, `database`,
  `window(x,y,w,h,kind="browser"|"terminal"|"plain")` (anchors `url`, `body`),
  `stack(x,y,w,cell_h,n)` (anchors `cell0..`, `left0..`, `right0..`), `table(x,y,cols,row_h,rows)`
  (anchors `c<r>_<c>` text point, `m<r>_<c>` cell centre), `desk`, `ground`.

Film API (`f.`): `scene()`, `at(line, word=None)`, `draw(shape, gid)`, `write(text, x, y, size, gid, color,
align="left"|"center"|"right")` (y is the cap top), `card(...)`, `title()`, `drag(gids, to=|by=, dur)`,
`tw(text, size)`, `box(gids)` (current bounds), `wait(sec)`.

**Need a shape that is not here?** Build it in the storyboard file from `S.Shape([S.P(points, role, color),
...])` with `S.smooth`, `S.arc`, `S.bezier`, `S.rect_path`, `S.circle_path`. Roles set the pen speed:
`contour`, `scenery`, `object`, `detail`, `fine`. Draw in a natural order (outline, then details).
Add it to `shapes.py` once more than one film needs it.
