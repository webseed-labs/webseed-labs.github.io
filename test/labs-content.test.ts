import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isGuided, LABS_DIR, loadLabs } from "../src/lab/load.ts";
import { type HelpParts, renderHelp } from "../site/help.ts";

/** The labs piloting hints and answers (hints and answers spec, decision 3). */
const HELP_PILOT = ["secret-key-encryption", "buffer-overflow-arm64", "arp-cache-poisoning", "xss"];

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

test("a hint that tells the student to run setup.sh again gives a command that works: with sudo, in the seed@VM tab", async () => {
  const bad: string[] = [];
  for (const lab of await loadLabs()) {
    for (const f of lab.files.filter((f) => /^(checks|lib|zh\/checks\.json)/.test(f.path))) {
      new TextDecoder().decode(f.data).split("\n").forEach((line, i) => {
        if (/^[^#]*bash \/opt\/seed\/lab\/setup\.sh/.test(line) && !/seed@VM.*sudo bash \/opt\/seed\/lab\/setup\.sh/.test(line)) bad.push(`${lab.manifest.id}/${f.path}:${i + 1}`);
      });
    }
  }
  assert.deepEqual(bad, []);
});

test("every lab is guided: a Concepts step and a goal for every task", async () => {
  for (const lab of await loadLabs()) assert.ok(isGuided(lab), `${lab.manifest.id} has a Concepts step (learn.md)`);
});

test("every guided lab teaches before its tasks: one figure, key terms and a self-check", async () => {
  const labs = await loadLabs();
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

test("the pilot labs have hints and answers for every task, each answer with steps and an outcome", async () => {
  const labs = await loadLabs();
  for (const id of HELP_PILOT) {
    const lab = labs.find((l) => l.manifest.id === id);
    assert.ok(lab, `${id} is in labs/`);
    const help = renderHelp(lab);
    assert.ok(help, `${id} has help`);
    assert.deepEqual(Object.keys(help).sort(), lab.manifest.tasks.map((t) => t.id).sort(), `${id}: help for every task`);
    for (const t of lab.manifest.tasks) {
      const parts: HelpParts = help[t.id];
      assert.ok(parts.hints.length >= 1, `${id} task ${t.id}: at least one hint`);
      // A hint names no command block (it cannot give the answer away); the build already refuses code in a hint.
      for (const h of parts.hints) assert.doesNotMatch(h, /class="cmd"|class="code"/, `${id} task ${t.id}: a hint holds no code block`);
      // The answer has steps (a command block, a file, or a numbered list) and tells the student what to look for.
      assert.match(parts.answer, /class="cmd"|class="code"|<ol/, `${id} task ${t.id}: the answer has steps`);
      assert.match(parts.answer, /<strong>What you should see:<\/strong>/, `${id} task ${t.id}: the answer says what you should see`);
    }
  }
});
