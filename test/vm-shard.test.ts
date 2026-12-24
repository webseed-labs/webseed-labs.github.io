import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { SECONDS, shard, vmTestFiles } from "../scripts/vm-shard.ts";

const N = 6;

test("vmTestFiles lists test/vm's test files", () => {
  assert.deepEqual(vmTestFiles(), readdirSync("test/vm").filter((f) => f.endsWith(".test.ts")).sort());
});

test("the shards split every VM test file between them, each file once", () => {
  const files = vmTestFiles();
  const all = Array.from({ length: N }, (_, i) => shard(files, N, i + 1));
  for (const s of all) assert.ok(s.length > 0, "a shard with no files");
  assert.deepEqual(all.flat().sort(), files);
});

test("a test file the table does not know still runs, in some shard", () => {
  const files = [...vmTestFiles(), "lab-new.test.ts"].sort();
  assert.equal(Array.from({ length: N }, (_, i) => shard(files, N, i + 1)).flat().filter((f) => f === "lab-new.test.ts").length, 1);
});

test("the shards are balanced by the measured times: none takes over 4/3 of the best split", () => {
  const files = vmTestFiles();
  const cost = (s: string[]) => s.reduce((sum, f) => sum + (SECONDS[f] ?? 0), 0);
  const total = cost(files);
  const worst = Math.max(...Array.from({ length: N }, (_, i) => cost(shard(files, N, i + 1))));
  const best = Math.max(total / N, ...files.map((f) => SECONDS[f] ?? 0));
  assert.ok(worst <= (best * 4) / 3, `the heaviest shard takes ${worst} s; the best split, at least ${best} s`);
});

test("every file the table names exists, so the table follows renames", () => {
  const files = new Set(vmTestFiles());
  for (const f of Object.keys(SECONDS)) assert.ok(files.has(f), `scripts/vm-shard.ts names ${f}, which test/vm does not have`);
});

test("shard refuses a shard number outside 1 to N", () => {
  for (const i of [0, N + 1, 1.5]) assert.throws(() => shard(vmTestFiles(), N, i), /shard/);
});
