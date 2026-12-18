import { test } from "node:test";
import assert from "node:assert/strict";
import { loadLabs } from "../src/lab/load.ts";

test("every lab in labs/ meets the package contract", async () => {
  const labs = await loadLabs();
  for (const lab of labs) {
    const intro = lab.files.find((f) => f.path === "intro.md");
    assert.ok(intro && intro.data.length > 0, `${lab.manifest.id}: intro.md is empty`);
  }
});
