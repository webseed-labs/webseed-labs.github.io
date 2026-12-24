import { test } from "node:test";
import assert from "node:assert/strict";
import { keyedSplit, SPLIT_HEAD, splitKey, storedSplit } from "../site/client/split.ts";

test("the divider's place is kept per layout, for every lab", () => {
  assert.equal(splitKey("x"), "webseed:split-x");
  assert.equal(splitKey("y"), "webseed:split-y");
});

test("a stored place is a percentage strictly between 0 and 100, else none", () => {
  assert.equal(storedSplit("37.5"), 37.5);
  for (const v of [null, "", "0", "100", "-5", "abc", "50%", "Infinity"]) assert.equal(storedSplit(v), null, String(v));
});

test("side by side, Left and Right move the divider; stacked, Up and Down do", () => {
  assert.equal(keyedSplit("ArrowLeft", "x", 40, false), 38);
  assert.equal(keyedSplit("ArrowRight", "x", 40, false), 42);
  assert.equal(keyedSplit("ArrowUp", "y", 40, false), 38);
  assert.equal(keyedSplit("ArrowDown", "y", 40, false), 42);
  assert.equal(keyedSplit("ArrowUp", "x", 40, false), null);
  assert.equal(keyedSplit("ArrowLeft", "y", 40, false), null);
  assert.equal(keyedSplit("a", "x", 40, false), null);
});

test("Shift moves the divider further, Home and End to either end, never past them", () => {
  assert.equal(keyedSplit("ArrowRight", "x", 40, true), 50);
  assert.equal(keyedSplit("Home", "y", 40, false), 0);
  assert.equal(keyedSplit("End", "x", 40, false), 100);
  assert.equal(keyedSplit("ArrowLeft", "x", 1, true), 0);
  assert.equal(keyedSplit("ArrowRight", "x", 99, true), 100);
});

test("the head script applies the stored places before the page is drawn, and ignores anything else", () => {
  const set: Record<string, string> = {};
  const stored: Record<string, string> = { "webseed:split-x": "33.3", "webseed:split-y": "50%;color:red" };
  const localStorage = { getItem: (k: string) => stored[k] ?? null };
  const document = { documentElement: { style: { setProperty: (k: string, v: string) => (set[k] = v) } } };
  new Function("localStorage", "document", SPLIT_HEAD)(localStorage, document);
  assert.deepEqual(set, { "--split-x": "33.3%" });
});

test("the head script does nothing when the browser blocks site data", () => {
  const localStorage = { getItem: () => { throw new Error("SecurityError"); } };
  assert.doesNotThrow(() => new Function("localStorage", "document", SPLIT_HEAD)(localStorage, {}));
});
