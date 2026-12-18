import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { filesUnder } from "../src/vm/lab.ts";

function withDir(fn: (dir: string, outside: string) => void) {
  const root = mkdtempSync(join(tmpdir(), "webseed-filesunder-"));
  try {
    const dir = join(root, "out");
    const outside = join(root, "outside");
    mkdirSync(dir);
    mkdirSync(outside);
    writeFileSync(join(outside, "secret.txt"), "host file");
    fn(dir, outside);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("filesUnder returns nested regular files with posix paths", () => {
  withDir((dir) => {
    mkdirSync(join(dir, "a", "b"), { recursive: true });
    writeFileSync(join(dir, "top.bin"), Buffer.from([1, 2, 3]));
    writeFileSync(join(dir, "a", "b", "deep.txt"), "deep");
    const got = filesUnder(dir).sort((x, y) => x.path.localeCompare(y.path));
    assert.deepEqual(got.map((f) => f.path), ["a/b/deep.txt", "top.bin"]);
    assert.equal(Buffer.from(got[0].data).toString(), "deep");
    assert.deepEqual([...got[1].data], [1, 2, 3]);
  });
});

test("filesUnder rejects a symlink to a file outside the directory", () => {
  withDir((dir, outside) => {
    symlinkSync(join(outside, "secret.txt"), join(dir, "link.txt"));
    assert.throws(() => filesUnder(dir), /link\.txt/);
  });
});

test("filesUnder rejects a symlink to a directory", () => {
  withDir((dir, outside) => {
    mkdirSync(join(dir, "sub"));
    symlinkSync(outside, join(dir, "sub", "dirlink"));
    assert.throws(() => filesUnder(dir), /sub\/dirlink/);
  });
});
