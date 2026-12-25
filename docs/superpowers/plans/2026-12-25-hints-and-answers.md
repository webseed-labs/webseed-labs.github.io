# Hints and Answers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every task of the four pilot labs gets one or two hints and a full answer, revealed in order on the lab page, with the answer's commands, files and payloads one click away from the lab machine.

**Architecture:** Help lives in `labs/<id>/help/NN.md`. The build validates and renders it with the lab Markdown into `labs/<id>/help-<hash>.json`, named in the page's configuration. Each task gets a hidden "Stuck?" row. A small bootstrap in `boot.ts` shows the rows and imports `site/client/help.ts` (a lazy chunk) on the first click, or at once when the student revealed something before. `commands.ts` decorates every code block in an answer: Copy, plus Paste in terminal, Save to the lab, or Copy for Firefox. Export's archive code moves to a lazy chunk to make room in the page-code budget.

**Tech Stack:** TypeScript (Node 26 type stripping), marked 18, esbuild, plain DOM client, node:test, playwright-core with Chrome, unkernel VM tests.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-12-25-webseed-hints-and-answers-design.md` (all of it).
- Help file shape: exactly `### Hint 1`, optional `### Hint 2`, `### Answer`, in that order, non-empty, nothing before the first; `####`+ inside parts; no fenced or indented code block in a hint.
- File block name: `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`; unique across a lab's help; saved only to `~/lab/answers/<name>` as `seed`.
- `firefox` blocks only in labs with `vm.browser`; `file=`/`firefox` only in answers.
- A lab has help for every task or for none.
- localStorage key `webseed:<lab-id>:help`, value `{ "<task id>": <level> }`; level 1..hints = hints shown, hints+1 = answer shown. Reset lab clears it.
- The client never builds HTML from strings, except `help.ts` parsing the build's help file with `DOMParser` (the safety test enforces both).
- Every client-visible string lives in `site/client/messages.ts`.
- Page-code budget: web lab pages ≤ 155,000 B gzip-9 (CI measures ~1.2 KB more than local); help JSON and lazy chunks are not page code.
- Reference solutions (`solutions/`, private repo) are read for content, never copied in bulk, never committed to WebSeed.
- Commands: `node_modules/.bin/tsc -p . --noEmit`, `node_modules/.bin/tsc -p site/client --noEmit`, `node --test test/*.test.ts`; builds, Chrome and VM tests run unsandboxed.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

---

### Task 1: Help files at build time

**Files:**
- Modify: `src/lab/load.ts` (accept `help/`, rules)
- Modify: `site/markdown.ts` (session parser export; answer code blocks; `help` option; `files` result)
- Create: `site/help.ts` (`parseHelp`, `renderHelp`, `answerSteps`)
- Modify: `site/build.ts`, `site/render.ts` (`labConfig`), `site/client/config.ts` (`help?`), `site/instructions.ts` (row), `site/client/messages.ts` (`MSG.help`)
- Create: `test/fixtures/labs/guided/help/01.md`, `02.md`; `test/fixtures/labs/browser/help/01.md`
- Test: `test/help.test.ts` (new), `test/load.test.ts`, `test/markdown.test.ts`, `test/render.test.ts`

