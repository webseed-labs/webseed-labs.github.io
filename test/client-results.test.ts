import { test } from "node:test";
import assert from "node:assert/strict";
import { HINT_KEPT, clearResults, dropResult, loadResults, resultsKey, saveResult } from "../site/client/results.ts";

function memory() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

test("results are kept per lab, as passed and time", () => {
  const s = memory();
  saveResult(s, "hello", "01", { passed: false, at: "2026-12-19T01:00:00.000Z" });
  saveResult(s, "hello", "01", { passed: true, at: "2026-12-19T02:00:00.000Z" });
  saveResult(s, "other", "03", { passed: true, at: "2026-12-19T03:00:00.000Z" });
  assert.deepEqual(loadResults(s, "hello"), { "01": { passed: true, at: "2026-12-19T02:00:00.000Z" } });
  assert.equal(resultsKey("hello"), "webseed:hello:checks");
  clearResults(s, "hello");
  assert.deepEqual(loadResults(s, "hello"), {});
  assert.equal(Object.keys(loadResults(s, "other")).length, 1);
});

test("only well-formed entries are read back", () => {
  const s = memory();
  s.setItem(
    resultsKey("x"),
    '{"__proto__":{"passed":true,"at":"2026-12-19T00:00:00Z"},"1":{"passed":true,"at":"2026-12-19T00:00:00Z"},"02":{"passed":"yes","at":"x"},"03":{"passed":true,"at":"not a date"},"04":{"passed":false,"at":"2026-12-19T00:00:00Z"}}',
  );
  const r = loadResults(s, "x");
  assert.deepEqual(Object.keys(r), ["04"]);
  assert.equal(Object.getPrototypeOf(r), Object.prototype);
  s.setItem(resultsKey("y"), "not json");
  assert.deepEqual(loadResults(s, "y"), {});
});

test("saveResult refuses a bad task id", () => {
  assert.throws(() => saveResult(memory(), "x", "__proto__", { passed: true, at: "2026-12-19T00:00:00Z" }), /bad task id/);
});

test("refused storage loses the results quietly, without throwing", () => {
  const refused = () => {
    throw new Error("SecurityError: access is denied for this document");
  };
  const s = { getItem: refused, setItem: refused, removeItem: refused };
  assert.deepEqual(saveResult(s, "x", "01", { passed: true, at: "2026-12-19T00:00:00Z" }), { "01": { passed: true, at: "2026-12-19T00:00:00Z" } });
  assert.deepEqual(loadResults(s, "x"), {});
  clearResults(s, "x");
});

test("a result keeps what the Check said, cut to HINT_KEPT characters", () => {
  const s = memory();
  saveResult(s, "x", "01", { passed: false, at: "2026-12-19T00:00:00Z", hint: "No key file yet." });
  saveResult(s, "x", "02", { passed: false, at: "2026-12-19T00:00:00Z", hint: "y".repeat(HINT_KEPT + 50) });
  saveResult(s, "x", "03", { passed: true, at: "2026-12-19T00:00:00Z", hint: "" });
  const r = loadResults(s, "x");
  assert.equal(r["01"]!.hint, "No key file yet.");
  assert.equal(r["02"]!.hint!.length, HINT_KEPT);
  assert.deepEqual(r["03"], { passed: true, at: "2026-12-19T00:00:00Z" });
  // A hint that is not text is dropped; the result stays.
  s.setItem(resultsKey("y"), '{"01":{"passed":true,"at":"2026-12-19T00:00:00Z","hint":{"html":"<b>"}}}');
  assert.deepEqual(loadResults(s, "y"), { "01": { passed: true, at: "2026-12-19T00:00:00Z" } });
});

test("a task marked done is kept as passed and marked, and unmarking forgets only it", () => {
  const store = memory();
  saveResult(store, "lab", "01", { passed: false, at: "2026-12-25T01:00:00.000Z", hint: "Not yet." });
  saveResult(store, "lab", "02", { passed: true, at: "2026-12-25T02:00:00.000Z", marked: true });
  assert.deepEqual(loadResults(store, "lab")["02"], { passed: true, at: "2026-12-25T02:00:00.000Z", marked: true });
  // A mark on a failed result is not one this page wrote: it is dropped.
  store.setItem(resultsKey("lab"), JSON.stringify({ ...JSON.parse(store.getItem(resultsKey("lab"))!), "03": { passed: false, at: "2026-12-25T03:00:00.000Z", marked: true } }));
  assert.deepEqual(loadResults(store, "lab")["03"], { passed: false, at: "2026-12-25T03:00:00.000Z" });
  dropResult(store, "lab", "02");
  assert.deepEqual(Object.keys(loadResults(store, "lab")).sort(), ["01", "03"]);
});
