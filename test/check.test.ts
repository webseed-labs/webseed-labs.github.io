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

test("cleanText removes the other escapes a terminal takes: character sets, keypad and cursor modes, resets, device strings", () => {
  assert.equal(cleanText("\x1b[1mbold\x1b(B\x1b[m end"), "bold end", "tput sgr0");
  assert.equal(cleanText("a\x1b=b\x1b>c\x1b7d\x1b8e\x1bcf\x1b#8g\x1bMh"), "abcdefgh");
  assert.equal(cleanText("a\x1bP+q544e\x1b\\b\x1b_note\x1b\\c\x1b]8;;http://x/\x1b\\d"), "abcd");
  // Cut off by the transcript's limit, or never ended (a binary file on the terminal): only the escape itself goes.
  assert.equal(cleanText("a\x1bPnot ended\nnext line"), "anot ended\nnext line");
  assert.equal(cleanText("end\x1b[3"), "end");
  assert.equal(cleanText("end\x1b"), "end");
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
  assert.equal(TIMEOUT_HINT, "The check did not finish within 45 s.");
});