**Interfaces:**
- Produces: `parseHelp(src: string, file: string): { hints: string[]; answer: string }` (Markdown); `renderHelp(lab: Lab): Record<string, { hints: string[]; answer: string }> | null` (HTML); `answerSteps(lab: Lab, task: string): { files: { name: string; text: string }[]; commands: string[] }` (for VM tests: the answer's file blocks and the commands of its command blocks, in order); `sessionCommands(text: string, lang: string): string[] | null` in markdown.ts; `PageConfig.help?: string`; row markup `<div class="help" data-help="NN" hidden><div class="help-body"></div><p class="help-status" role="status"></p><button type="button" class="help-next">Stuck? Show a hint</button></div>`.
- Answer code block markup: `<div class="code file" data-file="NAME"><pre><code class="language-X">…</code></pre></div>`, `<div class="code firefox">…</div>`, `<div class="code">…</div>` (other code in answers); command blocks stay `<div class="cmd">`.

- [ ] **Step 1: Failing tests.** `test/help.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { loadLab } from "../src/lab/load.ts";
import { ROOT } from "../src/paths.ts";
import { answerSteps, parseHelp, renderHelp } from "../site/help.ts";

const F = "lab/help/01.md";

test("a help file is Hint 1, an optional Hint 2, then the Answer", () => {
  assert.deepEqual(parseHelp("### Hint 1\n\nLook at *it*.\n\n### Answer\n\nDo it.\n", F), { hints: ["Look at *it*."], answer: "Do it." });
  assert.deepEqual(parseHelp("### Hint 1\nA\n### Hint 2\nB\n### Answer\nC\n\n#### Steps\nD\n", F).hints, ["A", "B"]);
  assert.match(parseHelp("### Hint 1\nA\n### Answer\nC\n\n#### Steps\nD\n", F).answer, /#### Steps\nD$/);
});

test("any other shape fails, naming the file", () => {
  const bad: [string, RegExp][] = [
    ["Intro.\n\n### Hint 1\nA\n### Answer\nB\n", /^Error: lab\/help\/01\.md: a help file starts with ### Hint 1/],
    ["### Hint 1\nA\n", /its parts are Hint 1: a help file has/],
    ["### Answer\nB\n", /its parts are Answer/],
    ["### Hint 2\nA\n### Hint 1\nB\n### Answer\nC\n", /its parts are Hint 2, Hint 1, Answer/],
    ["### Hint 1\nA\n### Hint 2\nB\n### Hint 3\nC\n### Answer\nD\n", /"### Hint 3": a help file's headings are/],
    ["## Hint 1\nA\n### Answer\nB\n", /"## Hint 1": a help file's headings are/],
    ["### Hint 1\n\n### Answer\nB\n", /### Hint 1 is empty/],
    ["### Hint 1\nA\n### Answer\n", /### Answer is empty/],
    ["### Hint 1\n```\n$ ls\n```\n### Answer\nB\n", /### Hint 1 holds a code block/],
    ["### Hint 1\n- a\n\n      indented code\n### Answer\nB\n", /### Hint 1 holds a code block/],
  ];
  for (const [src, re] of bad) assert.throws(() => parseHelp(src, F), re, src);
});

test("the guided fixture's help renders, with its command and file blocks, and its steps for VM tests", async () => {
  const lab = await loadLab(join(ROOT, "test/fixtures/labs/guided"));
  const help = renderHelp(lab)!;
  assert.deepEqual(Object.keys(help), ["01", "02"]);
  assert.equal(help["01"].hints.length, 2);
  assert.match(help["01"].answer, /<div class="cmd"><pre><code><span class="c"><span class="p" aria-hidden="true">\$ <\/span>touch ~\/lab\/found<\/span>/);
  assert.match(help["01"].answer, /<div class="code file" data-file="note\.txt"><pre><code class="language-text">Found it\.\n<\/code><\/pre><\/div>/);
  assert.deepEqual(answerSteps(lab, "01"), { files: [{ name: "note.txt", text: "Found it.\n" }], commands: ["touch ~/lab/found"] });
  assert.equal(renderHelp(await loadLab(join(ROOT, "test/fixtures/labs/hello"))), null);
});

test("file names are checked and unique in a lab; firefox blocks need a browser", async () => {
  const lab = await loadLab(join(ROOT, "test/fixtures/labs/guided"));
  const withHelp = (id: string, text: string) => ({ ...lab, files: lab.files.map((f) => (f.path === `help/${id}.md` ? { ...f, data: new TextEncoder().encode(text) } : f)) });
  assert.throws(() => renderHelp(withHelp("02", "### Hint 1\nA\n### Answer\n```text file=note.txt\nx\n```\n")), /^Error: guided\/help\/02\.md: a file named note\.txt is in another answer too/);
  assert.throws(() => renderHelp(withHelp("02", "### Hint 1\nA\n### Answer\n```text file=../x\nx\n```\n")), /file=\.\.\/x: a file's name is letters, digits/);
  assert.throws(() => renderHelp(withHelp("02", "### Hint 1\nA\n### Answer\n```html firefox\n<b>\n```\n")), /firefox blocks are for web labs/);
  assert.throws(() => renderHelp(withHelp("02", "### Hint 1\nA\n### Answer\n```question\nQ\n---\nA\n```\n")), /a help file has no question blocks/);
});
```

Add to `test/load.test.ts`:

```ts
test("help/ holds NN.md for the lab's tasks, for every task or none", async () => {
  // Uses the guided fixture copied to a temporary directory: drop help/02.md, then add help/09.md.
  const dir = copyFixture("guided"); // the file's existing helper that copies a fixture lab, or mkdtemp + cpSync
  rmSync(join(dir, "help/02.md"));
  await assert.rejects(loadLab(dir), /task 02 needs help\/02\.md: a lab has help for every task or for none/);
  writeFileSync(join(dir, "help/02.md"), "### Hint 1\nA\n### Answer\nB\n");
  writeFileSync(join(dir, "help/09.md"), "### Hint 1\nA\n### Answer\nB\n");
  await assert.rejects(loadLab(dir), /help\/09\.md: help\/ holds NN\.md for the lab's tasks only/);
});
```

(Read `test/load.test.ts` first and reuse how it builds temporary labs; the lab directory's basename must equal the lab id `guided`.)

Add to `test/markdown.test.ts`:

```ts
test("file= and firefox belong on code blocks in an answer only", () => {
  assert.throws(() => render("```c file=a.c\nx\n```\n"), /file= belongs on a code block in an answer/);
  assert.throws(() => render("```html firefox\nx\n```\n"), /firefox belongs on a code block in an answer/);
});

test("in an answer every code block is wrapped for its buttons", () => {
  const answer = (src: string, browser = false) => labMarkdown(src, ctx(), { file: "lab/help/01.md", minHeading: 4, help: { part: "answer", browser } });
  assert.equal(answer("```c file=task7.c\nint x;\n```\n").html, '<div class="code file" data-file="task7.c"><pre><code class="language-c">int x;\n</code></pre></div>\n');
  assert.deepEqual(answer("```c file=task7.c\nint x;\n```\n").files, ["task7.c"]);
  assert.equal(answer("```html firefox\n<b>\n```\n", true).html, '<div class="code firefox"><pre><code class="language-html">&lt;b&gt;\n</code></pre></div>\n');
  assert.equal(answer("```\nplain\n```\n").html, '<div class="code"><pre><code>plain\n</code></pre></div>\n');
  assert.match(answer("```\n$ ls\n```\n").html, /^<div class="cmd">/);
  assert.throws(() => answer("```console file=a.sh\n$ ls\n```\n"), /a command block is not a file/);
});

test("sessionCommands gives a command block's commands, continuations joined", () => {
  assert.deepEqual(sessionCommands("$ cd ~/lab  // go\n$ ls \\\n  -l\nout\n", ""), ["cd ~/lab", "ls \\\n  -l"]);
  assert.deepEqual(sessionCommands("$ python3 -c '\n> print(1)\n> '\n", ""), ["python3 -c '\nprint(1)\n'"]);
  assert.deepEqual(sessionCommands("# whoami\n", "console"), ["whoami"]);
  assert.equal(sessionCommands("int x;\n", "c"), null);
});
```

Add to `test/render.test.ts` (guided page test): the row is in each task before its Check box, hidden; the config names the help file; `hello` has neither:

```ts
  assert.match(article, /<p>Find the file in <code>~\/lab<\/code>, then make <code>~\/lab\/found<\/code>\.<\/p>\n[\s\S]*<div class="help" data-help="01" hidden><div class="help-body"><\/div><p class="help-status" role="status"><\/p><button type="button" class="help-next">Stuck\? Show a hint<\/button><\/div>\n<div class="check" data-check="01">/);
  assert.equal(article.match(/class="help"/g)?.length, 2);
```

and in the lab page test (hello): `assert.doesNotMatch(html, /class="help"|"help":/)`. Config: `labConfig(lab, { ...urls, help: "/labs/guided/help-1.json" }).help === "/labs/guided/help-1.json"`, and absent when not given.

Fixture `test/fixtures/labs/guided/help/01.md`:

````markdown
### Hint 1

The file is somewhere in `~/lab`. Which command lists a directory?

### Hint 2

List `~/lab`, then make an empty file called `found` there.

### Answer

1. Make the file:

   ```
   $ touch ~/lab/found
   ```

2. Keep a note of it:

   ```text file=note.txt
   Found it.
   ```

**What you should see:** `ls ~/lab` lists `found`, and Check task 1 passes.

**Questions:** The file is called `found`.
````

`help/02.md`:

````markdown
### Hint 1

`cat` prints a file.

### Answer

```
$ cat ~/lab/found
```

**What you should see:** nothing: `found` is empty.
````

`test/fixtures/labs/browser/help/01.md`:

````markdown
### Hint 1

The page is open in Firefox.

### Answer

Paste this into the page's search box:

```text firefox
hello from the answer
```

**What you should see:** the search box shows the text.
````

- [ ] **Step 2: Run them, see them fail.** `node --test test/help.test.ts test/load.test.ts test/markdown.test.ts test/render.test.ts` — fails: no `site/help.ts`, `help/` refused by the loader.

- [ ] **Step 3: `src/lab/load.ts`.** Add `"help"` to `TOP_DIRS`; after the figures loop:

```ts
  // Hints and answers (hints and answers spec 3.1): help/NN.md, for every task or for none.
  const help = files.filter((f) => f.path.startsWith("help/"));
  for (const f of help) {
    const m = /^help\/([0-9]{2})\.md$/.exec(f.path);
    if (!m || !manifest.tasks.some((t) => t.id === m[1])) problems.push(`${f.path}: help/ holds NN.md for the lab's tasks only`);
  }
  if (help.length > 0) {
    for (const t of manifest.tasks) if (!find(`help/${t.id}.md`)) problems.push(`task ${t.id} needs help/${t.id}.md: a lab has help for every task or for none`);
  }
```

- [ ] **Step 4: `site/markdown.ts`.** Refactor `session()` onto a line parser and export the commands:

```ts
/** One line of a shell session: a command (with its prompt and note), its continuation, or output. */
type SessionLine = { kind: "c"; prompt: string; text: string; note: string } | { kind: "more"; prompt: string; text: string } | { kind: "o"; text: string };

function sessionLines(text: string, prompt: RegExp): SessionLine[] {
  let more = false;
  let command = false;
  return text.split("\n").map((line): SessionLine => {
    if (more) {
      more = line.endsWith("\\");
      return { kind: "more", prompt: "", text: line };
    }
    if (command && MORE_PROMPT.test(line)) {
      const rest = line.slice(2);
      more = rest.endsWith("\\");
      return { kind: "more", prompt: "> ", text: rest };
    }
    const p = prompt.exec(line);
    command = p !== null;
    if (!p) return { kind: "o", text: line };
    const rest = line.slice(p[0].length);
    const note = COMMAND_NOTE.exec(rest);
    const typed = note ? rest.slice(0, note.index) : rest;
    more = typed.endsWith("\\");
    return { kind: "c", prompt: p[0], text: typed, note: note ? note[0] : "" };
  });
}

/** The prompt that makes a code block a shell session, or null: see SESSION_PROMPT. */
function sessionPrompt(text: string, lang: string): RegExp | null {
  if (lang === "console") return SESSION_PROMPT.console;
  if (!lang && SESSION_PROMPT.plain.test(text.trimStart())) return SESSION_PROMPT.plain;
  return null;
}

/** A command block's commands, each with its continuation lines (as Copy gives them); null if the block is not one. */
export function sessionCommands(text: string, lang: string): string[] | null {
  const prompt = sessionPrompt(text, lang);
  if (!prompt) return null;
  const out: string[] = [];
  for (const l of sessionLines(text, prompt)) {
    if (l.kind === "c") out.push(l.text);
    else if (l.kind === "more" && out.length) out[out.length - 1] += `\n${l.text}`;
  }
  return out;
}

function session(text: string, prompt: RegExp): string {
  const lines = sessionLines(text, prompt).map((l) => {
    if (l.kind === "o") return l.text ? `<span class="o">${esc(l.text)}</span>` : "";
    const p = l.prompt ? `<span class="p" aria-hidden="true">${esc(l.prompt)}</span>` : "";
    const note = l.kind === "c" && l.note ? `<span class="n">${esc(l.note)}</span>` : "";
    return `<span class="c">${p}${esc(l.text)}${note}</span>`;
  });
  return `<div class="cmd"><pre><code>${lines.join("\n")}</code></pre></div>\n`;
}
```

(Keep `session`'s doc comment. The existing markdown tests must still pass unchanged: the output is identical.)

Options and result: `o: { file; minHeading?; check?; step?; help?: { part: "hint" | "answer"; browser: boolean } }`, result adds `files: string[]` (file block names, in order). Constants:

```ts
/** A file an answer saves to ~/lab/answers/ (hints and answers spec 3.3). */
const FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
```

The `code` renderer becomes:

```ts
      code(token) {
        // marked keeps the whole info string: its first word is the language, then file=<name> or firefox.
        const words = (token.lang ?? "").split(/\s+/).filter(Boolean);
        const lang = words[0] ?? "";
        const fileWord = words.find((w) => w.startsWith("file="));
        const firefox = words.includes("firefox");
        if ((fileWord || firefox) && o.help?.part !== "answer") fail(`${fileWord ? "file=" : "firefox"} belongs on a code block in an answer (help/NN.md)`);
        if (lang === "question") {
          if (o.help) fail("a help file has no question blocks");
          return question(token.text);
        }
        const prompt = sessionPrompt(token.text, lang);
        if (prompt) {
          if (fileWord || firefox) fail("a command block is not a file or a payload: give those their own block");
          return session(token.text, prompt);
        }
        if (o.help?.part !== "answer") return false;
        const shown = lang && lang !== "firefox" && !lang.startsWith("file=") ? lang : "";
        const code = `<pre><code${shown ? ` class="language-${esc(shown)}"` : ""}>${esc(token.text)}\n</code></pre>`;
        if (fileWord) {
          const name = fileWord.slice("file=".length);
          if (!FILE_NAME.test(name)) fail(`${fileWord}: a file's name is letters, digits, dots, hyphens and underscores, up to 64, not starting with a dot`);
          files.push(name);
          return `<div class="code file" data-file="${name}">${code}</div>\n`;
        }
        if (firefox) {
          if (!o.help.browser) fail("firefox blocks are for web labs: this lab has no browser");
          return `<div class="code firefox">${code}</div>\n`;
        }
        return `<div class="code">${code}</div>\n`;
      },
```

(`const files: string[] = [];` beside `sections`; return `{ html, checkNote, sections, files }`.)

- [ ] **Step 5: `site/help.ts`.**

```ts
// A lab's hints and answers (hints and answers spec): help/NN.md, one per task. The build checks
// each file's shape, renders its parts with the lab Markdown and writes them as one JSON file,
// which the page fetches when a student first asks for a hint (spec 4.1).
import { Marked, type Token, type Tokens } from "marked";
import { isGuided, type Lab } from "../src/lab/load.ts";
import { labMarkdown, sessionCommands, type LabMarkdownContext } from "./markdown.ts";

/** A task's help: its hints, then its answer (Markdown from parseHelp, HTML from renderHelp). */
export interface HelpParts {
  hints: string[];
  answer: string;
}

const PARTS = new Set(["Hint 1", "Hint 2", "Answer"]);
const SHAPES = new Set(["Hint 1,Answer", "Hint 1,Hint 2,Answer"]);
const decode = (data: Uint8Array) => new TextDecoder().decode(data);

/** A help file's parts, as Markdown; throws, naming `file`, on any shape but spec 3.2's. */
export function parseHelp(src: string, file: string): HelpParts {
  const fail = (what: string): never => {
    throw new Error(`${file}: ${what}`);
  };
  const m = new Marked({ gfm: true });
  const parts: { name: string; tokens: Token[] }[] = [];
  for (const t of m.lexer(src)) {
    if (t.type === "heading" && (t as Tokens.Heading).depth <= 3) {
      const h = t as Tokens.Heading;
      if (h.depth !== 3 || !PARTS.has(h.text.trim())) fail(`"${h.raw.trim()}": a help file's headings are ### Hint 1, ### Hint 2 (optional) and ### Answer`);
      parts.push({ name: h.text.trim(), tokens: [] });
    } else if (parts.length === 0) {
      if (t.type !== "space") fail("a help file starts with ### Hint 1");
    } else parts[parts.length - 1].tokens.push(t);
  }
  const names = parts.map((p) => p.name);
  if (!SHAPES.has(names.join(","))) fail(`its parts are ${names.join(", ") || "none"}: a help file has ### Hint 1, ### Hint 2 (optional), then ### Answer`);
  const text = (p: { tokens: Token[] }) => p.tokens.map((t) => t.raw).join("").trim();
  for (const p of parts) {
    if (!text(p)) fail(`### ${p.name} is empty`);
    if (p.name === "Answer") continue;
    let code = false;
    m.walkTokens(p.tokens, (t) => {
      if (t.type === "code") code = true;
    });
    if (code) fail(`### ${p.name} holds a code block: a hint names a command in inline code at most, so it cannot turn into the answer`);
  }
  return { hints: parts.slice(0, -1).map(text), answer: text(parts[parts.length - 1]) };
}

/** Each task's help as HTML, by task id; null for a lab without help (src/lab/load.ts: every task or none). */
export function renderHelp(lab: Lab): Record<string, HelpParts> | null {
  const m = lab.manifest;
  if (!lab.files.some((f) => f.path.startsWith("help/"))) return null;
  const ctx: LabMarkdownContext = { labId: m.id, guided: isGuided(lab), figures: new Map(), used: new Set() };
  const names = new Set<string>();
  const out: Record<string, HelpParts> = {};
  for (const t of m.tasks) {
    const path = `help/${t.id}.md`;
    const file = `${m.id}/${path}`;
    const src = parseHelp(decode(lab.files.find((f) => f.path === path)!.data), file);
    const md = (text: string, part: "hint" | "answer") => labMarkdown(text, ctx, { file, minHeading: 4, help: { part, browser: m.vm.browser } });
    const answer = md(src.answer, "answer");
    for (const n of answer.files) {
      if (names.has(n)) throw new Error(`${file}: a file named ${n} is in another answer too`);
      names.add(n);
    }
    out[t.id] = { hints: src.hints.map((h) => md(h, "hint").html), answer: answer.html };
  }
  return out;
}

/** What a student would send to the machine from a task's answer: its files, and its commands in order (VM tests). */
export function answerSteps(lab: Lab, task: string): { files: { name: string; text: string }[]; commands: string[] } {
  const path = `help/${task}.md`;
  const f = lab.files.find((x) => x.path === path);
  if (!f) throw new Error(`${lab.manifest.id}: no ${path}`);
  const { answer } = parseHelp(decode(f.data), `${lab.manifest.id}/${path}`);
  const files: { name: string; text: string }[] = [];
  const commands: string[] = [];
  const m = new Marked({ gfm: true });
  m.walkTokens(m.lexer(answer), (t) => {
    if (t.type !== "code") return;
    const c = t as Tokens.Code;
    const words = (c.lang ?? "").split(/\s+/).filter(Boolean);
    const file = words.find((w) => w.startsWith("file="));
    if (file) files.push({ name: file.slice("file=".length), text: `${c.text}\n` });
    else commands.push(...(sessionCommands(c.text, words[0] ?? "") ?? []));
  });
  return { files, commands };
}
```

- [ ] **Step 6: build, config, page.**
  - `site/client/config.ts` `PageConfig`: `/** URL of the lab's hints and answers (help-<hash>.json), for labs with help only. */ help?: string;`
  - `site/render.ts` `labConfig`: `urls` gains `help?: string`; `const { wlandWasm, help, ...rest } = urls;` and `...(help ? { help } : {})`.
  - `site/build.ts`: import `renderHelp`; after the bundles loop:

```ts
  // Each lab's hints and answers, fetched by its page when asked (hints and answers spec 4.1).
  const helps = new Map<string, string>();
  for (const lab of labs) {
    const help = renderHelp(lab);
    if (help) {
      const json = JSON.stringify(help);
      helps.set(lab.manifest.id, emit(out, `labs/${lab.manifest.id}/help-${hash(json)}.json`, json));
    }
  }
```

  add `...helps.values()` to the `buildId` hash list, pass `help: helps.get(id)` in `labConfig`'s urls, and add `help?: string` to `SiteManifest["labs"]` entries (`pages[id] = { page, bundle, ...(helps.has(id) ? { help: helps.get(id) } : {}) }`).
  - `site/client/messages.ts`:

```ts
  /** Hints and answers (hints and answers spec 4.3). */
  help: {
    first: "Stuck? Show a hint",
    next: "Show another hint",
    answer: "Show the answer",
    hint: (n: number) => `Hint ${n}`,
    answerLabel: "Answer",
    confirm: "Tried the hints in the terminal? The answer gives the whole task away.",
    confirmYes: "Show the answer",
    confirmNo: "Keep trying",
    loading: "Loading the hints…",
    failed: "Could not load the hints. Check your connection, then try again.",
  },
```

  - `site/instructions.ts`: `const hasHelp = lab.files.some((f) => f.path.startsWith("help/"));` and per task:

```ts
    // Hints and answers: shown, and filled, by the page's code (site/client/help.ts).
    const help = hasHelp
      ? `<div class="help" data-help="${esc(t.id)}" hidden><div class="help-body"></div><p class="help-status" role="status"></p><button type="button" class="help-next">${esc(MSG.help.first)}</button></div>\n`
      : "";
```

  body becomes `goal + r.html + help + check`.

- [ ] **Step 7: Run the tests, then all.** `node --test test/help.test.ts test/load.test.ts test/markdown.test.ts test/render.test.ts` → pass; `node --test test/*.test.ts` and both typechecks → clean.

- [ ] **Step 8: Commit** `Help files: validated and rendered at build time, named in the page`.

### Task 2: The page: hints, answers, and sending them

**Files:**
- Create: `site/client/help-store.ts`, `site/client/help.ts`, `site/client/export-run.ts`
- Modify: `site/client/commands.ts`, `site/client/boot.ts`, `site/client/export.ts`, `site/client/messages.ts`, `site/style.css`
- Test: `test/client-help-store.test.ts` (new), `test/client-safety.test.ts`, `test/web/help.test.ts` (new), `test/web/browser.test.ts`

**Interfaces:**
- Consumes: Task 1's row markup, `PageConfig.help`, answer block markup.
- Produces: `Commands.start(doc): Commands` (never null now); `commands.add(root: ParentNode)`; `commands.enable(actions: Actions)` with `Actions = { paste: Paste; save: (name: string, text: string) => Promise<void>; firefox: () => void }`; `helpKey`, `loadLevels`, `saveLevel`, `clearHelp` in help-store.ts; `Help.start(o): Help` with `advance(row)`.

- [ ] **Step 1: help-store unit test** (`test/client-help-store.test.ts`): levels kept per lab under `webseed:<id>:help`; only `{ "NN": 1..9 }` entries read back (bad ids, zero, negatives, non-integers, non-objects dropped); `clearHelp` removes the key; refused storage loses levels quietly (same memory/refused pattern as `test/client-results.test.ts`).

- [ ] **Step 2: `site/client/help-store.ts`.**

```ts
// What a student has revealed of each task's help (hints and answers spec 4.3):
// localStorage "webseed:<lab-id>:help", { "<task id>": <level> }. Level 1 is hint 1, up to the
// number of hints; one more is the answer. Reset lab clears it.
const TASK_ID = /^[0-9]{2}$/;
/** More parts than any task has: a level above it is not one this page wrote. */
const MAX_LEVEL = 9;

export const helpKey = (labId: string) => `webseed:${labId}:help`;

export function loadLevels(store: Pick<Storage, "getItem">, labId: string): Record<string, number> {
  const out: Record<string, number> = {};
  let raw: unknown;
  try {
    raw = JSON.parse(store.getItem(helpKey(labId)) ?? "{}");
  } catch {
    return out;
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return out;
  for (const [id, level] of Object.entries(raw)) {
    if (TASK_ID.test(id) && Number.isInteger(level) && (level as number) > 0 && (level as number) <= MAX_LEVEL) out[id] = level as number;
  }
  return out;
}

export function saveLevel(store: Pick<Storage, "getItem" | "setItem">, labId: string, taskId: string, level: number): void {
  if (!TASK_ID.test(taskId)) return;
  try {
    store.setItem(helpKey(labId), JSON.stringify({ ...loadLevels(store, labId), [taskId]: level }));
  } catch {
    // Storage refused: the part shows, but the next visit starts again.
  }
}

export function clearHelp(store: Pick<Storage, "removeItem">, labId: string): void {
  try {
    store.removeItem(helpKey(labId));
  } catch {
    // Storage refused: nothing kept to clear.
  }
}
```

- [ ] **Step 3: `site/client/commands.ts`** generalised (read the current file first; keep `commandText`, `SAID_MS`, `#say` with per-button timers, `#copy`):
  - `static start(doc: Document): Commands` returns `new Commands(doc)` after `add(doc)`.
  - `add(root: ParentNode)`: for each `.cmd, .code` under `root` without a `:scope > .cmd-bar`, prepend a bar with `.said`, Copy, and by kind: `.cmd` → Paste in terminal; `.code.file` → Save to the lab; `.code.firefox` → Copy for Firefox. The last three start disabled unless the page is enabled (`#actions !== null`), and are kept in `#machine: HTMLButtonElement[]`.
  - `#text(block)`: `.cmd` → `commandText(block)`; else the `code` element's text without its final newline.
  - `enable(actions: Actions)` / `disable()` set `#actions` and the machine buttons.
  - Save: `const name = block.dataset.file ?? ""`; `await this.#actions?.save(name, text)` → `#say(button, said, MSG.commands.saved(name))`; on failure `#say(button, said, label, MSG.commands.saveFailed(reason))` (reason: the error's message, `cleanText`-ed to 300 characters).
  - Copy for Firefox: `await navigator.clipboard.writeText(text)` (on failure: select the code, say `copyFailed`, stop), then `this.#actions?.firefox()`, then `#say(button, said, MSG.commands.firefoxShort, MSG.commands.firefoxCopied)` with a 5 s moment (`SAID_MS * 2.5`; give `#say` an optional `ms`).
  - messages: `save: "Save to the lab"`, `saved: (name) => \`Saved to ~/lab/answers/${name}\``, `saveFailed: (why) => \`Could not save: ${why}\``, `firefox: "Copy for Firefox"`, `firefoxShort: "Copied: Ctrl+V in Firefox"`, `firefoxCopied: "Copied. Paste it in Firefox with Ctrl+V (⌘V on a Mac)."`.

- [ ] **Step 4: `site/client/help.ts`.**

```ts
// Hints and answers (hints and answers spec 4.3), loaded when a student first asks (boot.ts).
// Each task's row shows its parts in order: the hints, then, after a question, the answer. The
// parts are the build's HTML (site/help.ts renders them from the lab's own Markdown), fetched
// from this site, never guest output: the one place the page parses HTML.
import type { Commands } from "./commands.ts";
import { loadLevels, saveLevel } from "./help-store.ts";
import { MSG } from "./messages.ts";

interface Parts {
  hints: string[];
  answer: string;
}

export interface HelpOptions {
  doc: Document;
  url: string;
  labId: string;
  store: Pick<Storage, "getItem" | "setItem">;
  commands: Commands;
}

export class Help {
  #o: HelpOptions;
  #data: Promise<Record<string, Parts>> | null = null;

  static start(o: HelpOptions): Help {
    return new Help(o);
  }

  private constructor(o: HelpOptions) {
    this.#o = o;
    const levels = loadLevels(o.store, o.labId);
    for (const row of this.#rows()) {
      this.#button(row).addEventListener("click", () => void this.advance(row));
      const level = levels[row.dataset.help ?? ""];
      if (level) void this.#restore(row, level);
    }
  }

  /** The row's next part: a hint, or the question before the answer. */
  async advance(row: HTMLElement): Promise<void> {
    if (row.querySelector(".help-confirm")) return;
    const parts = await this.#parts(row);
    if (!parts) return;
    const level = this.#level(row) + 1;
    if (level > parts.hints.length + 1) return;
    if (level === parts.hints.length + 1) this.#confirm(row, parts);
    else this.#reveal(row, parts, level, true);
  }

  #rows(): HTMLElement[] {
    return [...this.#o.doc.querySelectorAll<HTMLElement>(".help[data-help]")];
  }

  #button(row: HTMLElement): HTMLButtonElement {
    return row.querySelector<HTMLButtonElement>(".help-next")!;
  }

  #level(row: HTMLElement): number {
    return Number(row.dataset.level ?? 0);
  }

  async #restore(row: HTMLElement, level: number): Promise<void> {
    const parts = await this.#parts(row);
    if (!parts) return;
    for (let n = this.#level(row) + 1; n <= Math.min(level, parts.hints.length + 1); n++) this.#reveal(row, parts, n, false);
  }

  /** The task's parts, fetched once for the whole page; null (and the row says why) if they cannot come. */
  async #parts(row: HTMLElement): Promise<Parts | null> {
    const status = row.querySelector(".help-status")!;
    status.textContent = MSG.help.loading;
    this.#data ??= fetch(this.#o.url).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<Record<string, Parts>>;
    });
    try {
      const parts = (await this.#data)[row.dataset.help ?? ""];
      status.textContent = "";
      return parts ?? null;
    } catch {
      this.#data = null;
      status.textContent = MSG.help.failed;
      return null;
    }
  }

  #reveal(row: HTMLElement, parts: Parts, level: number, focus: boolean): void {
    const doc = this.#o.doc;
    const id = row.dataset.help ?? "";
    const answer = level > parts.hints.length;
    const part = doc.createElement("section");
    part.className = `help-part ${answer ? "answer" : "hint"}`;
    const label = doc.createElement("p");
    label.className = "help-label";
    label.id = `help-${id}-${level}`;
    label.tabIndex = -1;
    label.textContent = answer ? MSG.help.answerLabel : MSG.help.hint(level);
    part.setAttribute("aria-labelledby", label.id);
    const body = new DOMParser().parseFromString(answer ? parts.answer : parts.hints[level - 1], "text/html").body;
    part.append(label, ...body.childNodes);
    row.querySelector(".help-body")!.append(part);
    this.#o.commands.add(part);
    row.dataset.level = String(level);
    saveLevel(this.#o.store, this.#o.labId, id, level);
    const button = this.#button(row);
    button.hidden = answer;
    button.textContent = level < parts.hints.length ? MSG.help.next : MSG.help.answer;
    if (focus) label.focus();
  }

  /** Asks, in place of the button, before the answer (spec 4.3). */
  #confirm(row: HTMLElement, parts: Parts): void {
    const doc = this.#o.doc;
    const button = this.#button(row);
    const box = doc.createElement("div");
    box.className = "help-confirm";
    const text = doc.createElement("p");
    text.tabIndex = -1;
    text.textContent = MSG.help.confirm;
    const yes = doc.createElement("button");
    yes.type = "button";
    yes.className = "yes";
    yes.textContent = MSG.help.confirmYes;
    const no = doc.createElement("button");
    no.type = "button";
    no.textContent = MSG.help.confirmNo;
    yes.addEventListener("click", () => {
      box.remove();
      this.#reveal(row, parts, parts.hints.length + 1, true);
    });
    no.addEventListener("click", () => {
      box.remove();
      button.hidden = false;
      button.focus();
    });
    box.append(text, yes, no);
    button.hidden = true;
    button.before(box);
    text.focus();
  }
}
```

- [ ] **Step 5: `boot.ts` wiring.**
  - `const commands = Commands.start(document);` (drop the `?.` on `commands` everywhere).
  - The bootstrap, after `commands`:

```ts
// Hints and answers: the rows show at once; their code and the hints load on the first click,
// or at once when the student revealed a part before (to show it again).
let help: Promise<import("./help.ts").Help> | null = null;
if (config.help) {
  const url = config.help;
  const load = () =>
    (help ??= import("./help.ts")
      .then(({ Help }) => Help.start({ doc: document, url, labId: config.id, store: pageStore, commands }))
      .catch((e: unknown) => {
        help = null;
        throw e;
      }));
  for (const row of document.querySelectorAll<HTMLElement>(".help[data-help]")) {
    row.hidden = false;
    const status = row.querySelector(".help-status")!;
    row.querySelector(".help-next")!.addEventListener("click", () => {
      // Once help.ts runs, its own listener answers the click.
      if (help) return;
      void load().then(
        (h) => h.advance(row),
        () => (status.textContent = MSG.help.failed),
      );
    });
  }
  if (Object.keys(loadLevels(pageStore, config.id)).length > 0) void load().catch(() => {});
}
```

  (The click listener registered here runs before help.ts's own for later clicks; `if (help) return` keeps it from advancing twice. On the first click `help` is null, so this listener loads and advances, and help.ts's listener, added during `Help.start`, is not yet attached to that click.)
  - Reset: `clear: () => { clearResults(pageStore, config.id); clearHelp(pageStore, config.id); }`.
  - Enabling, where `commands.enable` is called now:

```ts
  commands.enable({
    paste: (text) => t.paste(text),
    save: (name, text) => saveAnswer(vm, name, text),
    firefox: () => t.selectBrowser(),
  });
```

  with

```ts
/** Save to the lab (hints and answers spec 4.4): the file, as seed, under ~/lab/answers/ only. */
async function saveAnswer(vm: WorkerKernel, name: string, text: string): Promise<void> {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(name)) throw new Error(`bad file name ${JSON.stringify(name)}`);
  const r = await vm.exec("bash", ["-c", 'mkdir -p /home/seed/lab/answers && cat > "/home/seed/lab/answers/$1"', "save", name], { user: "seed", input: text });
  if (r.exitCode !== 0) throw new Error(cleanText(r.stderr || `exit ${r.exitCode}`, 300));
}
```

  (Read how `vm.exec` takes `input` in `site/client/archive.ts` and match it.)

- [ ] **Step 6: Export's archive code behind its button.** Move `buildArchive`/`exportScript`/`exportMeta`/`pageFiles`/`download` use into `site/client/export-run.ts`:

```ts
// Export's work (spec 8.6), loaded when the button is first pressed (site/client/export.ts), so
// every lab page does not load the archive code and the guest's script.
import exportScript from "../guest/export.sh";
import { cleanText } from "../../src/lab/check.ts";
import { ExportTooLarge, buildArchive } from "./archive.ts";
import type { ExportWiring } from "./export.ts";
import { exportMeta, exportName, pageFiles } from "./export-files.ts";
import { MSG } from "./messages.ts";

/** Builds the archive in the guest and offers it; null when done, else the text for the banner. */
export async function exportArchive(w: ExportWiring): Promise<string | null> {
  try {
    const now = new Date();
    const meta = exportMeta({ config: w.config, browser: navigator.userAgent, started: w.started, now });
    const files = pageFiles({ transcripts: w.transcripts(), checks: w.results(), meta });
    download(document, await buildArchive(w.vm, files, exportScript), exportName(w.config.id, now));
    return null;
  } catch (e) {
    return e instanceof ExportTooLarge ? MSG.exportTooLarge(e.detail) : MSG.exportFailed(cleanText(e instanceof Error ? e.message : String(e), 1000));
  }
}

export function download(doc: Document, bytes: Uint8Array, name: string): void {
  /* the current body of export.ts's download(), unchanged */
}
```

  In `export.ts` keep `ExportWiring`, `DONE_MS`, the twins, and the click handler, which becomes:

```ts
    let failure: string | null;
    try {
      failure = await (await import("./export-run.ts")).exportArchive(w);
    } catch (e) {
      // The code itself did not load.
      failure = MSG.exportFailed(cleanText(e instanceof Error ? e.message : String(e), 1000));
    }
    const exported = failure === null;
    if (failure !== null) w.ui.banner(failure, ...(w.gone() ? [{ label: MSG.restart, run: () => location.reload() }] : []));
```

  then the existing `finally` logic (label, DONE_MS, `button.disabled = w.gone()`). `export.ts` imports only types from `archive.ts` (`import type { GuestExec }`).

- [ ] **Step 7: Safety test.** In `test/client-safety.test.ts` add:

```ts
test("only the hints parse HTML: the build's help file, never guest output", () => {
  const dir = join(ROOT, "site", "client");
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".ts") && f !== "help.ts")) {
    assert.doesNotMatch(readFileSync(join(dir, f), "utf8"), /DOMParser|parseFromString|createContextualFragment/, f);
  }
});
```

- [ ] **Step 8: CSS** (`site/style.css`, after the `.cmd` rules):

```css
/* Hints and answers (hints and answers spec 4.5): a quiet row at the task's end; hints in the
   note colour, the answer framed; its code blocks have the command blocks' bar. */
.help { margin: 1.5rem 0 0; }
.help-status:empty { display: none; }
.help-status { margin: 0 0 0.5rem; color: var(--muted); }
.help-part { margin: 0 0 1rem; padding: 0.75rem 1rem; border-radius: var(--radius-lg); }
.help-part.hint { border: 1px solid var(--line); background: var(--note); color: var(--note-fg); }
.help-part.answer { border: var(--frame); }
.help-part > :last-child { margin-bottom: 0; }
.help-label { margin: 0 0 0.35rem; font: 600 0.8125rem/1.4 var(--font-ui); }
.help-label:focus { outline: none; }
.help-label:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.help-confirm { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; padding: 0.75rem 1rem; border: var(--frame); border-radius: var(--radius-lg); }
.help-confirm p { flex: 1 1 100%; margin: 0; }
.help-confirm p:focus { outline: none; }
.code { position: relative; margin: 0 0 1rem; border: 1px solid var(--line); border-radius: var(--radius-lg); background: var(--panel); }
.step .code pre { margin: 0; border: none; background: none; }
.code .cmd-bar button { padding: 0.15rem 0.65rem; font-size: 0.8125rem; }
@media print { .help { display: none; } }
```

  Give `.help-confirm .yes` the Check button's primary look: find the Check button's rule (`.check button`) and the styles' overrides (Cyberpunk/Steampunk exclude `.cmd-bar button`; add `.help-confirm .yes` where `.check button` is styled, and exclude `.code .cmd-bar button` where `.cmd-bar button` is excluded). Make `.cmd-bar .said` rules apply to `.code` too (they already do: same class).

- [ ] **Step 9: Web tests** (`test/web/help.test.ts`, fixture site; read `test/web/steps.test.ts` and `test/web/export.test.ts` for the patterns):
  1. "hints open in order; the answer asks first, and Keep trying closes the question" (disk refused): `#task-01` row visible; clicks give Hint 1 (focused label "Hint 1"), Hint 2, then the question (button hidden, focus on the sentence); Keep trying → question gone, button focused; again → Show the answer → answer section; button hidden; the answer's `.cmd` has Copy and a disabled Paste in terminal; `.code.file` has a disabled Save to the lab; `localStorage["webseed:guided:help"]` is `{"01":3}`.
  2. "the revealed parts come back after a reload; nothing loads until then" (disk refused): before any click no request for `help-*.json` was made; after revealing Hint 1 of task 02 and reloading, Hint 1 of task 02 shows without a click.
  3. "a failed fetch says so, and the button tries again": `page.route("**/help-*.json", r => r.abort())` → click → `.help-status` says `MSG.help.failed`; `page.unroute`; click → Hint 1.
  4. "an answer's commands paste into the terminal, its file saves to ~/lab/answers, and Reset lab forgets what was shown" (booted guided lab, timeout 240 s): set `{"01":3}` before load (addInitScript), `waitForReady`; the answer shows; Paste in terminal → `touch ~/lab/found` at the prompt; Enter; Save to the lab → `.said` says `MSG.commands.saved("note.txt")`; `typeLine(page, 0, "cat ~/lab/answers/note.txt; ls ~/lab/answers")` → `Found it.` and only `note.txt`; then accept the dialog and click Reset lab; after the reload, no `.help-part` and no `webseed:guided:help`.
  5. In `test/web/browser.test.ts`'s first-visit test, after Firefox's window maps: grant clipboard permissions, set `{"01":2}` and reload (or reveal via clicks: Hint 1, Show the answer, Show the answer), click Copy for Firefox → clipboard reads `hello from the answer`, `#tab-browser[aria-selected="true"]`.

- [ ] **Step 10: Run** both typechecks, `node --test test/*.test.ts`, build both sites, `node /tmp/claude-501/pagecode.mjs out/site` (xss total must drop below 152,000 B: Export's code moved out), then `node --test --test-concurrency=1 test/web/help.test.ts test/web/export.test.ts test/web/steps.test.ts test/web/browser.test.ts`.

- [ ] **Step 11: Commit** `Hints and answers on the lab page; Export's code loads on click`.

### Tasks 3–6: Pilot content (one task per lab)

One task each: **3** `secret-key-encryption` (reference: `solutions/crypto/`), **4** `buffer-overflow-arm64` (`solutions/bof/`), **5** `arp-cache-poisoning` (`solutions/arp/`), **6** `xss` (`solutions/xss/`).

**Files:**
- Create: `labs/<lab>/help/NN.md` for every task in `labs/<lab>/lab.json`
- Create: `test/vm/help-<lab>.test.ts`

**Interfaces:**
- Consumes: `answerSteps(lab, task)` (site/help.ts), `startLab`, `runCheck` (src/vm/lab.ts), `run`, `sh` (src/vm/boot.ts).

- [ ] **Step 1: Read** the lab's `lab.json`, `learn.md`, `intro.md`, every `tasks/*.md`, `checks/*.sh`, the lab's existing `test/vm/lab-<lab>.test.ts`, and its reference solution directory. Read `labs/README.md` and the spec's sections 3 and 5.
- [ ] **Step 2: Write `help/NN.md` for every task**, per spec 3.2/3.3/5:
  - Hint 1 a nudge; Hint 2 (optional) the approach in words; no code blocks in hints; no final values, payloads or keys in hints.
  - Answer: numbered steps with command blocks (prompt `$ ` for `seed@VM`; `console` with `# ` for root host terminals, and say which terminal), `file=<name>` blocks for files the student would write (a program, a script, a payload file), `firefox` blocks for payloads typed into Firefox (xss), then `**What you should see:**`, then `**Questions:**` with short answers to the task's report Questions when the task has any.
  - The commands the lab's machine really has; paths under `~/lab`; files saved by Save to the lab land in `~/lab/answers/`, so the steps use them from there (`cd ~/lab/answers`, or `~/lab/answers/task7.c`). File names unique across the lab.
  - Plain WebSeed voice: short sentences, no hype. Write it yourself from the solution; do not paste the private test harness.
- [ ] **Step 3: VM test `test/vm/help-<lab>.test.ts`**: boots the lab once (`startLab(await loadLab(join(LABS_DIR, "<lab>")))`); for each task whose answer runs without interaction, writes `answerSteps(...).files` to `/home/seed/lab/answers/<name>` as seed, runs `commands.join("\n")` as one bash script as seed (or in the named host with `ip netns exec <host> bash -c …` for root host steps), and asserts the task's Check passes (`runCheck(m, "NN")`) or, for a task without a Check, the outcome its "What you should see" names. List at the top of the file which tasks are verified by hand instead, and why (interactive: two terminals at once, Firefox, an editor).
- [ ] **Step 4: Check** `node --test test/render.test.ts test/help.test.ts` (the lab renders), then `node --test --test-concurrency=1 test/vm/help-<lab>.test.ts` (unsandboxed). Fix answers until it passes.
- [ ] **Step 5: Report** the files written, the VM test result, and which tasks were verified by hand. Do not commit (the controller commits after review).

### Task 7: Docs and the content rule

**Files:** `docs/superpowers/specs/2026-12-17-webseed-design.md` (8.2, 10), `docs/superpowers/specs/2026-12-23-webseed-guided-instructions-design.md` (4.1), `labs/README.md`, `PRODUCT.md`, `test/labs-content.test.ts`.

- [ ] **Step 1:** In `test/labs-content.test.ts` add: the four pilot labs have help (`renderHelp(lab) !== null`), and every answer of every lab with help holds `<strong>What you should see:</strong>`.
- [ ] **Step 2:** Docs per spec section 7: 8.2 "Stuck?" row + pointer; 10: help JSON fetched on demand, not page code; Export's archive code loads on click; guided spec 4.1: the help row's place (after the task's text, before the Check box); `labs/README.md`: `help/NN.md`, its shape, tone, file and Firefox blocks, and that help files are public; `PRODUCT.md`: self-study help (hints, then the answer), not assessment.
- [ ] **Step 3:** `node --test test/*.test.ts`; commit `Docs: hints and answers`.

### Task 8: Verify, merge, push

- [ ] Both typechecks; `node --test test/*.test.ts`; build both sites; page-code budget; full `node --test --test-concurrency=1 test/web/*.test.ts`; `node --test --test-concurrency=1 test/vm/help-*.test.ts`; headless screenshots of a task with hints and the answer open (Classic light and dark, one other style, 390×844).
- [ ] Commit the pilot content (`Hints and answers for the four pilot labs`), fast-forward `main`, push (approved), watch the deploy, update memory.
