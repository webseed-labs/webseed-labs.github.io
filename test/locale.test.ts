import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { LABS_DIR, loadLabs, type Lab } from "../src/lab/load.ts";
import { translateLine } from "../src/lab/hint.ts";
import { checkTexts, hasLang, localeProblems, localize } from "../src/lab/locale.ts";
import { renderInstructions } from "../site/instructions.ts";
import { renderHelp } from "../site/help.ts";

const labs = await loadLabs(LABS_DIR);
const ids = (html: string) => [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
const enc = (s: string) => new TextEncoder().encode(s);
const text = (lab: Lab, path: string) => new TextDecoder().decode(lab.files.find((f) => f.path === path)!.data);
/** The lab with its file at `path` replaced. */
const withFile = (lab: Lab, path: string, data: string): Lab => ({ ...lab, files: lab.files.map((f) => (f.path === path ? { path, data: enc(data) } : f)) });

test("every lab has a Chinese translation that keeps its English file's code, structure and links", () => {
  for (const lab of labs) {
    assert.ok(hasLang(lab, "zh"), `${lab.manifest.id} has zh/`);
    assert.deepEqual(localeProblems(lab, "zh").errors, [], lab.manifest.id);
  }
});

test("a lab in Chinese has the Chinese words and text, and the English programs", () => {
  for (const lab of labs) {
    const zh = localize(lab, "zh");
    const id = lab.manifest.id;
    assert.notEqual(zh.manifest.title, lab.manifest.title, id);
    assert.match(zh.manifest.title, /[一-鿿]/, id);
    assert.deepEqual(zh.manifest.tasks.map((t) => [t.id, t.check]), lab.manifest.tasks.map((t) => [t.id, t.check]), id);
    assert.deepEqual(zh.manifest.vm, lab.manifest.vm, id);
    assert.deepEqual(zh.files.map((f) => f.path).sort(), lab.files.filter((f) => !f.path.startsWith("zh/")).map((f) => f.path).sort(), id);
    for (const f of zh.files.filter((f) => /^(setup\.sh|checks\/|lib\/|files\/)/.test(f.path))) assert.equal(text(zh, f.path), text(lab, f.path), `${id}/${f.path}`);
  }
});

test("a lab's Chinese page has its English page's anchors, so a link to a step or a heading works in both", () => {
  for (const lab of labs) {
    const en = ids(renderInstructions(lab));
    const zh = ids(renderInstructions(localize(lab, "zh"), undefined, undefined, { lang: "zh", en: lab }));
    assert.deepEqual(zh, en, lab.manifest.id);
  }
});

test("a lab's Chinese help renders, with the same parts as its English help", () => {
  for (const lab of labs.filter((l) => l.files.some((f) => f.path.startsWith("help/")))) {
    const en = renderHelp(lab)!;
    const zh = renderHelp(localize(lab, "zh"), "zh")!;
    assert.deepEqual(Object.keys(zh), Object.keys(en), lab.manifest.id);
    for (const t of Object.keys(en)) assert.equal(zh[t].hints.length, en[t].hints.length, `${lab.manifest.id} task ${t}`);
  }
});

test("each Check message translated is one a script of the lab prints", () => {
  for (const lab of labs) {
    const scripts = lab.files.filter((f) => /^(checks|lib)\//.test(f.path)).map((f) => text(lab, f.path)).join("\n");
    for (const [en] of checkTexts(lab, "zh")) assert.ok(scripts.includes(en), `${lab.manifest.id}: ${en}`);
  }
});

test("every message of a lab's Python Checks shows in Chinese, however many strings the script joins it from", () => {
  const english: string[] = [];
  let read = 0;
  for (const lab of labs) {
    const out = execFileSync("python3", ["-I", join(import.meta.dirname, "check-messages.py"), lab.dir], { encoding: "utf8" });
    for (const [script, line, text] of JSON.parse(out) as [string, number, string][]) {
      read++;
      if (translateLine(text, checkTexts(lab, "zh")) === text) english.push(`${lab.manifest.id}/${script}:${line}: ${text}`);
    }
  }
  assert.ok(read > 100, `the scan found ${read} messages`);
  assert.deepEqual(english, []);
});

test("a translation that changes a command, drops a heading, or adds a placeholder is refused", () => {
  const lab = labs.find((l) => l.manifest.id === "secret-key-encryption")!;
  const task = lab.files.find((f) => /^zh\/tasks\/.*\.md$/.test(f.path) && /```/.test(new TextDecoder().decode(f.data)))!.path;
  const md = text(lab, task);
  const changed = withFile(lab, task, md.replace(/```(\w*)\n([^\n]*)/, (_m, lang, line) => `\`\`\`${lang}\n${line} --changed`));
  assert.match(localeProblems(changed, "zh").errors.join("\n"), /code/);
  const learn = text(lab, "zh/learn.md");
  assert.match(learn, /^### /m);
  const dropped = withFile(lab, "zh/learn.md", learn.replace(/^### .*$/m, ""));
  assert.match(localeProblems(dropped, "zh").errors.join("\n"), /heading/);
  const pairs = checkTexts(lab, "zh");
  if (pairs.length) {
    const extra = withFile(lab, "zh/checks.json", JSON.stringify([[pairs[0][0], `${pairs[0][1]} $INVENTED`], ...pairs.slice(1)]));
    assert.match(localeProblems(extra, "zh").errors.join("\n"), /\$INVENTED/);
  }
});
