import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { loadLab, type Lab } from "../src/lab/load.ts";
import { ROOT } from "../src/paths.ts";
import { answerSteps, parseHelp, renderHelp } from "../site/help.ts";

const F = "lab/help/01.md";
const fixture = (id: string) => loadLab(join(ROOT, "test", "fixtures", "labs", id));
/** The lab with help/<id>.md's text replaced. */
const withHelp = (lab: Lab, id: string, text: string): Lab => ({
  ...lab,
  files: lab.files.map((f) => (f.path === `help/${id}.md` ? { ...f, data: new TextEncoder().encode(text) } : f)),
});

test("a help file is Hint 1, an optional Hint 2, then the Answer", () => {
  assert.deepEqual(parseHelp("### Hint 1\n\nLook at *it*.\n\n### Answer\n\nDo it.\n", F), { hints: ["Look at *it*."], answer: "Do it." });
  assert.deepEqual(parseHelp("### Hint 1\nA\n### Hint 2\nB\n### Answer\nC\n", F).hints, ["A", "B"]);
  assert.match(parseHelp("### Hint 1\nA\n### Answer\nC\n\n#### Steps\nD\n", F).answer, /^C\n\n#### Steps\nD$/);
});

test("any other shape fails, naming the file", () => {
  const bad: [string, RegExp][] = [
    ["Intro.\n\n### Hint 1\nA\n### Answer\nB\n", /^Error: lab\/help\/01\.md: a help file starts with ### Hint 1/],
    ["### Hint 1\nA\n", /its parts are Hint 1: a help file has ### Hint 1/],
    ["### Answer\nB\n", /its parts are Answer: /],
    ["### Hint 2\nA\n### Hint 1\nB\n### Answer\nC\n", /its parts are Hint 2, Hint 1, Answer: /],
    ["### Hint 1\nA\n### Answer\nB\n### Answer\nC\n", /its parts are Hint 1, Answer, Answer: /],
    ["### Hint 1\nA\n### Hint 2\nB\n### Hint 3\nC\n### Answer\nD\n", /"### Hint 3": a help file's headings are/],
    ["## Hint 1\nA\n### Answer\nB\n", /"## Hint 1": a help file's headings are/],
    ["### Hint 1\n\n### Answer\nB\n", /### Hint 1 is empty/],
    ["### Hint 1\nA\n### Answer\n", /### Answer is empty/],
    ["### Hint 1\n```\n$ ls\n```\n### Answer\nB\n", /### Hint 1 holds a code block/],
    ["### Hint 1\nA\n### Hint 2\n- a\n\n  ```\n  ls\n  ```\n### Answer\nB\n", /### Hint 2 holds a code block/],
  ];
  for (const [src, re] of bad) assert.throws(() => parseHelp(src, F), re, src);
});

test("a lab's help renders with its command and file blocks, and gives its steps for the VM tests", async () => {
  const lab = await fixture("guided");
  const help = renderHelp(lab)!;
  assert.deepEqual(Object.keys(help), ["01", "02"]);
  assert.deepEqual(help["01"].hints, ["<p>The file is somewhere in <code>~/lab</code>. Which command lists a directory?</p>\n", "<p>List <code>~/lab</code>, then make an empty file called <code>found</code> there.</p>\n"]);
  assert.match(help["01"].answer, /<div class="cmd"><pre><code><span class="c"><span class="p" aria-hidden="true">\$ <\/span>touch ~\/lab\/found<\/span><\/code><\/pre><\/div>/);
  assert.match(help["01"].answer, /<div class="code file" data-file="note\.txt"><pre><code class="language-text">Found it\.\n<\/code><\/pre><\/div>/);
  assert.match(help["01"].answer, /<p><strong>What you should see:<\/strong>/);
  assert.equal(help["02"].hints.length, 1);
  assert.deepEqual(answerSteps(lab, "01"), { files: [{ name: "note.txt", text: "Found it.\n" }], commands: ["touch ~/lab/found"] });
  assert.equal(renderHelp(await fixture("hello")), null);
});

test("an answer's file names are checked and unique in the lab; firefox blocks need a browser", async () => {
  const lab = await fixture("guided");
  const help = (text: string) => () => renderHelp(withHelp(lab, "02", text));
  assert.throws(help("### Hint 1\nA\n### Answer\n```text file=note.txt\nx\n```\n"), /^Error: guided\/help\/02\.md: a file named note\.txt is in another answer too/);
  assert.throws(help("### Hint 1\nA\n### Answer\n```text file=../x\nx\n```\n"), /^Error: guided\/help\/02\.md: file=\.\.\/x: a file's name is letters, digits/);
  assert.throws(help("### Hint 1\nA\n### Answer\n```text file=.hidden\nx\n```\n"), /file=\.hidden: a file's name/);
  assert.throws(help("### Hint 1\nA\n### Answer\n```html firefox\n<b>\n```\n"), /firefox blocks are for web labs: this lab has no browser/);
  assert.throws(help("### Hint 1\nA\n### Answer\n```question\nQ\n---\nA\n```\n"), /a help file has no question blocks/);
  assert.throws(help("### Hint 1\nA `file=x`\n### Answer\nB\n\n#### Steps\n\n### Not a part\n"), /"### Not a part": a help file's headings are/);
  const browser = renderHelp(await fixture("browser"))!;
  assert.match(browser["01"].answer, /<div class="code firefox"><pre><code class="language-text">hello from the answer\n<\/code><\/pre><\/div>/);
});
