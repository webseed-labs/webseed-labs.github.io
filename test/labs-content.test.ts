import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LABS_DIR, loadLabs } from "../src/lab/load.ts";

test("every lab in labs/ meets the package contract", async () => {
  const labs = await loadLabs();
  for (const lab of labs) {
    const intro = lab.files.find((f) => f.path === "intro.md");
    assert.ok(intro && intro.data.length > 0, `${lab.manifest.id}: intro.md is empty`);
  }
});

test("the CSRF and XSS labs read their request logs with the same code", () => {
  const block = (lab: string, file: string) => {
    const text = readFileSync(join(LABS_DIR, lab, "lib", file), "utf8");
    const found = text.match(/^# --- The request log\..*?^# --- End of the request log\. ---$/ms);
    assert.ok(found, `${lab}: no request-log block in lib/${file}`);
    return found[0];
  };
  assert.equal(block("csrf", "csrf.py"), block("xss", "xss.py"));
});
