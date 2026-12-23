import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isGuided, LABS_DIR, loadLabs } from "../src/lab/load.ts";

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

/** The labs with a Concepts step (guided instructions spec 5); each pilot task adds its lab. */
const GUIDED = ["secret-key-encryption", "buffer-overflow-arm64", "arp-cache-poisoning", "xss"];

test("every guided lab teaches before its tasks: one figure, key terms and a self-check", async () => {
  const labs = await loadLabs();
  for (const id of GUIDED) assert.ok(labs.some((l) => l.manifest.id === id && isGuided(l)), `${id} is guided`);
  for (const lab of labs.filter(isGuided)) {
    const id = lab.manifest.id;
    const text = (path: string) => new TextDecoder().decode(lab.files.find((f) => f.path === path)!.data);
    const learn = text("learn.md");
    assert.equal((learn.match(/^!\[[^\]]+\]\(figures\/[a-z0-9-]+\.svg "[^"]+"\)$/gm) ?? []).length, 1, `${id}: one figure, with alt text and a caption`);
    const questions = (learn.match(/^```question$/gm) ?? []).length;
    assert.ok(questions >= 3 && questions <= 5, `${id}: 3 to 5 self-check questions (has ${questions})`);
    const terms = (learn.split(/^### Key terms$/m)[1]?.split(/^### /m)[0].match(/^- \*\*[^*]+\*\*: /gm) ?? []).length;
    assert.ok(terms >= 4 && terms <= 8, `${id}: 4 to 8 key terms (has ${terms})`);
    assert.match(learn, /^### Check yourself$/m, `${id}: a Check yourself section`);
    const words = learn.split(/\s+/).filter(Boolean).length;
    assert.ok(words >= 600 && words <= 1000, `${id}: learn.md is 600 to 1000 words (has ${words})`);
    for (const t of lab.manifest.tasks.filter((t) => t.check)) {
      const file = lab.files.find((f) => f.path.startsWith(`tasks/${t.id}-`))!;
      assert.match(new TextDecoder().decode(file.data), /^> \*\*Check:\*\* /m, `${id}: task ${t.id} says what its Check does`);
    }
    for (const f of lab.files.filter((f) => /^tasks\/.*\.md$/.test(f.path))) {
      assert.doesNotMatch(new TextDecoder().decode(f.data), /^#{2,4} Questions\s*$/m, `${id}/${f.path}: report questions go in a > **Questions:** callout`);
    }
  }
});
