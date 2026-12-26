// The lab films (videos/README.md): every lab has one, with its poster, and the build can read its length.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { LABS_DIR, loadLabs } from "../src/lab/load.ts";
import { ROOT } from "../src/paths.ts";
import { mp4Seconds } from "../site/film.ts";

const VIDEOS = join(ROOT, "videos");

/** A movie header box: version 0 (32-bit times) or 1 (64-bit). */
function mvhd(version: 0 | 1, scale: number, duration: number): Uint8Array {
  const body = new Uint8Array(version ? 108 : 96);
  const view = new DataView(body.buffer);
  view.setUint32(0, body.length + 8);
  body.set([0x6d, 0x76, 0x68, 0x64], 4);
  body[8] = version;
  if (version) {
    view.setUint32(28, scale);
    view.setBigUint64(32, BigInt(duration));
  } else {
    view.setUint32(20, scale);
    view.setUint32(24, duration);
  }
  // Something before it, as in a real file (ftyp, moov's header).
  return new Uint8Array([...new Uint8Array(24), ...body]);
}

test("mp4Seconds reads the movie header of either version", () => {
  assert.equal(mp4Seconds(mvhd(0, 1000, 93_700), "a.mp4"), 93.7);
  assert.equal(mp4Seconds(mvhd(1, 48_000, 48_000 * 61), "b.mp4"), 61);
  assert.throws(() => mp4Seconds(new Uint8Array(64), "c.mp4"), /^Error: c\.mp4: no movie header$/);
});

test("every lab has a film of one to two minutes, with its poster, small enough to stream", async () => {
  for (const lab of await loadLabs(LABS_DIR)) {
    const id = lab.manifest.id;
    const mp4 = join(VIDEOS, `${id}.mp4`);
    assert.ok(existsSync(mp4), `videos/${id}.mp4`);
    assert.ok(existsSync(join(VIDEOS, `${id}.webp`)), `videos/${id}.webp`);
    const seconds = mp4Seconds(readFileSync(mp4), mp4);
    assert.ok(seconds >= 60 && seconds <= 150, `${id}: ${seconds} s`);
    assert.ok(statSync(mp4).size <= 4_000_000, `${id}: ${statSync(mp4).size} B`);
    assert.ok(existsSync(join(VIDEOS, "source", "labs", `${id}.py`)), `videos/source/labs/${id}.py, the film's storyboard`);
  }
});

test("every lab has a Chinese film too, with its poster and storyboard, kept for the site's languages", async () => {
  for (const lab of await loadLabs(LABS_DIR)) {
    const id = lab.manifest.id;
    const mp4 = join(VIDEOS, "zh", `${id}.mp4`);
    assert.ok(existsSync(mp4), `videos/zh/${id}.mp4`);
    assert.ok(existsSync(join(VIDEOS, "zh", `${id}.webp`)), `videos/zh/${id}.webp`);
    const seconds = mp4Seconds(readFileSync(mp4), mp4);
    assert.ok(seconds >= 60 && seconds <= 150, `zh ${id}: ${seconds} s`);
    assert.ok(statSync(mp4).size <= 4_000_000, `zh ${id}: ${statSync(mp4).size} B`);
    assert.ok(existsSync(join(VIDEOS, "source", "labs", "zh", `${id}.py`)), `videos/source/labs/zh/${id}.py`);
  }
});
