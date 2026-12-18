import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT, OUT, diskPath } from "../src/paths.ts";

test("ROOT is the repository root", () => {
  assert.ok(existsSync(join(ROOT, "package.json")));
  assert.equal(OUT, join(ROOT, "out"));
});

test("diskPath() defaults to out/disk/seed.erofs and honours WEBSEED_DISK", () => {
  const saved = process.env.WEBSEED_DISK;
  try {
    delete process.env.WEBSEED_DISK;
    assert.equal(diskPath(), join(OUT, "disk", "seed.erofs"));
    process.env.WEBSEED_DISK = "/elsewhere/seed.erofs";
    assert.equal(diskPath(), "/elsewhere/seed.erofs");
  } finally {
    if (saved === undefined) delete process.env.WEBSEED_DISK;
    else process.env.WEBSEED_DISK = saved;
  }
});
