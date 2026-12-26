# Lab films

Each lab has a short film, `<id>.mp4` with its poster `<id>.webp`, that opens the lab's Concepts step.
A student watches it before reading on: about a minute and a half on the lab's ideas, drawn on a whiteboard
as a narrator explains them, with captions in the picture. The page fetches nothing of the film until it is
played, except the poster (`site/instructions.ts`, `site/build.ts`).

The films are made by code from `source/`: no drawing by hand, no video editor.

- `source/labs/<id>.py` is a film's storyboard: its narration, one caption per line, and what is drawn, where
  and on which word. Its narration comes from the lab's `learn.md`, the lab's own words.
- `source/engine/` draws every stroke with one pen at a time, times the drawing to the narration, and renders
  the film with FFmpeg: 1280×720, 24 frames a second, H.264 and AAC, about 2 MB.
- `source/AUTHORING.md` is the storyboard rules: narration, pictures, pacing and review.

## Making a film again

Needs Python 3.10 or later with Pillow and NumPy, FFmpeg, [edge-tts](https://github.com/rany2/edge-tts) in a
Python environment of its own, and the `directing-stickman-videos` skill
([doorlessai/stickman-video-director](https://github.com/doorlessai/stickman-video-director)), whose B9 whiteboard
kit (`scripts/b9_sketch_kit.py`), pen alphabet and sound library the engine uses. The engine finds the skill
at `~/.agents/skills/directing-stickman-videos`, or `$B9_SKILL`, and edge-tts's Python at
`~/.local/share/directing-stickman-videos/tts-venv/bin/python`, or `$TTS_PY`.

```
cd videos/source/engine
python3 run.py <id> --plan    # narration (fetched once, then cached), timing and checks
python3 run.py <id>           # renders source/build/<id>/: film.mp4, poster.webp, sheet-beats.png
cp ../build/<id>/film.mp4 ../../<id>.mp4 && cp ../build/<id>/poster.webp ../../<id>.webp
```

`sheet-beats.png` shows the picture at every caption, every drag and every scene's end: look at it before
publishing. `npm test` checks that every lab has a film and a poster (`test/film.test.ts`).

## Chinese versions

Each film also has a Chinese version, `zh/<id>.mp4` with its poster `zh/<id>.webp`. It teaches the same ideas,
with the same pictures and pacing, in Simplified Chinese: narration, captions and board text. Code,
addresses and names stay as they are. The site does not show them yet: the build reads only `<id>.mp4` and
`<id>.webp`, and the Chinese films wait for the site's language system.

- `source/labs/zh/<id>.py` is a Chinese storyboard, translated from `source/labs/<id>.py`.
- `source/engine/hanzi.py` writes Chinese with the same pen as the Latin letters, stroke by stroke in
  writing order, from `source/engine/hanzi/medians.json`.
- `source/AUTHORING-zh.md` covers what changes for Chinese: narration, terms, anchors and board text.

```
cd videos/source/engine
python3 run.py <id> --lang zh --plan
python3 run.py <id> --lang zh  # renders source/build/zh/<id>/
cp ../build/zh/<id>/film.mp4 ../../zh/<id>.mp4 && cp ../build/zh/<id>/poster.webp ../../zh/<id>.webp
```

## Credits and licence

The films adapt the labs' instructions, so they keep the labs' licence,
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). The site's licences page credits:

- Music: "Easy Lemon" Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0
  License, http://creativecommons.org/licenses/by/4.0/
- Sound effects: Kenney's [Interface Sounds](https://kenney.nl/assets/interface-sounds) and
  [RPG Audio](https://kenney.nl/assets/rpg-audio), under CC0 1.0.
- Narration: Microsoft's Andrew (Multilingual) neural voice, through Microsoft Edge's text-to-speech service.

The Chinese versions add the following. The licences page should credit them when the site shows these films:

- Narration: Microsoft's Yunxi neural voice (zh-CN-YunxiNeural), through the same service.
- Handwriting: the stroke order and stroke centre lines of
  [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) (`graphics.txt`), derived from the Arphic PL
  KaitiM GB and Arphic PL UKai fonts, under the Arphic Public License. `source/engine/hanzi/medians.json` is
  a modified copy, made by `make_medians.py` beside it. Its licence, `ARPHICPL.TXT`, is in the same folder.
