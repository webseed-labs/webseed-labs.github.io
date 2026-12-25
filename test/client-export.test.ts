import { test } from "node:test";
import assert from "node:assert/strict";
import type { PageConfig } from "../site/client/config.ts";
import { exportMeta, exportName, pageFiles, transcriptName } from "../site/client/export-files.ts";
import { MSG } from "../site/client/messages.ts";
import { LATER } from "../site/client/messages-later.ts";

const config = { id: "hello", title: "Hello", disk: { url: "/disk/x.erofs", sha256: "ab".repeat(32) }, build: "b1" } as PageConfig;

test("the archive is named after the lab and the local time", () => {
  assert.equal(exportName("hello", new Date(2026, 11, 9, 7, 5)), "webseed-hello-20261209-0705.tar.gz");
});

test("transcripts are numbered and named after their tabs", () => {
  assert.equal(transcriptName(0, "seed@VM"), "transcripts/01-seed@vm.txt");
  assert.equal(transcriptName(1, "seed@VM (2)"), "transcripts/02-seed@vm-2.txt");
  assert.equal(transcriptName(11, "../../etc"), "transcripts/12-..-..-etc.txt");
  assert.equal(transcriptName(2, "  "), "transcripts/03-terminal.txt");
});

test("meta.json says what made the archive, and that it is not tamper-proof", () => {
  const started = new Date("2026-12-19T01:00:00.000Z");
  const now = new Date("2026-12-19T02:00:00.000Z");
  assert.deepEqual(exportMeta({ config, browser: "UA", started, now }), {
    lab: "hello",
    title: "Hello",
    disk: "ab".repeat(32),
    build: "b1",
    browser: "UA",
    sessionStarted: "2026-12-19T01:00:00.000Z",
    exported: "2026-12-19T02:00:00.000Z",
    note: LATER.exportNote,
  });
});

test("the page's files are the transcripts, checks.json and meta.json", () => {
  const meta = exportMeta({ config, browser: "UA", started: new Date(0), now: new Date(0) });
  const files = pageFiles({
    transcripts: [{ label: "seed@VM", text: "hi\n" }, { label: "victim", text: "" }],
    checks: { "01": { passed: true, at: "2026-12-19T00:00:00.000Z" } },
    meta,
  });
  assert.deepEqual(files.map((f) => f.path), ["transcripts/01-seed@vm.txt", "transcripts/02-victim.txt", "checks.json", "meta.json"]);
  assert.deepEqual(JSON.parse(files[2].data), { "01": { passed: true, at: "2026-12-19T00:00:00.000Z" } });
  assert.deepEqual(JSON.parse(files[3].data), meta);
});
