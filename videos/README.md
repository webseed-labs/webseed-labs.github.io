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

## Credits and licence

The films adapt the labs' instructions, so they keep the labs' licence,
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). The site's licences page credits:

- Music: "Easy Lemon" Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0
  License, http://creativecommons.org/licenses/by/4.0/
- Sound effects: Kenney's [Interface Sounds](https://kenney.nl/assets/interface-sounds) and
  [RPG Audio](https://kenney.nl/assets/rpg-audio), under CC0 1.0.
- Narration: Microsoft's Andrew (Multilingual) neural voice, through Microsoft Edge's text-to-speech service.
