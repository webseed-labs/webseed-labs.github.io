import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadLab } from "../src/lab/load.ts";
import { ROOT } from "../src/paths.ts";
import { prebuiltStamp } from "../src/vm/lab.ts";

let dir: string;
let saved: string | undefined;
before(() => {
  dir = mkdtempSync(join(tmpdir(), "webseed-stamp-"));
  writeFileSync(join(dir, "seed.erofs"), "not really a disk");
  saved = process.env.WEBSEED_DISK;
  process.env.WEBSEED_DISK = join(dir, "seed.erofs");
});
after(() => {
  if (saved === undefined) delete process.env.WEBSEED_DISK;
  else process.env.WEBSEED_DISK = saved;
  rmSync(dir, { recursive: true, force: true });
});

const meta = (sha256: string) => writeFileSync(join(dir, "disk.json"), JSON.stringify({ sha256 }));

test("the prebuilt stamp follows disk.json's sha256, not the disk file's time", async () => {
  const lab = await loadLab(join(ROOT, "test/fixtures/labs/hello"));
  meta("a".repeat(64));
  const first = prebuiltStamp(lab);
  utimesSync(join(dir, "seed.erofs"), new Date(), new Date(Date.now() + 60_000));
  assert.equal(prebuiltStamp(lab), first, "touching the disk must not change the stamp");
  meta("b".repeat(64));
  assert.notEqual(prebuiltStamp(lab), first, "a new disk build must change the stamp");
});

test("without disk.json the stamp falls back to the disk's size and time", async () => {
  const lab = await loadLab(join(ROOT, "test/fixtures/labs/hello"));
  rmSync(join(dir, "disk.json"), { force: true });
  const first = prebuiltStamp(lab);
  writeFileSync(join(dir, "seed.erofs"), "a different disk");
  assert.notEqual(prebuiltStamp(lab), first);
});
