import { test } from "node:test";
import assert from "node:assert/strict";
import { HINT_LINES, HINT_MAX_BYTES, TIMEOUT_HINT, capBytes, checkCommand, checkHint, cleanText } from "../src/lab/check.ts";

test("checkCommand runs the check's script with bash", () => {
  assert.deepEqual(checkCommand("03"), ["bash", ["/opt/seed/lab/checks/03.sh"]]);
});

test("checkCommand refuses ids that are not two digits", () => {
  for (const id of ["3", "003", "../x", "0a", ""]) assert.throws(() => checkCommand(id), /bad check id/);
});

test("cleanText removes escape sequences and control characters", () => {
  assert.equal(cleanText("\x1b[31mred\x1b[0m \x1b]0;title\x07ok\x00\x07\r\nnext"), "red ok\nnext");
});

test("cleanText keeps tabs and newlines, and turns a lone CR into a newline", () => {
  assert.equal(cleanText("a\tb\nc\rd"), "a\tb\nc\nd");
});

test("capBytes never splits a UTF-8 character", () => {
  assert.equal(capBytes("aé", 2), "a");
  assert.equal(capBytes("aé", 3), "aé");
  assert.equal(capBytes("€€", 4), "€");
  assert.equal(capBytes("short", 100), "short");
});

test("checkHint keeps the first 20 lines of stdout then stderr, trimmed", () => {
  const out = Array.from({ length: 30 }, (_, i) => `line ${i + 1}`).join("\n");
  const hint = checkHint(out, "");
  assert.equal(hint.split("\n").length, HINT_LINES);
  assert.match(hint, /^line 1\n/);
  assert.match(hint, /line 20$/);
  assert.equal(checkHint("a\n", "b\n"), "a\nb");
});

test("checkHint caps the hint's bytes", () => {
  const hint = checkHint("x".repeat(10_000), "");
  assert.equal(new TextEncoder().encode(hint).length, HINT_MAX_BYTES);
});

test("the timeout hint names the limit", () => {
  assert.equal(TIMEOUT_HINT, "The check did not finish within 30 s.");
});
