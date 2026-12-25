import { test } from "node:test";
import assert from "node:assert/strict";
import { clearHelp, helpKey, loadLevels, saveLevel } from "../site/client/help-store.ts";

function memory() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

test("levels are kept per lab, under webseed:<id>:help", () => {
  const s = memory();
  saveLevel(s, "hello", "01", 1);
  saveLevel(s, "hello", "01", 3);
  saveLevel(s, "hello", "02", 1);
  saveLevel(s, "other", "01", 2);
  assert.equal(helpKey("hello"), "webseed:hello:help");
  assert.deepEqual(loadLevels(s, "hello"), { "01": 3, "02": 1 });
  clearHelp(s, "hello");
  assert.deepEqual(loadLevels(s, "hello"), {});
  assert.deepEqual(loadLevels(s, "other"), { "01": 2 });
});

test("only well-formed levels are read back", () => {
  const s = memory();
  s.setItem(helpKey("x"), '{"__proto__":{"a":9},"1":2,"02":0,"03":-1,"04":1.5,"05":99,"06":"3","07":3}');
  const r = loadLevels(s, "x");
  assert.deepEqual(r, { "07": 3 });
  assert.equal(Object.getPrototypeOf(r), Object.prototype);
  s.setItem(helpKey("y"), "not json");
  assert.deepEqual(loadLevels(s, "y"), {});
  s.setItem(helpKey("z"), "[1,2]");
  assert.deepEqual(loadLevels(s, "z"), {});
});

test("saveLevel refuses a bad task id, and a refused store loses the level quietly", () => {
  const s = memory();
  saveLevel(s, "x", "1", 1);
  saveLevel(s, "x", "task", 1);
  assert.deepEqual(loadLevels(s, "x"), {});
  const refused = { getItem: () => null, setItem: () => { throw new Error("blocked"); } };
  assert.doesNotThrow(() => saveLevel(refused, "x", "01", 1));
  assert.doesNotThrow(() => clearHelp({ removeItem: () => { throw new Error("blocked"); } }, "x"));
});
