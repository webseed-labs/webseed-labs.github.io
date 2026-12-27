import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { erofsFiles, fileReader, filesRead } from "../disk/erofs.ts";
import { ROOT } from "../src/paths.ts";

// test/fixtures/erofs/make.sh made tiny.erofs with the disk's mkfs.erofs, as pack.sh's trace mode makes trace.erofs.
const IMAGE = join(ROOT, "test", "fixtures", "erofs", "tiny.erofs");
const CONTENT: Record<string, string> = {
  "a/b/big.bin": "b".repeat(10000),
  "a/hello.txt": "hello\n",
  "many/zz-last": "last\n",
  "x/attr": "attr\n",
  "x/owned": "owned\n",
};

function files() {
  const r = fileReader(IMAGE);
  try {
    return erofsFiles(r.read);
  } finally {
    r.close();
  }
}

test("an uncompressed EROFS image's regular files with data, in path order, and where their data is", () => {
  const image = readFileSync(IMAGE);
  const list = files();
  // Not the empty files, the symlink or the second name of a hard link; the entries
  // of many/ take several directory blocks, and x/owned needs the extended inode.
  assert.deepEqual(
    list.map((f) => f.path),
    Object.keys(CONTENT),
  );
  for (const f of list) assert.equal(image.subarray(f.start, f.end).toString(), CONTENT[f.path], f.path);
});

test("the files a run of reads touched, in the order it first touched them", () => {
  const list = files();
  const at = (p: string) => list.find((f) => f.path === p)!.start;
  const order = filesRead(list, [
    [0, 4096], // the superblock's block: no file's
    [at("x/attr"), 8192], // two files' blocks, in the order they lie
    [at("a/b/big.bin") + 8192, 512], // a file's last block
    [at("x/owned"), 4096], // again: listed once
    [at("a/hello.txt"), 8192], // a new file and one already listed
  ]);
  assert.deepEqual(order, ["x/attr", "x/owned", "a/b/big.bin", "a/hello.txt"]);
});

test("an image the parser does not know is refused", () => {
  assert.throws(() => erofsFiles(() => new Uint8Array(128)), /not an EROFS image/);
});
