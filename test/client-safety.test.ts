import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../src/paths.ts";

// Guest output is untrusted (Global Constraints): the client never builds HTML from strings.
test("the client never writes HTML from strings or evaluates code", () => {
  const dir = join(ROOT, "site", "client");
  const files = readdirSync(dir).filter((f) => f.endsWith(".ts"));
  assert.ok(files.length > 0);
  for (const f of files) {
    const src = readFileSync(join(dir, f), "utf8");
    assert.doesNotMatch(src, /\.innerHTML\b|\.outerHTML\b|insertAdjacentHTML|document\.write|\beval\(|new Function\(/, f);
  }
});

test("only help.ts parses HTML, and only the build's help file (not guest output)", () => {
  const dir = join(ROOT, "site", "client");
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".ts") && f !== "help.ts")) {
    assert.doesNotMatch(readFileSync(join(dir, f), "utf8"), /DOMParser|parseFromString|createContextualFragment/, f);
  }
});

test("every client message lives in messages.ts, or messages-later.ts for code loaded on first use", () => {
  const dir = join(ROOT, "site", "client");
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".ts") && f !== "messages.ts" && f !== "messages-later.ts")) {
    const src = readFileSync(join(dir, f), "utf8");
    // A sentence in a string literal: a capital letter, words, and a full stop or question mark before the quote.
    assert.doesNotMatch(src, /["'`][A-Z][a-z]+ [^"'`\n]{10,}[.?]["'`]/, `${f} has a sentence outside messages.ts`);
  }
});
