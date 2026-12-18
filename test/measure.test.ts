import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { MEASUREMENTS_DIR, record } from "../src/measure.ts";

test("record merges entries into out/measurements/<name>.json", () => {
  const file = join(MEASUREMENTS_DIR, "unit-test.json");
  rmSync(file, { force: true });
  record("unit-test", "a", { ms: 1 });
  record("unit-test", "b", { ms: 2 });
  const data = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(data.a.ms, 1);
  assert.equal(data.b.ms, 2);
  assert.match(data.b.at, /^\d{4}-\d\d-\d\dT/);
  rmSync(file);
});
