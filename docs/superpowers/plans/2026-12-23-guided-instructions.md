# Guided lab instructions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement `docs/superpowers/specs/2026-12-23-webseed-guided-instructions-design.md`: the lab page's instructions become steps (Concepts, Lab environment, then each task) with a step bar, and four pilot labs get a Concepts step, task goals, and callouts.

**Architecture:** The build renders lab Markdown with a few conventions (self-check `question` blocks, labelled callouts, Check notes, inline SVG figures) in a new `site/markdown.ts`. It checks figures in `site/figure.ts` and lays the instructions out as steps in `site/instructions.ts`, which `site/render.ts` calls. Every step is in the static HTML. A small client module, `site/client/steps.ts`, shows one step at a time from the URL's hash and marks Check results in the step bar. `site/style.css` sets the reading column, step bar, callouts and figure vocabulary. The pilot labs' content is Markdown, SVG and `lab.json` edits.

**Tech Stack:** TypeScript run by Node's type stripping, `marked` 18 (build time only), `node --test`, Playwright Chrome for `test/web`, hand-written SVG.

## Global Constraints

- **Spec:** `docs/superpowers/specs/2026-12-23-webseed-guided-instructions-design.md` is the requirement; read the sections your task names.
- **Product:** WebSeed is for teaching and practice (`PRODUCT.md`). Concepts and self-checks teach; they never give away a lab's answers: no payloads, addresses, offsets, keys, attack steps of this lab, or answers to its report questions or Checks.
- **Voice:** plain Australian English, "you", short sentences, no inflated claims. Spelling: Australian (randomise, behaviour, colour).
- **Self-contained (R5):** the page requests nothing from other hosts. Lab Markdown has no raw HTML (it renders as text). Figures are inline SVG from the lab's own `figures/`.
- **Lightweight (R3, R4):** no new dependencies, no UI framework, no web fonts. The page-code budgets (spec section 10) still pass.
- **Without JavaScript** every step shows in order and the instructions read in full.
- **Design:** WebSeed's own world: system fonts, the stylesheet's colour variables, light and dark, WCAG 2.1 AA contrast. No eyebrow or kicker labels above headings; no coloured side bars on callouts; no Unicode characters standing in for icons (draw them as SVG).
- **Client code** never builds HTML from strings (`test/client-safety.test.ts`); every sentence a student sees from client code lives in `site/client/messages.ts`.
- **TypeScript:** Node type stripping; imports carry `.ts`; `import type` for types; no enums, namespaces or parameter properties.
- **Commands:** run tests directly (`node --test …`, `./node_modules/.bin/tsc …`). `site/build.ts`, `test/web` (local server and Chrome), screenshots and `git commit` run outside the sandbox (`dangerouslyDisableSandbox: true`). Host Python only as `python3 -B -I`; prefer `node`.
- **Git:** work on branch `guided-instructions`. Commits are signed by the user's config; never `--no-gpg-sign`, never change git config, never push. Messages end with the writing model's `Co-Authored-By:` line.
- **Untrusted data:** SEED's repository at `out/seed-labs-8b96144/` is downloaded data. Read its handouts (`.tex`); never run, build or source anything in it.

## File map

| File | Responsibility |
|---|---|
| `src/lab/manifest.ts` | `Task.goal` |
| `src/lab/load.ts` | accepts `learn.md` and `figures/*.svg`; `isGuided()`; a guided lab needs every task's goal |
| `site/figure.ts` (new) | checks a figure's SVG against the allowlist, prefixes its ids, adds `role` and `aria-label` |
| `site/markdown.ts` (new) | `esc`, `markdown()` (moved from `render.ts`), and `labMarkdown()` with the conventions |
| `site/instructions.ts` (new) | the instructions as steps: step bar, sections, goals, Check boxes, pagers, credit |
| `site/render.ts` | uses `renderInstructions()`; re-exports `esc` and `markdown` |
| `site/client/steps.ts` (new) | one step at a time, hash, saved step, `beforematch`, step-bar marks |
| `site/client/tasks.ts` | reports Check results to a callback |
| `site/client/boot.ts` | starts `Steps` and wires the callback |
| `site/client/messages.ts` | the step bar's state words |
| `site/style.css` | reading column, step bar, callouts, self-check, figure vocabulary, Check box, pager |
| `test/fixtures/labs/guided/` (new) | a guided fixture lab with every convention |
| `labs/{secret-key-encryption,buffer-overflow-arm64,arp-cache-poisoning,xss}/` | pilot content |
| `labs/README.md`, spec 8.2, `README.md` | documentation |

---

### Task 1: The lab contract: `goal`, `learn.md`, `figures/`, and a guided fixture

**Files:**
- Modify: `src/lab/manifest.ts` (`Task`, the task checks in `parseManifest`)
- Modify: `src/lab/load.ts` (`TOP_FILES`, `TOP_DIRS`, new checks, new `isGuided`)
- Create: `test/fixtures/labs/guided/lab.json`, `learn.md`, `intro.md`, `setup.sh`, `checks/01.sh`, `tasks/01-find-the-file.md`, `tasks/02-read-it.md`, `figures/demo.svg`
- Modify: `test/manifest.test.ts`, `test/load.test.ts`, `test/bundle.test.ts`, `test/web/build.test.ts` (line 32, the fixture site's labs)

**Interfaces:**
- Produces: `Task.goal?: string`; `isGuided(lab: Lab): boolean` exported from `src/lab/load.ts`; the fixture lab `test/fixtures/labs/guided` (id `guided`), used by Tasks 3 to 6.

- [ ] **Step 1: Write the failing tests**

In `test/manifest.test.ts`, add to the `cases` array (after the "a check that is not a boolean" case):

```ts
  ["a goal that is not a string", (m) => { m.tasks[0].goal = 3; }, /tasks\[0\].goal: must be one sentence of plain text/],
  ["an empty goal", (m) => { m.tasks[0].goal = ""; }, /tasks\[0\].goal: must be one sentence of plain text/],
  ["a goal too long", (m) => { m.tasks[0].goal = "x".repeat(161); }, /tasks\[0\].goal: must be one sentence of plain text/],
  ["a goal with Markdown", (m) => { m.tasks[0].goal = "Run `ls` first."; }, /tasks\[0\].goal: must be one sentence of plain text/],
  ["a goal with spaces around it", (m) => { m.tasks[0].goal = " Run it. "; }, /tasks\[0\].goal: must be one sentence of plain text/],
```

and after the test "a valid manifest parses unchanged":

```ts
test("a task may have a goal", () => {
  const m: any = valid();
  m.tasks[1].goal = "Get a root shell from the Level-1 server.";
  assert.equal(parseManifest(m).tasks[1].goal, "Get a root shell from the Level-1 server.");
});
```

In `test/load.test.ts`, change the import to `import { isGuided, loadLab, loadLabs } from "../src/lab/load.ts";` and add to the `broken` array (before "an invalid lab.json"):

```ts
  ["a figure that is not <name>.svg", async (d) => { await mkdir(join(d, "figures")); await writeFile(join(d, "figures", "Big Picture.png"), "x"); }, /figures\/Big Picture.png: figures\/ holds only <name>.svg files/],
  ["a guided lab with a task without a goal", (d) => writeFile(join(d, "learn.md"), "Concepts.\n"), /task 01 needs a goal: a guided lab \(one with learn.md\) has one for every task/],
```

and at the end of the file:

```ts
const GUIDED = join(ROOT, "test", "fixtures", "labs", "guided");

test("a lab with learn.md is guided, and may have figures", async () => {
  const lab = await loadLab(GUIDED);
  assert.equal(isGuided(lab), true);
  assert.ok(lab.files.some((f) => f.path === "figures/demo.svg"));
  assert.deepEqual(lab.manifest.tasks.map((t) => t.goal), ["Find the file the lab left for you.", "Read the file and note what it says."]);
  assert.equal(isGuided(await loadLab(FIXTURE)), false);
});
```

In `test/bundle.test.ts`, change line 23's list to `["intro.md", "learn.md", "figures/demo.svg", "build.sh", "service/hello.c", "tasks/01-say-hello.md"]` (the instructions never go into the guest).

In `test/web/build.test.ts` line 32, change `["browser", "hello"]` to `["browser", "guided", "hello"]`.

- [ ] **Step 2: Create the guided fixture lab**

`test/fixtures/labs/guided/lab.json`:

```json
{
  "id": "guided",
  "title": "Guided (test fixture)",
  "category": "crypto",
  "status": "faithful",
  "seed": "https://seedsecuritylabs.org/Labs_20.04/Crypto/Crypto_Encryption/",
  "vm": { "memoryMiB": 512, "cpus": 2, "browser": false },
  "terminals": [{ "label": "seed@VM", "welcome": ["Look in `~/lab`."] }],
  "tasks": [
    { "id": "01", "title": "Find the file", "check": true, "goal": "Find the file the lab left for you." },
    { "id": "02", "title": "Read it", "check": false, "goal": "Read the file and note what it says." }
  ]
}
```

`test/fixtures/labs/guided/learn.md`:

````markdown
A test fixture for the guided instructions. It is not a lab.

### What a fixture is

A fixture is a small, fixed input that a test can rely on.

![A box sends an arrow to a server](figures/demo.svg "The demo figure")

> **Note:** Fixtures never change while a test runs.

### Key terms

- **Fixture**: a fixed input for a test.
- **Step**: one part of the instructions, shown on its own.

### Check yourself

```question
What makes a fixture useful?
---
It stays the **same**, so a test can rely on it.
```

```question
Can a fixture change while a test runs?
---
No.
```
````

`test/fixtures/labs/guided/intro.md`:

```markdown
### Files

Your files are in `~/lab`.

> **Differs from SEED:** SEED has no such lab.
```

`test/fixtures/labs/guided/tasks/01-find-the-file.md`:

```markdown
Find the file in `~/lab`, then make `~/lab/found`.

> **Questions:** Answer these in your notes.
>
> 1. What is the file called?

> **Check:** Check passes when `~/lab/found` exists.
```

`test/fixtures/labs/guided/tasks/02-read-it.md`:

```markdown
Read the file with `cat`.
```

`test/fixtures/labs/guided/setup.sh`:

```bash
#!/bin/bash
# Test fixture: a guided lab needs nothing set up.
set -euo pipefail
```

`test/fixtures/labs/guided/checks/01.sh`:

```bash
#!/bin/bash
# Passes when ~/lab/found exists.
if [ -e /home/seed/lab/found ]; then
	exit 0
fi
echo "Make ~/lab/found first."
exit 1
```

`test/fixtures/labs/guided/figures/demo.svg`:

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 120">
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path class="head" d="M0 0L10 5L0 10z"/>
    </marker>
  </defs>
  <rect class="node victim" x="10" y="30" width="140" height="60" rx="8"/>
  <text x="80" y="65" text-anchor="middle">A box</text>
  <line class="flow" x1="150" y1="60" x2="322" y2="60" marker-end="url(#arrow)"/>
  <text class="label-muted" x="236" y="50" text-anchor="middle">a request</text>
  <rect class="node server" x="330" y="30" width="140" height="60" rx="8"/>
  <text x="400" y="65" text-anchor="middle">A server</text>
</svg>
```

Make `setup.sh` and `checks/01.sh` executable (`chmod +x`), like the hello fixture's.

- [ ] **Step 3: Run the tests to see them fail**

Run: `node --test test/manifest.test.ts test/load.test.ts test/bundle.test.ts`
Expected: FAIL. The goal cases are not rejected ("unknown field"). `isGuided` is not exported. The fixture fails to load (`learn.md: not part of a lab package`).

- [ ] **Step 4: Implement**

`src/lab/manifest.ts`: add to `Task`, after `check`:

```ts
  /** One sentence of plain text: what the student achieves in the task (guided instructions spec 3.5). */
  goal?: string;
```

After the `WELCOME_LINE` constant:

```ts
/** A task's goal: plain text, 1 to 160 characters, no Markdown (it is shown as text) and no control characters. */
const GOAL = /^[^\x00-\x1f\x7f-\x9f`*[\]<>]{1,160}$/;
```

In the tasks loop, change `known(t, ["id", "title", "check"], `${at}.`);` to `known(t, ["id", "title", "check", "goal"], `${at}.`);`, and after the `check` line add:

```ts
      if (t.goal !== undefined && (typeof t.goal !== "string" || !GOAL.test(t.goal) || t.goal.trim() !== t.goal)) {
        bad(`${at}.goal`, "must be one sentence of plain text, 1 to 160 characters, without Markdown (` * [ ] < >) or spaces around it");
      }
```

`src/lab/load.ts`:

```ts
const TOP_FILES = new Set(["lab.json", "intro.md", "learn.md", "setup.sh", "build.sh"]);
const TOP_DIRS = new Set(["checks", "lib", "files", "service", "tasks", "figures"]);
```

After the `checks/` loop in `loadLab`, before `if (problems.length > 0)`:

```ts
  for (const f of files.filter((f) => f.path.startsWith("figures/"))) {
    if (!/^figures\/[a-z0-9-]+\.svg$/.test(f.path)) problems.push(`${f.path}: figures/ holds only <name>.svg files, <name> in lowercase letters, digits and hyphens`);
  }
  // A guided lab (guided instructions spec 3): learn.md is its Concepts step, and every task has a goal.
  if (find("learn.md")) {
    for (const t of manifest.tasks) if (t.goal === undefined) problems.push(`task ${t.id} needs a goal: a guided lab (one with learn.md) has one for every task`);
  }
```

At the end of the file:

```ts
/** A guided lab has a Concepts step, learn.md (guided instructions spec 3). */
export function isGuided(lab: Lab): boolean {
  return lab.files.some((f) => f.path === "learn.md");
}
```

- [ ] **Step 5: Run the tests to see them pass**

Run: `node --test test/*.test.ts && ./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/tsc --noEmit -p site/client`
Expected: PASS (every host test; `test/render.test.ts` still passes because it renders only `hello` and the real labs).

- [ ] **Step 6: Commit**

```bash
git add src/lab/manifest.ts src/lab/load.ts test/fixtures/labs/guided test/manifest.test.ts test/load.test.ts test/bundle.test.ts test/web/build.test.ts
git commit -m "Lab contract: task goals, learn.md and figures, and a guided fixture lab"
```

---

### Task 2: Figures: checked, inline SVG

**Files:**
- Create: `site/figure.ts`
- Test: `test/figure.test.ts` (new)

**Interfaces:**
- Produces: `inlineFigure(svg: string, o: { prefix: string; label: string }): string`. Returns the figure's `<svg>` markup, ready to inline, or throws `Error` with a message that names the problem (the caller adds the file name).

- [ ] **Step 1: Write the failing test**

`test/figure.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../src/paths.ts";
import { inlineFigure } from "../site/figure.ts";

const demo = readFileSync(join(ROOT, "test/fixtures/labs/guided/figures/demo.svg"), "utf8");
const o = { prefix: "guided-demo-", label: "A box & a server" };

test("a figure is inlined with its accessible name and prefixed ids, without a fixed size", () => {
  const svg = inlineFigure(`<?xml version="1.0"?>\n<!-- made by hand -->\n${demo.replace('viewBox="0 0 480 120"', 'viewBox="0 0 480 120" width="480" height="120"')}`, o);
  assert.match(svg, /^<svg role="img" aria-label="A box &amp; a server" xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 480 120">/);
  assert.match(svg, /<marker id="guided-demo-arrow" /);
  assert.match(svg, /marker-end="url\(#guided-demo-arrow\)"/);
  assert.doesNotMatch(svg, /width="480"|<\?xml|<!--/);
  assert.match(svg, /<text x="80" y="65" text-anchor="middle">A box<\/text>/);
  assert.match(svg, /<\/svg>$/);
});

test("a use element's href is prefixed too", () => {
  const svg = inlineFigure(`<svg viewBox="0 0 10 10"><defs><circle id="dot" r="1"/></defs><use href="#dot" x="5" y="5"/></svg>`, o);
  assert.match(svg, /<circle id="guided-demo-dot" r="1"\/><\/defs><use href="#guided-demo-dot" x="5" y="5"\/>/);
});

const refused: Array<[string, string, RegExp]> = [
  ["a script", `<svg viewBox="0 0 1 1"><script>alert(1)</script></svg>`, /<script> is not allowed in a figure/],
  ["foreign HTML", `<svg viewBox="0 0 1 1"><foreignObject/></svg>`, /<foreignObject> is not allowed/],
  ["an event handler", `<svg viewBox="0 0 1 1" onload="x()"></svg>`, /the onload attribute is not allowed/],
  ["a style attribute", `<svg viewBox="0 0 1 1"><rect style="fill:red"/></svg>`, /the style attribute is not allowed/],
  ["a colour", `<svg viewBox="0 0 1 1"><rect fill="red"/></svg>`, /fill="red": colours come from the stylesheet's classes/],
  ["a paint server elsewhere", `<svg viewBox="0 0 1 1"><rect fill="url(http://e.example/x)"/></svg>`, /colours come from the stylesheet's classes/],
  ["a link elsewhere", `<svg viewBox="0 0 1 1"><use href="http://e.example/y#a"/></svg>`, /a figure links only to its own ids/],
  ["a url() elsewhere", `<svg viewBox="0 0 1 1"><line marker-end="url(http://e.example/m)"/></svg>`, /a figure refers only to its own ids/],
  ["no viewBox", `<svg><rect/></svg>`, /the svg element needs a viewBox/],
  ["an unclosed element", `<svg viewBox="0 0 1 1"><g>`, /<g> is not closed/],
  ["two roots", `<svg viewBox="0 0 1 1"></svg><svg viewBox="0 0 1 1"></svg>`, /a figure is one <svg> element/],
  ["another root", `<g></g>`, /a figure is one <svg> element/],
  ["an unquoted attribute", `<svg viewBox="0 0 1 1"><rect x=1 /></svg>`, /not SVG markup the build accepts/],
  ["a DOCTYPE", `<!DOCTYPE svg><svg viewBox="0 0 1 1"></svg>`, /no DOCTYPE, entity, CDATA or processing instruction/],
  ["a stray <", `<svg viewBox="0 0 1 1"><text>a<b</text></svg>`, /not SVG markup the build accepts/],
  ["text after the figure", `<svg viewBox="0 0 1 1"></svg>trailing`, /text after the svg element/],
];

for (const [name, svg, message] of refused) {
  test(`a figure with ${name} is refused`, () => {
    assert.throws(() => inlineFigure(svg, o), message);
  });
}
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test test/figure.test.ts`
Expected: FAIL: `Cannot find module '…/site/figure.ts'`.

- [ ] **Step 3: Implement**

`site/figure.ts`:

```ts
// A lab's figure, inlined into its page (guided instructions spec 3.4). Figures are the lab's own
// SVG files, but they become part of the page, so only plain drawing passes: an allowlist of
// elements and attributes, no scripts, styles, colours or links beyond the figure's own ids.
// Colours come from the stylesheet's figure classes, so a figure follows light and dark.

const ELEMENTS = new Set(["svg", "g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "text", "tspan", "title", "desc", "defs", "marker", "use"]);
const ATTRIBUTES = new Set([
  "viewBox", "xmlns", "class", "id", "d", "x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "width", "height", "points",
  "transform", "text-anchor", "dominant-baseline", "marker-start", "marker-end", "markerWidth", "markerHeight", "markerUnits",
  "refX", "refY", "orient", "href", "dx", "dy", "fill", "stroke",
]);
/** A start or end tag whose attributes are all quoted. */
const TAG = /<(\/?)([A-Za-z][\w:-]*)((?:\s+[A-Za-z][\w:-]*\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
const ATTRIBUTE = /\s+([A-Za-z][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/y;
const OWN_ID = /^#[\w-]+$/;

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESCAPES[c]);

/**
 * Checks a figure and returns its markup to inline: `role="img"` and `aria-label` (from the
 * Markdown's alt text) on the root, every id and reference to one prefixed with `o.prefix`, and
 * the root's width and height dropped (the stylesheet sizes figures). Throws on anything else.
 */
export function inlineFigure(svg: string, o: { prefix: string; label: string }): string {
  const src = svg.replace(/^﻿?\s*(<\?xml[^>]*\?>\s*)?/, "").replace(/<!--[\s\S]*?-->/g, "").trim();
  if (/<!|<\?/.test(src)) throw new Error("no DOCTYPE, entity, CDATA or processing instruction");
  const open: string[] = [];
  let out = "";
  let at = 0;
  let root = false;
  for (const m of src.matchAll(TAG)) {
    const text = src.slice(at, m.index);
    if (/[<>]/.test(text)) throw new Error(`not SVG markup the build accepts, near "${text.trim().slice(0, 40)}"`);
    if (open.length === 0 && text.trim()) throw new Error("a figure is one <svg> element");
    out += text;
    at = m.index + m[0].length;
    const [, closing, name, attrs, selfClosing] = m;
    if (!ELEMENTS.has(name)) throw new Error(`<${name}> is not allowed in a figure`);
    if (closing) {
      if (open.pop() !== name) throw new Error(`</${name}> closes nothing`);
      out += `</${name}>`;
      continue;
    }
    const isRoot = open.length === 0;
    if (isRoot) {
      if (root || name !== "svg") throw new Error("a figure is one <svg> element");
      if (selfClosing) throw new Error("the figure is empty");
      root = true;
    }
    let kept = "";
    ATTRIBUTE.lastIndex = 0;
    for (let a = ATTRIBUTE.exec(attrs); a; a = ATTRIBUTE.exec(attrs)) {
      const key = a[1];
      let value = a[2] ?? a[3];
      if (!ATTRIBUTES.has(key)) throw new Error(`the ${key} attribute is not allowed in a figure`);
      if ((key === "fill" || key === "stroke") && value !== "none") throw new Error(`${key}="${value}": colours come from the stylesheet's classes`);
      if (key === "href" && !OWN_ID.test(value)) throw new Error(`href="${value}": a figure links only to its own ids`);
      for (const u of value.matchAll(/url\(([^)]*)\)/g)) if (!OWN_ID.test(u[1])) throw new Error(`url(${u[1]}): a figure refers only to its own ids`);
      if (isRoot && (key === "width" || key === "height")) continue;
      if (key === "id") value = o.prefix + value;
      if (key === "href") value = `#${o.prefix}${value.slice(1)}`;
      value = value.replace(/url\(#([\w-]+)\)/g, (_, id: string) => `url(#${o.prefix}${id})`);
      kept += ` ${key}="${esc(value)}"`;
    }
    if (isRoot) {
      if (!/ viewBox="/.test(kept)) throw new Error("the svg element needs a viewBox");
      kept = ` role="img" aria-label="${esc(o.label)}"${kept}`;
    }
    if (selfClosing) out += `<${name}${kept}/>`;
    else {
      out += `<${name}${kept}>`;
      open.push(name);
    }
  }
  if (src.slice(at).trim()) throw new Error(root && open.length === 0 ? "text after the svg element" : `not SVG markup the build accepts, near "${src.slice(at).trim().slice(0, 40)}"`);
  if (!root) throw new Error("a figure is one <svg> element");
  if (open.length > 0) throw new Error(`<${open.at(-1)}> is not closed`);
  return out;
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `node --test test/figure.test.ts && ./node_modules/.bin/tsc --noEmit`
Expected: PASS. If a refusal test fails because a different check fires first, change the code so the message names the real problem, not the test.

- [ ] **Step 5: Commit**

```bash
git add site/figure.ts test/figure.test.ts
git commit -m "Figures: a lab's SVG, checked against an allowlist and inlined with prefixed ids"
```

---

### Task 3: Lab Markdown conventions

**Files:**
- Create: `site/markdown.ts`
- Modify: `site/render.ts` (move `ESCAPES`, `esc`, `SCHEME`, `checkUrl`, `md` and `markdown` out; import and re-export them)
- Test: `test/markdown.test.ts` (new); `test/render.test.ts` must still pass unchanged

**Interfaces:**
- Consumes: `inlineFigure` (Task 2).
- Produces, from `site/markdown.ts`:
  - `esc(s: string): string` and `markdown(src: string, where?: string): string`, moved unchanged (`site/render.ts` re-exports both).
  - `interface LabMarkdownContext { labId: string; guided: boolean; figures: ReadonlyMap<string, string>; used: Set<string> }`. `figures` maps `"figures/<name>.svg"` to the file's text; `used` collects the figure paths rendered.
  - `labMarkdown(src: string, ctx: LabMarkdownContext, o: { file: string; minHeading?: number; check?: boolean }): { html: string; checkNote: string | null }`. Errors are thrown as `Error("<o.file>: <problem>")`.

- [ ] **Step 1: Write the failing test**

`test/markdown.test.ts`:

````ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { labMarkdown, type LabMarkdownContext } from "../site/markdown.ts";

const SVG = `<svg viewBox="0 0 10 10"><rect class="node" x="1" y="1" width="8" height="8"/></svg>`;
const ctx = (guided = true): LabMarkdownContext => ({ labId: "lab", guided, figures: new Map([["figures/box.svg", SVG]]), used: new Set() });
const render = (src: string, o: { minHeading?: number; check?: boolean } = {}, c = ctx()) => labMarkdown(src, c, { file: "lab/x.md", ...o });

test("a question block is a question whose answer opens in place", () => {
  const { html } = render("```question\nWhy *this*?\n---\nBecause `that`.\n\nMore.\n```\n");
  assert.equal(
    html,
    '<details class="selfcheck"><summary><span class="q">Why <em>this</em>?</span> <span class="reveal"><span class="show">Show answer</span><span class="hide">Hide answer</span></span></summary>\n<div class="answer">\n<p>Because <code>that</code>.</p>\n<p>More.</p>\n</div></details>\n',
  );
});

test("a question block needs one --- line, a question and an answer", () => {
  assert.throws(() => render("```question\nWhy?\nBecause.\n```\n"), /^Error: lab\/x\.md: a question block is a question, a line holding only ---, then the answer/);
  assert.throws(() => render("```question\nWhy?\n---\nA\n---\nB\n```\n"), /a question block is a question, a line holding only ---/);
  assert.throws(() => render("```question\n---\nBecause.\n```\n"), /a question block needs both a question and an answer/);
});

test("other code blocks render as code", () => {
  assert.equal(render("```\n$ ls\n```\n").html, "<pre><code>$ ls\n</code></pre>\n");
});

test("Questions and Note callouts are labelled panels; other blockquotes stay blockquotes", () => {
  assert.equal(
    render("> **Questions:** Answer these.\n>\n> 1. Why?\n").html,
    '<div class="callout questions"><p class="callout-label">Questions</p>\n<p>Answer these.</p>\n<ol>\n<li>Why?</li>\n</ol>\n</div>\n',
  );
  assert.equal(render("> **Note:** Keep a copy.\n").html, '<div class="callout note"><p class="callout-label">Note</p>\n<p>Keep a copy.</p>\n</div>\n');
  assert.equal(render("> **Tip:** not a label.\n").html, "<blockquote>\n<p><strong>Tip:</strong> not a label.</p>\n</blockquote>\n");
});

test("Differs from SEED is folded in a guided lab and open in others", () => {
  assert.equal(render("> **Differs from SEED:** No containers.\n").html, '<details class="differs"><summary>Differs from SEED</summary>\n<p>No containers.</p>\n</details>\n');
  assert.equal(
    render("> **Differs from SEED:** No containers.\n", {}, ctx(false)).html,
    '<div class="callout differs"><p class="callout-label">Differs from SEED</p>\n<p>No containers.</p>\n</div>\n',
  );
});

test("a Check note is taken out of a checked task's text, once", () => {
  const r = render("Do it.\n\n> **Check:** Looks for the file.\n", { check: true });
  assert.equal(r.html, "<p>Do it.</p>\n");
  assert.equal(r.checkNote, "<p>Looks for the file.</p>\n");
  assert.equal(render("Do it.\n", { check: true }).checkNote, null);
  assert.throws(() => render("> **Check:** Looks.\n"), /^Error: lab\/x\.md: a Check note belongs in the text of a task with a Check/);
  assert.throws(() => render("> **Check:** A.\n\n> **Check:** B.\n", { check: true }), /a task has at most one Check note/);
});

test("a figure is inlined from the lab's figures, with its caption, and noted as used", () => {
  const c = ctx();
  const { html } = render('Before.\n\n![A box](figures/box.svg "The box")\n', {}, c);
  assert.equal(
    html,
    '<p>Before.</p>\n<figure class="fig"><svg role="img" aria-label="A box" viewBox="0 0 10 10"><rect class="node" x="1" y="1" width="8" height="8"/></svg><figcaption>The box</figcaption></figure>\n',
  );
  assert.deepEqual([...c.used], ["figures/box.svg"]);
  assert.doesNotMatch(render("![A box](figures/box.svg)\n").html, /figcaption/);
});

test("a figure must exist, have alt text, be safe and stand alone", () => {
  assert.throws(() => render("![A box](figures/none.svg)\n"), /^Error: lab\/x\.md: no figures\/none\.svg in the lab/);
  assert.throws(() => render("![](figures/box.svg)\n"), /figures\/box\.svg needs alt text/);
  assert.throws(() => render("See ![A box](figures/box.svg) here.\n"), /a figure \(figures\/box\.svg\) must be a paragraph of its own/);
  const bad: LabMarkdownContext = { ...ctx(), figures: new Map([["figures/box.svg", '<svg viewBox="0 0 1 1" onload="x()"></svg>']]) };
  assert.throws(() => render("![A box](figures/box.svg)\n", {}, bad), /lab\/x\.md: figures\/box\.svg: the onload attribute is not allowed/);
});

test("headings start at minHeading", () => {
  assert.throws(() => render("## Big\n", { minHeading: 3 }), /^Error: lab\/x\.md: headings here start at ###: the step's own heading comes first/);
  assert.match(render("### Fine\n", { minHeading: 3 }).html, /<h3>Fine<\/h3>/);
  assert.match(render("## Fine without a minimum\n").html, /<h2>/);
});

test("raw HTML is text, and links and images keep the site's rules", () => {
  assert.match(render("Hi <b>x</b>\n").html, /&lt;b&gt;/);
  assert.throws(() => render("![x](https://example.org/a.png)\n"), /^Error: lab\/x\.md: Markdown images must come from this site/);
  assert.throws(() => render("[x](javascript:alert(1))\n"), /may not use javascript:/);
});
````

- [ ] **Step 2: Run it to see it fail**

Run: `node --test test/markdown.test.ts`
Expected: FAIL: `Cannot find module '…/site/markdown.ts'`.

- [ ] **Step 3: Implement**

Create `site/markdown.ts`. It starts with the code moved from `site/render.ts`: the `ESCAPES` table, `esc`, `SCHEME`, `checkUrl`, the `md` instance and `markdown()`, exactly as they are now, with `export` on `esc` and `markdown`. Then add:

```ts
/** What a lab's Markdown needs to know of its lab (guided instructions spec 3.3, 3.4). */
export interface LabMarkdownContext {
  labId: string;
  /** A guided lab folds its "Differs from SEED" notes. */
  guided: boolean;
  /** The lab's figures, "figures/<name>.svg" to the file's text. */
  figures: ReadonlyMap<string, string>;
  /** The figures rendered so far: the caller checks that every figure is shown. */
  used: Set<string>;
}

const FIGURE = /^figures\/([a-z0-9-]+)\.svg$/;
/** A blockquote that starts with one of these bold labels is a callout (spec 3.3). */
const CALLOUTS: Record<string, "questions" | "note" | "check" | "differs"> = {
  "Questions:": "questions",
  "Note:": "note",
  "Check:": "check",
  "Differs from SEED:": "differs",
};
const CALLOUT_NAMES = { questions: "Questions", note: "Note", differs: "Differs from SEED" };

const callout = (kind: "questions" | "note" | "differs", body: string) =>
  `<div class="callout ${kind}"><p class="callout-label">${CALLOUT_NAMES[kind]}</p>\n${body}</div>\n`;

/**
 * Renders one of a lab's Markdown files. `file` ("xss/learn.md") leads every error. `minHeading`
 * is the shallowest heading allowed: 3 in learn.md and a guided lab's intro.md, whose step heading
 * is the h2. `check` is true for the text of a task with a Check, the one place for a Check note,
 * which is returned apart, for the Check box.
 */
export function labMarkdown(
  src: string,
  ctx: LabMarkdownContext,
  o: { file: string; minHeading?: number; check?: boolean },
): { html: string; checkNote: string | null } {
  const minHeading = o.minHeading ?? 1;
  let checkNote: string | null = null;
  const fail = (what: string): never => {
    throw new Error(what);
  };

  const figure = (img: Tokens.Image): string => {
    const svg = ctx.figures.get(img.href);
    if (svg === undefined) return fail(`no ${img.href} in the lab`);
    if (!img.text.trim()) return fail(`${img.href} needs alt text: it is the figure's accessible name`);
    let inline: string;
    try {
      inline = inlineFigure(svg, { prefix: `${ctx.labId}-${FIGURE.exec(img.href)![1]}-`, label: img.text });
    } catch (e) {
      return fail(`${img.href}: ${(e as Error).message}`);
    }
    ctx.used.add(img.href);
    const caption = img.title ? `<figcaption>${esc(img.title)}</figcaption>` : "";
    return `<figure class="fig">${inline}${caption}</figure>\n`;
  };

  const question = (text: string): string => {
    const lines = text.split("\n");
    const cuts = lines.flatMap((line, i) => (line.trim() === "---" ? [i] : []));
    if (cuts.length !== 1) fail("a question block is a question, a line holding only ---, then the answer");
    const q = lines.slice(0, cuts[0]).join("\n").trim();
    const a = lines.slice(cuts[0] + 1).join("\n").trim();
    if (!q || !a) fail("a question block needs both a question and an answer");
    return (
      `<details class="selfcheck"><summary><span class="q">${m.parseInline(q) as string}</span> ` +
      `<span class="reveal"><span class="show">Show answer</span><span class="hide">Hide answer</span></span></summary>\n` +
      `<div class="answer">\n${m.parse(a) as string}</div></details>\n`
    );
  };

  const m: Marked = new Marked({
    gfm: true,
    async: false,
    walkTokens(token) {
      checkUrl(token);
      if (token.type === "heading" && token.depth < minHeading) fail(`headings here start at ${"#".repeat(minHeading)}: the step's own heading comes first`);
    },
    renderer: {
      html: (token) => esc(token.text),
      paragraph(token) {
        const only = token.tokens.length === 1 ? token.tokens[0] : null;
        if (only?.type === "image" && FIGURE.test((only as Tokens.Image).href)) return figure(only as Tokens.Image);
        return false;
      },
      image(token) {
        if (FIGURE.test(token.href)) fail(`a figure (${token.href}) must be a paragraph of its own`);
        return false;
      },
      code(token) {
        return token.lang === "question" ? question(token.text) : false;
      },
      blockquote(token) {
        const first = token.tokens[0];
        if (first?.type !== "paragraph") return false;
        const lead = (first as Tokens.Paragraph).tokens[0];
        if (lead?.type !== "strong") return false;
        const kind = CALLOUTS[(lead as Tokens.Strong).text];
        if (!kind) return false;
        const rest = (this.parser.parseInline((first as Tokens.Paragraph).tokens.slice(1)) as string).replace(/^\s+/, "");
        const body = (rest ? `<p>${rest}</p>\n` : "") + (this.parser.parse(token.tokens.slice(1)) as string);
        if (kind === "check") {
          if (!o.check) fail("a Check note belongs in the text of a task with a Check");
          if (checkNote !== null) fail("a task has at most one Check note");
          checkNote = body;
          return "";
        }
        if (kind === "differs" && ctx.guided) return `<details class="differs"><summary>Differs from SEED</summary>\n${body}</details>\n`;
        return callout(kind, body);
      },
    },
  });

  try {
    return { html: m.parse(src) as string, checkNote };
  } catch (e) {
    const message = (e instanceof Error ? e.message : String(e)).replace(/\s*Please report this to\b[\s\S]*$/, "");
    throw new Error(`${o.file}: ${message}`);
  }
}
```

The imports at the top of `site/markdown.ts`:

```ts
// Lab Markdown, rendered at build time (spec 8; guided instructions spec 3.3, 3.4). Plain
// Markdown shows raw HTML as text and refuses images and links that leave the site; a lab's
// files add self-check questions, labelled callouts, Check notes and inline figures.
import { Marked, type Token, type Tokens } from "marked";
import { inlineFigure } from "./figure.ts";
```

In `site/render.ts`, delete the moved code (`ESCAPES`, `esc`, `SCHEME`, `checkUrl`, the `md` constant and `markdown`), drop `Marked` and `Token` from its imports, and add:

```ts
import { esc, markdown } from "./markdown.ts";

export { esc, markdown };
```

Leave `labMarkdown`/`taskMarkdown` in `render.ts` as they are for now; they keep calling the moved `markdown()`. Task 4 replaces them.

- [ ] **Step 4: Run the tests to see them pass**

Run: `node --test test/markdown.test.ts test/render.test.ts && ./node_modules/.bin/tsc --noEmit`
Expected: PASS. If marked wraps an error differently than the tests expect, fix the wrapper in `labMarkdown`, not the tests.

- [ ] **Step 5: Commit**

```bash
git add site/markdown.ts site/render.ts test/markdown.test.ts
git commit -m "Lab Markdown: self-check questions, callouts, Check notes and inline figures"
```

---

### Task 4: The instructions as steps (build)

**Files:**
- Create: `site/instructions.ts`
- Modify: `site/render.ts` (`renderLabPage`; delete `labMarkdown`, `taskMarkdown` and the `adapted` paragraph)
- Test: `test/render.test.ts`

**Interfaces:**
- Consumes: `labMarkdown`, `esc`, `LabMarkdownContext` (Task 3); `isGuided` (Task 1).
- Produces: `renderInstructions(lab: Lab): string`, the inside of `<article class="instructions">`. The markup contract the client (Task 5) and stylesheet (Task 6) rely on:
  - `nav.steps[aria-label="Lab steps"] > ol > li > a[href="#<step id>"]`. A task link is `a.task[data-task="NN"][title="Task N: Title"]` holding `<span aria-hidden="true">N</span>`, `<span class="sr">Task N: Title</span>`, `<span class="sr" data-state></span>` and `svg.tick`.
  - `section.step#concepts`, then `section.step#environment` (guided) or `section.step#introduction` (unguided), then `section.step.task#task-NN`. Each is `aria-labelledby="<id>-title"`, starting `<h2 id="<id>-title" tabindex="-1">`.
  - Inside a task: `p.goal` (when the task has one), the Markdown, then `div.check[data-check="NN"]` (with `div.check-note` when there is a Check note, the button, and `div.result`).
  - Every step ends with `div.pager` holding `a.back` and/or `a.next`, each `<small>Back|Next</small><span>step heading</span>`.
  - `footer.credit` after the last step.

- [ ] **Step 1: Write the failing tests**

In `test/render.test.ts`, in the test "a lab page has the instructions, one Check per checked task, and its configuration", replace the two `<h2 id="task-0N-title">` assertions with:

```ts
  assert.match(html, /<h2 id="task-01-title" tabindex="-1">Task 1: Say hello<\/h2>/);
  assert.match(html, /<h2 id="task-02-title" tabindex="-1">Task 2: Look around<\/h2>/);
  // An unguided lab: an Introduction step, then the tasks; "Differs from SEED" notes stay open.
  assert.deepEqual([...html.matchAll(/<section class="step[^"]*" id="([^"]+)"/g)].map((m) => m[1]), ["introduction", "task-01", "task-02"]);
  assert.match(html, /<h2 id="introduction-title" tabindex="-1">Introduction<\/h2>/);
  assert.match(html, /<li><a href="#introduction">Introduction<\/a><\/li>/);
```

Add these tests after it:

```ts
test("a guided lab's instructions are steps: Concepts, Lab environment, then each task", async () => {
  const lab = await loadLab(join(ROOT, "test/fixtures/labs/guided"));
  const html = renderLabPage(lab, labConfig(lab, urls), assets);
  const article = html.slice(html.indexOf('<article class="instructions"'), html.indexOf("</article>"));
  assert.deepEqual([...article.matchAll(/<section class="step[^"]*" id="([^"]+)"/g)].map((m) => m[1]), ["concepts", "environment", "task-01", "task-02"]);
  // The step bar: words for the first two steps, numbers for tasks, with the full title for screen readers and as a tooltip.
  assert.match(article, /^<article class="instructions" aria-label="Instructions">\n<nav class="steps" aria-label="Lab steps"><ol>\n<li><a href="#concepts">Concepts<\/a><\/li>\n<li><a href="#environment">Environment<\/a><\/li>\n<li><a class="task" href="#task-01" data-task="01" title="Task 1: Find the file"><span aria-hidden="true">1<\/span><span class="sr">Task 1: Find the file<\/span><span class="sr" data-state><\/span><svg class="tick"/);
  assert.match(article, /<section class="step" id="concepts" aria-labelledby="concepts-title">\n<h2 id="concepts-title" tabindex="-1">Concepts<\/h2>/);
  assert.match(article, /<h2 id="environment-title" tabindex="-1">Lab environment<\/h2>/);
  assert.match(article, /<section class="step task" id="task-01" aria-labelledby="task-01-title">\n<h2 id="task-01-title" tabindex="-1">Task 1: Find the file<\/h2>\n<p class="goal">Find the file the lab left for you\.<\/p>/);
  // The Concepts step: the figure inlined, the self-check, a Note.
  assert.match(article, /<figure class="fig"><svg role="img" aria-label="A box sends an arrow to a server" xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 480 120">/);
  assert.match(article, /<marker id="guided-demo-arrow"/);
  assert.match(article, /<figcaption>The demo figure<\/figcaption>/);
  assert.equal(article.match(/<details class="selfcheck">/g)?.length, 2);
  assert.match(article, /<div class="callout note"><p class="callout-label">Note<\/p>/);
  // Differs from SEED folds in a guided lab; Questions is a panel; the Check note is in the Check box, above the button.
  assert.match(article, /<details class="differs"><summary>Differs from SEED<\/summary>/);
  assert.match(article, /<div class="callout questions"><p class="callout-label">Questions<\/p>/);
  assert.match(article, /<div class="check" data-check="01">\n<div class="check-note"><p>Check passes when <code>~\/lab\/found<\/code> exists\.<\/p>\n<\/div>\n<button type="button" disabled>Check task 1<\/button>\n<div class="result" aria-live="polite"><\/div>\n<\/div>/);
  // Pagers: no Back on the first step, no Next on the last.
  assert.match(article, /<div class="pager"><a class="next" href="#environment"><small>Next<\/small><span>Lab environment<\/span><\/a><\/div>\n<\/section>/);
  assert.match(article, /<div class="pager"><a class="back" href="#concepts"><small>Back<\/small><span>Concepts<\/span><\/a><a class="next" href="#task-01"><small>Next<\/small><span>Task 1: Find the file<\/span><\/a><\/div>/);
  assert.match(article, /<div class="pager"><a class="back" href="#task-01"><small>Back<\/small><span>Task 1: Find the file<\/span><\/a><\/div>\n<\/section>\n<footer class="credit">/);
  // The credit is outside the steps, so every step shows it.
  assert.match(article, /<footer class="credit">\n<p>Adapted from SEED Labs' <a href="https:\/\/seedsecuritylabs.org\/Labs_20.04\/Crypto\/Crypto_Encryption\/">Guided \(test fixture\)<\/a>, by Wenliang Du, under CC BY-NC-SA 4.0\.<\/p>\n<\/footer>\n$/);
});

test("a guided lab's figure must be shown, and its learn.md headings start at ###", async () => {
  const lab = await loadLab(join(ROOT, "test/fixtures/labs/guided"));
  const extra = { ...lab, files: [...lab.files, { path: "figures/spare.svg", data: new TextEncoder().encode('<svg viewBox="0 0 1 1"></svg>') }] };
  assert.throws(() => renderLabPage(extra, labConfig(extra, urls), assets), /^Error: guided\/figures\/spare\.svg: no lab Markdown shows this figure/);
  const heading = { ...lab, files: lab.files.map((f) => (f.path === "learn.md" ? { ...f, data: new TextEncoder().encode("## Too big\n") } : f)) };
  assert.throws(() => renderLabPage(heading, labConfig(heading, urls), assets), /^Error: guided\/learn\.md: headings here start at ###/);
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `node --test test/render.test.ts`
Expected: FAIL: no `tabindex`, no step sections.

- [ ] **Step 3: Implement**

`site/instructions.ts`:

```ts
// A lab page's instructions (guided instructions spec 4.1, 4.2): a step bar, then one section
// per step (Concepts in a guided lab; the lab environment, or an unguided lab's introduction; then
// each task), each ending with a pager, then SEED's credit. Without JavaScript every step shows
// in order; site/client/steps.ts shows one at a time.
import { isGuided, type Lab } from "../src/lab/load.ts";
import type { Task } from "../src/lab/manifest.ts";
import { esc, labMarkdown, type LabMarkdownContext } from "./markdown.ts";

interface Step {
  id: string;
  /** The step bar's label: a word, or a task's number. */
  label: string;
  heading: string;
  body: string;
  task?: Task;
}

/** The passed mark in the step bar, drawn (the stylesheet colours it and shows it). */
const TICK = `<svg class="tick" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><circle cx="8" cy="8" r="8"/><path d="M4.5 8.3l2.3 2.3 4.7-4.9"/></svg>`;

const decode = (data: Uint8Array) => new TextDecoder().decode(data);

export function renderInstructions(lab: Lab): string {
  const m = lab.manifest;
  const guided = isGuided(lab);
  const fileText = (path: string) => {
    const f = lab.files.find((f) => f.path === path);
    if (!f) throw new Error(`${m.id}: no ${path}`);
    return decode(f.data);
  };
  const ctx: LabMarkdownContext = {
    labId: m.id,
    guided,
    figures: new Map(lab.files.filter((f) => f.path.startsWith("figures/")).map((f) => [f.path, decode(f.data)])),
    used: new Set(),
  };

  const steps: Step[] = [];
  if (guided) {
    steps.push({ id: "concepts", label: "Concepts", heading: "Concepts", body: labMarkdown(fileText("learn.md"), ctx, { file: `${m.id}/learn.md`, minHeading: 3 }).html });
    steps.push({ id: "environment", label: "Environment", heading: "Lab environment", body: labMarkdown(fileText("intro.md"), ctx, { file: `${m.id}/intro.md`, minHeading: 3 }).html });
  } else {
    steps.push({ id: "introduction", label: "Introduction", heading: "Introduction", body: labMarkdown(fileText("intro.md"), ctx, { file: `${m.id}/intro.md` }).html });
  }
  for (const t of m.tasks) {
    const file = lab.files.find((f) => f.path.startsWith(`tasks/${t.id}-`) && f.path.endsWith(".md"));
    if (!file) throw new Error(`${m.id}: no task file for task ${t.id}`);
    const n = Number(t.id);
    const r = labMarkdown(decode(file.data), ctx, { file: `${m.id}/${file.path}`, check: t.check });
    const goal = t.goal ? `<p class="goal">${esc(t.goal)}</p>\n` : "";
    const check = t.check
      ? `<div class="check" data-check="${esc(t.id)}">\n${r.checkNote ? `<div class="check-note">${r.checkNote}</div>\n` : ""}<button type="button" disabled>Check task ${n}</button>\n<div class="result" aria-live="polite"></div>\n</div>\n`
      : "";
    steps.push({ id: `task-${t.id}`, label: String(n), heading: `Task ${n}: ${t.title}`, body: goal + r.html + check, task: t });
  }
  for (const path of ctx.figures.keys()) {
    if (!ctx.used.has(path)) throw new Error(`${m.id}/${path}: no lab Markdown shows this figure`);
  }

  const bar = steps
    .map((s) =>
      s.task
        ? `<li><a class="task" href="#${s.id}" data-task="${esc(s.task.id)}" title="${esc(s.heading)}"><span aria-hidden="true">${s.label}</span><span class="sr">${esc(s.heading)}</span><span class="sr" data-state></span>${TICK}</a></li>`
        : `<li><a href="#${s.id}">${s.label}</a></li>`,
    )
    .join("\n");
  const link = (s: Step, dir: "back" | "next") =>
    `<a class="${dir}" href="#${s.id}"><small>${dir === "back" ? "Back" : "Next"}</small><span>${esc(s.heading)}</span></a>`;
  const sections = steps.map((s, i) => {
    const pager = `<div class="pager">${i > 0 ? link(steps[i - 1], "back") : ""}${i < steps.length - 1 ? link(steps[i + 1], "next") : ""}</div>`;
    return `<section class="step${s.task ? " task" : ""}" id="${s.id}" aria-labelledby="${s.id}-title">\n<h2 id="${s.id}-title" tabindex="-1">${esc(s.heading)}</h2>\n${s.body}${pager}\n</section>`;
  });
  const adapted =
    m.status === "adapted"
      ? `\n<p class="note">WebSeed has adapted this lab: some of SEED's tasks are changed or left out, and the "Differs from SEED" notes say which.</p>`
      : "";
  const credit = `<footer class="credit">\n<p>Adapted from SEED Labs' <a href="${esc(m.seed)}">${esc(m.title)}</a>, by Wenliang Du, under CC BY-NC-SA 4.0.</p>${adapted}\n</footer>`;
  return `<nav class="steps" aria-label="Lab steps"><ol>\n${bar}\n</ol></nav>\n${sections.join("\n")}\n${credit}`;
}
```

In `site/render.ts`: `import { renderInstructions } from "./instructions.ts";`. In `renderLabPage`, delete the `tasks` and `adapted` constants. Replace the article with:

```ts
<article class="instructions" aria-label="Instructions">
${renderInstructions(lab)}
</article>
```

Delete `labMarkdown` and `taskMarkdown` from `render.ts`. Keep `markdown` imported only if something else in `render.ts` still uses it (the re-export stays either way).

- [ ] **Step 4: Run the tests to see them pass**

Run: `node --test test/*.test.ts && ./node_modules/.bin/tsc --noEmit`
Expected: PASS, including "every real lab renders, with every task's text" (every real lab is unguided until Task 7, so each gets an Introduction step and open notes).

- [ ] **Step 5: Commit**

```bash
git add site/instructions.ts site/render.ts test/render.test.ts
git commit -m "Lab page: the instructions as steps, with a step bar, goals, Check notes and pagers"
```

---

### Task 5: One step at a time (client)

**Files:**
- Create: `site/client/steps.ts`
- Modify: `site/client/tasks.ts` (`Checks` constructor, `#runOne`), `site/client/boot.ts` (start `Steps` before `Checks`), `site/client/messages.ts` (`MSG.steps`)
- Test: `test/client-steps.test.ts` (new), `test/web/steps.test.ts` (new), `test/web/checks.test.ts`, `test/web/lifecycle.test.ts`, `test/web/export.test.ts`, `test/web/budgets.test.ts`

**Interfaces:**
- Consumes: the markup contract from Task 4.
- Produces:
  - `stepKey(labId: string): string` (`webseed:<lab-id>:step`).
  - `initialStep(ids: readonly string[], fromHash: string | null, saved: string | null): string`.
  - `class Steps` with `static start(doc: Document, win: Window, labId: string, store: Pick<Storage, "getItem" | "setItem">): Steps | null` and `mark(taskId: string, passed: boolean): void`.
  - `new Checks(doc, labId, store, onResult?: (taskId: string, passed: boolean) => void)`: `onResult` is called for each stored result shown at load and for each finished run.
  - `MSG.steps = { passed: ", passed", notYet: ", not passed yet" }`.

- [ ] **Step 1: Write the failing tests**

`test/client-steps.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { initialStep, stepKey } from "../site/client/steps.ts";

test("the hash's step wins, then the step last shown, then the first", () => {
  const ids = ["concepts", "environment", "task-01"];
  assert.equal(initialStep(ids, "task-01", "environment"), "task-01");
  assert.equal(initialStep(ids, null, "environment"), "environment");
  assert.equal(initialStep(ids, "nonsense", "environment"), "environment");
  assert.equal(initialStep(ids, null, "task-09"), "concepts", "a saved step the lab no longer has");
  assert.equal(initialStep(ids, null, null), "concepts");
});

test("the step last shown is kept per lab", () => {
  assert.equal(stepKey("xss"), "webseed:xss:step");
});
```

`test/web/steps.test.ts`:

```ts
// The instructions' steps in Chrome (guided instructions spec 4.3), on the fixture site's guided lab.
// The disk is never fetched: these tests need only the page.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import type { SiteServer } from "../../site/serve.ts";
import { FIXTURE_SITE, openChrome, startServer, type Chrome } from "./support.ts";

let server: SiteServer;
let chrome: Chrome;
let noJs: Chrome;
before(async () => {
  server = await startServer(FIXTURE_SITE);
  chrome = await openChrome();
  noJs = await openChrome({ javaScriptEnabled: false });
  // The first visit installs the service worker and reloads once; get that out of the way.
  const page = await open("/labs/guided/");
  await page.waitForFunction(() => crossOriginIsolated, null, { timeout: 30_000 });
  await page.close();
});
after(async () => {
  await chrome?.close();
  await noJs?.close();
  await server?.close();
});

async function open(path: string, browser = chrome): Promise<Page> {
  const page = await browser.context.newPage();
  await page.route("**/disk/**", (route) => route.abort());
  await page.goto(`${server.url}${path}`);
  return page;
}

/** The ids of the steps shown. */
const shown = (page: Page) => page.locator("section.step:not([hidden])").evaluateAll((s) => s.map((e) => e.id));

async function expectShown(page: Page, ids: string[]): Promise<void> {
  await page.waitForFunction((want) => {
    const got = [...document.querySelectorAll("section.step:not([hidden])")].map((e) => e.id);
    return JSON.stringify(got) === JSON.stringify(want);
  }, ids, { timeout: 5_000 }).catch(() => {});
  assert.deepEqual(await shown(page), ids);
}

test("without JavaScript, every step shows, in order, and the step bar links to each", async () => {
  const page = await open("/labs/guided/", noJs);
  assert.deepEqual(await shown(page), ["concepts", "environment", "task-01", "task-02"]);
  for (const id of ["concepts-title", "environment-title", "task-01-title", "task-02-title"]) assert.ok(await page.locator(`#${id}`).isVisible(), id);
  assert.deepEqual(await page.locator("nav.steps a").evaluateAll((a) => a.map((e) => e.getAttribute("href"))), ["#concepts", "#environment", "#task-01", "#task-02"]);
  await page.close();
});

test("one step shows at a time; Next, Back, the step bar and the browser's Back move between them", async () => {
  const page = await open("/labs/guided/");
  await page.evaluate(() => localStorage.removeItem("webseed:guided:step"));
  await page.reload();
  await expectShown(page, ["concepts"]);
  assert.equal(await page.locator('nav.steps a[aria-current="step"]').getAttribute("href"), "#concepts");

  await page.locator("#concepts .pager a.next").click();
  await expectShown(page, ["environment"]);
  assert.equal(await page.evaluate(() => document.activeElement?.id), "environment-title", "focus moves to the step's heading");
  assert.equal(await page.locator('nav.steps a[aria-current="step"]').getAttribute("href"), "#environment");

  await page.locator('nav.steps a[href="#task-02"]').click();
  await expectShown(page, ["task-02"]);
  await page.goBack();
  await expectShown(page, ["environment"]);
  await page.locator("#environment .pager a.back").click();
  await expectShown(page, ["concepts"]);
  await page.close();
});

test("a hash opens its step, an element's hash opens the step holding it, and a reload reopens the step last shown", async () => {
  let page = await open("/labs/guided/#task-02");
  await expectShown(page, ["task-02"]);
  await page.close();
  page = await open("/labs/guided/");
  await expectShown(page, ["task-02"]);
  await page.close();
  page = await open("/labs/guided/#task-01-title");
  await expectShown(page, ["task-01"]);
  await page.close();
});

test("find-in-page opens the step that holds the match", async () => {
  const page = await open("/labs/guided/#concepts");
  await expectShown(page, ["concepts"]);
  await page.evaluate(() => document.getElementById("task-02")!.dispatchEvent(new Event("beforematch")));
  await expectShown(page, ["task-02"]);
  await page.close();
});

test("the step bar marks a task's last Check result, for sight and for screen readers", async () => {
  const page = await chrome.context.newPage();
  await page.route("**/disk/**", (route) => route.abort());
  await page.addInitScript(() => localStorage.setItem("webseed:guided:checks", JSON.stringify({ "01": { passed: true, at: "2026-12-23T10:00:00.000Z" } })));
  await page.goto(`${server.url}/labs/guided/#task-02`);
  const link = page.locator('nav.steps a[data-task="01"]');
  await page.waitForFunction(() => document.querySelector('nav.steps a[data-task="01"]')?.getAttribute("data-result") === "passed", null, { timeout: 5_000 });
  assert.equal(await link.getAttribute("title"), "Task 1: Find the file");
  assert.equal(await page.getByRole("link", { name: "Task 1: Find the file, passed" }).count(), 1);
  assert.equal(await page.locator('nav.steps a[data-task="02"]').getAttribute("data-result"), null);
  await page.close();
});

test("a self-check answer opens in place, and Differs from SEED starts folded", async () => {
  const page = await open("/labs/guided/#concepts");
  const q = page.locator("#concepts details.selfcheck").first();
  assert.equal(await q.locator(".answer").isVisible(), false);
  await q.locator("summary").click();
  assert.ok(await q.locator(".answer").isVisible());
  await page.locator('nav.steps a[href="#environment"]').click();
  await expectShown(page, ["environment"]);
  assert.equal(await page.locator("#environment details.differs").getAttribute("open"), null);
  await page.close();
});
```

In `test/web/checks.test.ts`, change `await page.goto(`${server.url}/labs/hello/`);` to `await page.goto(`${server.url}/labs/hello/#task-01`);`, and after `await waitForText(page, RESULT, /^Not yet/);` add:

```ts
  assert.equal(await page.locator('nav.steps a[data-task="01"]').getAttribute("data-result"), "notyet", "the step bar shows the result");
```

and after the second `await waitForText(page, RESULT, /^Passed/);` (before reading `stored`) add:

```ts
  assert.equal(await page.locator('nav.steps a[data-task="01"]').getAttribute("data-result"), "passed");
```

In `test/web/lifecycle.test.ts` and `test/web/export.test.ts`, change every `goto(`${server.url}/labs/hello/`)` to `goto(`${server.url}/labs/hello/#task-01`)`, so the Check button is on the step shown.

In `test/web/budgets.test.ts`, before `await box.locator("button").click();` add:

```ts
      // The Check is on its task's step: show that step first.
      await page.evaluate((id) => {
        location.hash = `task-${id}`;
      }, checkId);
      await box.locator("button").waitFor({ state: "visible" });
```

- [ ] **Step 2: Run the host tests to see them fail**

Run: `node --test test/client-steps.test.ts`
Expected: FAIL: `Cannot find module '…/site/client/steps.ts'`.

- [ ] **Step 3: Implement**

`site/client/messages.ts`: add after `check`:

```ts
  /** The step bar's words for a task's Check result, after the task's title (for screen readers). */
  steps: { passed: ", passed", notYet: ", not passed yet" },
```

`site/client/steps.ts`:

```ts
// The instructions' steps (guided instructions spec 4.3). Without this module every step shows
// in order. With it, one step shows at a time: the one the URL's hash names (or holds), else the
// one last shown in this lab, else the first. Steps not shown are hidden="until-found", so
// find-in-page still searches them and opens the step that holds a match. The step bar marks each
// task's last Check result.
import { MSG } from "./messages.ts";

export const stepKey = (labId: string) => `webseed:${labId}:step`;

/** The step to open first: the hash's, else the saved one, else the first. */
export function initialStep(ids: readonly string[], fromHash: string | null, saved: string | null): string {
  if (fromHash !== null && ids.includes(fromHash)) return fromHash;
  if (saved !== null && ids.includes(saved)) return saved;
  return ids[0];
}

export class Steps {
  #doc: Document;
  #win: Window;
  #key: string;
  #store: Pick<Storage, "getItem" | "setItem">;
  #article: HTMLElement;
  #sections: HTMLElement[];

  /** Starts the steps of the page's instructions; null when the page has none. */
  static start(doc: Document, win: Window, labId: string, store: Pick<Storage, "getItem" | "setItem">): Steps | null {
    const article = doc.querySelector<HTMLElement>("article.instructions");
    const sections = [...doc.querySelectorAll<HTMLElement>("article.instructions > section.step")];
    if (!article || sections.length === 0) return null;
    return new Steps(doc, win, labId, store, article, sections);
  }

  private constructor(doc: Document, win: Window, labId: string, store: Pick<Storage, "getItem" | "setItem">, article: HTMLElement, sections: HTMLElement[]) {
    this.#doc = doc;
    this.#win = win;
    this.#key = stepKey(labId);
    this.#store = store;
    this.#article = article;
    this.#sections = sections;
    for (const s of sections) s.addEventListener("beforematch", () => this.#show(s.id));
    win.addEventListener("hashchange", () => this.#follow());
    const { step, target } = this.#fromHash();
    let saved: string | null = null;
    try {
      saved = store.getItem(this.#key);
    } catch {
      // Storage refused: open the first step.
    }
    this.#show(initialStep(sections.map((s) => s.id), step, saved), step !== null);
    if (target) target.scrollIntoView({ block: "start" });
    else if (step !== null) this.#toTop();
  }

  /** Marks a task's last Check result in the step bar. */
  mark(taskId: string, passed: boolean): void {
    const link = this.#doc.querySelector<HTMLElement>(`nav.steps a[data-task="${taskId}"]`);
    if (!link) return;
    link.dataset.result = passed ? "passed" : "notyet";
    const state = link.querySelector("[data-state]");
    if (state) state.textContent = passed ? MSG.steps.passed : MSG.steps.notYet;
  }

  /** The step the hash names or holds, and the element it names inside that step (null for the step itself). */
  #fromHash(): { step: string | null; target: HTMLElement | null } {
    let id = "";
    try {
      id = decodeURIComponent(this.#win.location.hash.slice(1));
    } catch {
      // A malformed hash names nothing.
    }
    const el = id ? this.#doc.getElementById(id) : null;
    const section = el?.closest<HTMLElement>("section.step") ?? null;
    if (!el || !section || !this.#sections.includes(section)) return { step: null, target: null };
    return { step: section.id, target: el === section ? null : el };
  }

  /** A new hash (a step bar or pager link, or the browser's Back): show its step and move focus to it. */
  #follow(): void {
    const { step, target } = this.#fromHash();
    if (step === null) return;
    this.#show(step);
    if (target) target.scrollIntoView({ block: "start" });
    else this.#toTop();
    this.#doc.getElementById(`${step}-title`)?.focus({ preventScroll: true });
  }

  #show(id: string, save = true): void {
    for (const s of this.#sections) {
      if (s.id === id) s.removeAttribute("hidden");
      else s.setAttribute("hidden", "until-found");
    }
    for (const a of this.#doc.querySelectorAll<HTMLAnchorElement>("nav.steps a")) {
      if (a.getAttribute("href") === `#${id}`) a.setAttribute("aria-current", "step");
      else a.removeAttribute("aria-current");
    }
    if (!save) return;
    try {
      this.#store.setItem(this.#key, id);
    } catch {
      // Storage refused: the step is not remembered.
    }
  }

  /** The new step's top into view: the pane scrolls beside the workspace; in one column, the page does. */
  #toTop(): void {
    const a = this.#article;
    const overflow = this.#win.getComputedStyle(a).overflowY;
    if (overflow === "auto" || overflow === "scroll") a.scrollTop = 0;
    else if (a.getBoundingClientRect().top < 0) a.scrollIntoView({ block: "start" });
  }
}
```

`site/client/tasks.ts`: add a field and a constructor parameter, and report results.

```ts
  #onResult: (taskId: string, passed: boolean) => void;

  constructor(doc: Document, labId: string, store: Pick<Storage, "getItem" | "setItem">, onResult: (taskId: string, passed: boolean) => void = () => {}) {
    this.#doc = doc;
    this.#labId = labId;
    this.#store = store;
    this.#onResult = onResult;
    for (const [id, r] of Object.entries(loadResults(store, labId))) {
      this.#show(id, r.passed ? MSG.check.passed : MSG.check.notYet, r.passed, r.at, "");
      this.#onResult(id, r.passed);
    }
    // … the click handlers, unchanged
  }
```

In `#runOne`, inside `if (outcome.finished) { … }`, after the `#show(...)` call, add `this.#onResult(id, outcome.passed);`. A run that did not finish reports nothing.

`site/client/boot.ts`: import `Steps` and replace the `checks` line:

```ts
import { Steps } from "./steps.ts";
// …
// One step of the instructions at a time; stored Check results show at once, in their tasks and the step bar, before the machine boots.
const steps = Steps.start(document, window, config.id, pageStore);
const checks = new Checks(document, config.id, pageStore, (id, passed) => steps?.mark(id, passed));
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `node --test test/*.test.ts && ./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/tsc --noEmit -p site/client`
Expected: PASS.

Then build both sites and run the Chrome tests this task touches (outside the sandbox):

```bash
node site/build.ts && node site/build.ts --labs test/fixtures/labs --out out/site-fixture
node --test --test-concurrency=1 test/web/steps.test.ts test/web/page.test.ts test/web/build.test.ts test/web/checks.test.ts test/web/lifecycle.test.ts test/web/export.test.ts
```

Expected: PASS. (`test/web/budgets.test.ts` takes several minutes; run it in Task 6's full run.)

- [ ] **Step 5: Commit**

```bash
git add site/client/steps.ts site/client/tasks.ts site/client/boot.ts site/client/messages.ts test/client-steps.test.ts test/web/steps.test.ts test/web/checks.test.ts test/web/lifecycle.test.ts test/web/export.test.ts test/web/budgets.test.ts
git commit -m "Lab page: one step of the instructions at a time, with Check results in the step bar"
```

---

### Task 6: The instructions' look

**Files:**
- Modify: `site/style.css`
- Test: `test/web/steps.test.ts` (two assertions), full `npm run test:web`

**Interfaces:**
- Consumes: the markup contract (Task 4) and the client's attributes: `hidden="until-found"` on steps not shown, `aria-current="step"` on the step bar's current link, `data-result="passed|notyet"` on task links.
- Produces: the figure vocabulary classes (spec 4.6) the pilot figures use: `.node` (`.attacker`, `.victim`, `.server`), `.region` (`.highlight`), `.flow` (`.attack`, `.dashed`), `.head` (`.attack`), `.label-muted`, `.label-strong`, `.mono`.

Read `docs/superpowers/specs/2026-12-23-webseed-guided-instructions-design.md` section 4.4 to 4.6 and `/Users/lyk/.claude/skills/impeccable/reference/craft-floor.md` before editing.

- [ ] **Step 1: Write the failing assertions**

In `test/web/steps.test.ts`, test "a self-check answer opens in place, and Differs from SEED starts folded": after `assert.ok(await q.locator(".answer").isVisible());` add:

```ts
  assert.equal(await q.locator(".reveal .show").isVisible(), false, "the toggle says Hide answer once open");
  assert.ok(await q.locator(".reveal .hide").isVisible());
```

In the test "the step bar marks a task's last Check result…", before `await page.close();` add:

```ts
  assert.ok(await link.locator(".tick").isVisible(), "a passed task shows the drawn tick");
  assert.equal(await page.locator('nav.steps a[data-task="02"] .tick').isVisible(), false);
```

Run (outside the sandbox): `node site/build.ts --labs test/fixtures/labs --out out/site-fixture && node --test test/web/steps.test.ts`
Expected: FAIL on these assertions (no styles yet).

- [ ] **Step 2: Implement the stylesheet**

In `site/style.css`:

1. Add to the light `:root`: `--accent-soft: #e8f0fe;` and `--on-accent: #ffffff;`. Add to the dark `:root`: `--accent-soft: #1b2a41;` and `--on-accent: #0b1d3a;`.
2. Delete the old rules `.instructions { overflow-y: auto; padding: 1rem 1.5rem; border-right: 1px solid var(--line); }`, `.task { … }`, `.check { … }` and `.credit, .note { … }`. Keep `.note` only if `grep -n 'class="note"' site/render.ts` still finds it outside the lab page; the lab page's note is now inside `footer.credit`.
3. Add this block after the `.boot` rules:

```css
/* The instructions (guided instructions spec 4): a step bar, one step at a time, a calm reading column. */
.instructions { overflow-y: auto; padding: 0 1.75rem 2rem; border-right: 1px solid var(--line); line-height: 1.6; scrollbar-color: var(--line) transparent; }
.instructions ::selection { background: color-mix(in srgb, var(--accent) 28%, transparent); }
.instructions a { text-underline-offset: 0.15em; }
.instructions [id] { scroll-margin-top: 4.5rem; } /* clear of the sticky step bar */
.sr { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

.steps { position: sticky; top: 0; z-index: 1; margin: 0 -1.75rem; padding: 0.65rem 1.75rem; background: var(--bg); border-bottom: 1px solid var(--line); }
.steps ol { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0; padding: 0; list-style: none; }
.steps a { position: relative; display: inline-flex; align-items: center; justify-content: center; min-width: 2rem; height: 2rem; padding: 0 0.75rem; border: 1px solid var(--line); border-radius: 1rem; color: var(--fg); font-size: 0.875rem; line-height: 1; text-decoration: none; font-variant-numeric: tabular-nums; }
.steps a.task { padding: 0; }
.steps a:hover { border-color: var(--muted); }
.steps a[aria-current="step"] { background: var(--accent); border-color: var(--accent); color: var(--on-accent); font-weight: 600; }
.steps .tick { display: none; position: absolute; top: -0.3rem; right: -0.3rem; width: 0.95rem; height: 0.95rem; }
.steps .tick circle { fill: var(--ok); }
.steps .tick path { fill: none; stroke: var(--bg); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.steps a[data-result="passed"] .tick { display: block; }
.steps a[data-result="notyet"]::after { content: ""; position: absolute; top: -0.15rem; right: -0.15rem; width: 0.6rem; height: 0.6rem; border: 2px solid var(--bg); border-radius: 50%; background: var(--bad); }

.step { max-width: 68ch; padding-top: 1.5rem; }
.step[hidden] { padding: 0; } /* hidden="until-found" keeps the box, so it must take no room */
.step h2 { margin: 0 0 0.75rem; font-size: 1.5rem; line-height: 1.25; text-wrap: balance; }
.step h2:focus { outline: none; }
.step h2:focus-visible { outline: 3px solid var(--accent); outline-offset: 4px; }
.step h3 { margin: 2.25rem 0 0.6rem; font-size: 1.2rem; line-height: 1.3; text-wrap: balance; }
.step h4 { margin: 1.75rem 0 0.5rem; font-size: 1rem; }
.step p, .step ul, .step ol, .step table, .step pre { margin: 0 0 1rem; }
.step li + li { margin-top: 0.3rem; }
.goal { margin: 0 0 1.75rem; font-size: 1.125rem; line-height: 1.5; }
.step pre { padding: 0.75rem 1rem; border: 1px solid var(--line); border-radius: 6px; font-size: 0.875rem; line-height: 1.5; }
.step :not(pre) > code { padding: 0.1em 0.3em; border-radius: 4px; background: var(--panel); font-size: 0.875em; }
.step table { width: 100%; border-collapse: collapse; font-size: 0.95rem; }
.step th, .step td { padding: 0.45rem 0.75rem 0.45rem 0; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
.step th { font-weight: 600; border-bottom-color: var(--muted); }

.callout { margin: 0 0 1.25rem; padding: 0.85rem 1rem; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); }
.callout.questions { background: var(--accent-soft); border-color: color-mix(in srgb, var(--accent) 35%, var(--line)); }
.callout-label { margin: 0 0 0.35rem; font-size: 0.875rem; font-weight: 600; }
.callout.differs .callout-label { color: var(--muted); }
.callout pre, details.differs pre { background: var(--bg); }
.callout > :last-child, details.differs > :last-child, .selfcheck .answer > :last-child, .check-note > :last-child { margin-bottom: 0; }
details.differs { margin: 0 0 1.25rem; padding: 0 1rem; border: 1px solid var(--line); border-radius: 8px; }
details.differs > summary { padding: 0.6rem 0; color: var(--muted); font-size: 0.875rem; cursor: pointer; }
details.differs[open] { padding-bottom: 0.85rem; }

.selfcheck { padding: 0.8rem 0; border-bottom: 1px solid var(--line); }
:not(.selfcheck) + .selfcheck { border-top: 1px solid var(--line); }
.selfcheck + :not(.selfcheck) { margin-top: 1.25rem; }
.selfcheck > summary { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0.25rem 1rem; list-style: none; cursor: pointer; }
.selfcheck > summary::-webkit-details-marker { display: none; }
.selfcheck .q { flex: 1 1 18rem; font-weight: 600; }
.selfcheck .reveal { color: var(--accent); font-size: 0.875rem; white-space: nowrap; }
.selfcheck summary:hover .reveal { text-decoration: underline; }
.reveal .hide, .selfcheck[open] .reveal .show { display: none; }
.selfcheck[open] .reveal .hide { display: inline; }
.selfcheck .answer { margin-top: 0.6rem; }

.fig { margin: 1.75rem 0; padding: 1rem 0.75rem; border: 1px solid var(--line); border-radius: 8px; overflow-x: auto; }
.fig svg { display: block; width: 100%; min-width: 24rem; height: auto; }
.fig figcaption { margin-top: 0.75rem; color: var(--muted); font-size: 0.875rem; text-align: center; }
/* The figure vocabulary (spec 4.6): a figure takes every colour from these classes, so it follows light and dark. */
.fig text { fill: var(--fg); font: 14px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
.fig .label-muted { fill: var(--muted); }
.fig .label-strong { font-weight: 600; }
.fig .mono { font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; font-size: 13px; }
.fig .node, .fig .region { fill: var(--panel); stroke: var(--line); stroke-width: 1.5; }
.fig .node.attacker { stroke: var(--bad); }
.fig .node.victim { stroke: var(--accent); }
.fig .node.server { stroke: var(--muted); }
.fig .region.highlight { fill: var(--accent-soft); stroke: var(--accent); }
.fig .flow { fill: none; stroke: var(--fg); stroke-width: 1.5; }
.fig .flow.attack { stroke: var(--bad); }
.fig .flow.dashed { stroke-dasharray: 5 4; }
.fig .head { fill: var(--fg); }
.fig .head.attack { fill: var(--bad); }

.check { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; margin: 2rem 0 0; padding: 1rem; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); }
.check-note { flex-basis: 100%; color: var(--muted); font-size: 0.9rem; }
.check button { border-color: var(--accent); background: var(--accent); color: var(--on-accent); font-weight: 600; }

.pager { display: flex; gap: 1rem; margin: 2.5rem 0 0; padding-top: 1rem; border-top: 1px solid var(--line); }
.pager a { display: flex; flex-direction: column; gap: 0.1rem; max-width: 48%; text-decoration: none; }
.pager .next { margin-left: auto; text-align: right; }
.pager small { color: var(--muted); font-size: 0.8125rem; }
.pager span { font-weight: 600; }
.pager a:hover span { text-decoration: underline; }

.instructions > .credit { max-width: 68ch; margin: 2.5rem 0 0; color: var(--muted); font-size: 0.85rem; }
.credit p { margin: 0 0 0.5rem; }

@media print {
  .step[hidden] { display: block; content-visibility: visible; padding-top: 1.5rem; }
  .steps, .pager { display: none; }
}
```

4. Change `.result pre { … }` to add `background: var(--bg);`.
5. In the `@media (max-width: 60rem)` block, add:

```css
  .instructions { overflow: visible; padding: 0 1.25rem 1.5rem; } /* the page scrolls, so the step bar sticks to the viewport */
  .steps { margin: 0 -1.25rem; padding: 0.6rem 1.25rem; }
```

- [ ] **Step 3: Run the tests to see them pass**

Outside the sandbox: `node site/build.ts && node site/build.ts --labs test/fixtures/labs --out out/site-fixture && node --test test/web/steps.test.ts`
Expected: PASS.

- [ ] **Step 4: Look at it**

Write this screenshot script to `out/shots.mjs` (git-ignored; it lives under `out/` so it finds `playwright-core`):

```js
// node out/shots.mjs URL PREFIX: the URL at 1440x900 and 390x844, light and dark, into PREFIX-<scheme>-<width>.png.
import { chromium } from "playwright-core";
const [url, prefix] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome" });
for (const colorScheme of ["light", "dark"]) {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, colorScheme });
    await page.route("**/disk/**", (route) => route.abort());
    await page.goto(url);
    await page.waitForFunction(() => crossOriginIsolated, null, { timeout: 15_000 }).catch(() => {});
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${prefix}-${colorScheme}-${width}.png` });
    await page.close();
  }
}
await browser.close();
```

Serve each site in the background (`node site/serve.ts out/site-fixture 8091`, `node site/serve.ts out/site 8092`). Take shots of:
- `http://127.0.0.1:8091/labs/guided/#concepts`, `#environment` and `#task-01` (with a self-check opened: add `await page.locator("details.selfcheck summary").first().click()` for one extra shot)
- `http://127.0.0.1:8092/labs/xss/#task-04` and `http://127.0.0.1:8092/labs/secret-key-encryption/#introduction` (unguided labs: open Differs notes, tables, code)

Open every image with the Read tool. Check, and fix in the stylesheet:
- contrast (body text, muted text, the current step's number on the accent, the Questions panel);
- the step bar on one line for the guided fixture at 1440, wrapping cleanly at 390, and sticky while a long step scrolls;
- more space above a heading than below; the goal reads as a lede; the pager at the foot of every step;
- the figure's text is legible and its colours change with the scheme;
- the tick and the not-yet dot sit on the task pill's corner without clipping (shoot `#task-02` after setting a result in `localStorage`, as the steps test does);
- nothing overflows the column at 390 except a figure or `pre`, which scroll inside their frames.

Stop both servers by their process id.

- [ ] **Step 5: Run the full Chrome suite**

Outside the sandbox: `npm run test:web` (builds both sites, then every Chrome test, including the budgets: several minutes).
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add site/style.css test/web/steps.test.ts
git commit -m "Lab page: the instructions' reading column, step bar, callouts, self-checks and figure styles"
```

---

### Tasks 7 to 10: The pilot labs' content

These four tasks are the same work on four labs. Each is its own task, in this order: **Task 7** Secret-Key Encryption, **Task 8** Buffer Overflow (arm64), **Task 9** ARP Cache Poisoning, **Task 10** XSS. The per-lab specifics follow the shared steps.

**Files (for lab `<id>`):**
- Create: `labs/<id>/learn.md`, `labs/<id>/figures/<figure>.svg`
- Modify: `labs/<id>/intro.md`, `labs/<id>/tasks/*.md`, `labs/<id>/lab.json` (a `goal` for every task)
- Modify: `test/labs-content.test.ts` (Task 7 adds the test; Tasks 8 to 10 add their lab to `GUIDED`)

**Interfaces:**
- Consumes: the conventions (spec 3.3), the figure vocabulary (spec 4.6, Task 6), `isGuided` (Task 1).

**Sources to read first:** the lab's own `intro.md`, `tasks/*.md`, `lab.json` and `checks/*.sh`; SEED's handout for the lab under `out/seed-labs-8b96144/` (find it with `ls out/seed-labs-8b96144/category-*/`; read the `.tex` handout's overview and background sections; read only, never run anything there); the spec sections 3 and 5; `PRODUCT.md`.

- [ ] **Step 1 (Task 7 only): Write the content test**

Add to `test/labs-content.test.ts` (and `import { isGuided, LABS_DIR, loadLabs } from "../src/lab/load.ts";`):

````ts
/** The labs with a Concepts step (guided instructions spec 5); each pilot task adds its lab. */
const GUIDED = ["secret-key-encryption"];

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
  }
});
````

Tasks 8 to 10: add the lab's id to `GUIDED`.

Run: `node --test test/labs-content.test.ts`
Expected: FAIL: "`<id>` is guided".

- [ ] **Step 2: Write `learn.md`**

Follow spec 3.1 exactly. The structure:

```markdown
<the lab's overview: the first paragraph(s) of intro.md, moved here and edited to read as an opening>

### <concept 1>
… three to five concept sections, about 150 words each at most …

![<alt text: what the figure shows, as a sentence>](figures/<figure>.svg "<caption>")

### Key terms

- **Term**: definition.
… four to eight …

### Check yourself

```question
<a question about the ideas>
---
<its answer, two to four sentences>
```
… three to five …

<optional last line: further reading, e.g. the SEED book's chapter, as plain text>
```

Rules:
- Write for a student new to the topic: explain why things work, from first principles, with one short concrete example where it helps. Plain Australian English, "you", short sentences.
- **No answers.** Explain mechanisms at textbook level. Never give this lab's payloads, addresses, offsets, keys or attack steps, or the answers to its report questions or Checks. Self-check questions use examples other than the lab's own tasks (a different message, program, network or site), so they teach the idea without answering the lab.
- Be accurate. Check each technical claim against SEED's handout and the lab's own files. Where you are unsure, leave the claim out. The user, a security professor, reviews the pilot.
- 600 to 1000 words in all (the content test counts every word in the file).

- [ ] **Step 3: Draw the figure**

`labs/<id>/figures/<figure>.svg`: hand-written SVG, `viewBox` about 480 units wide (height as needed, at most about 320). It passes `site/figure.ts`: only the allowed elements and attributes; no `style`, colours or fonts in the file; colour only through the vocabulary classes (spec 4.6). Text is 14 units (the stylesheet's default) and short: labels of one to four words. Use `.mono` only for addresses or code. Arrowheads are `<marker>` elements in `<defs>` whose path has class `head` (or `head attack`), as in `test/fixtures/labs/guided/figures/demo.svg`. Show one idea, with the reading order left to right or top to bottom.

- [ ] **Step 4: Restructure `intro.md`, the tasks and `lab.json`**

- `intro.md`: the overview is now in `learn.md`; what remains is the environment (files, hosts and addresses, accounts, services, how the Checks behave). Use `###` headings (for example `### Files`, `### Hosts`, `### Accounts`, `### The Checks`) where the text has more than one topic. Remove any `##` heading.
- **Differs from SEED notes** (in `intro.md` and every task): move every practical instruction a student needs out of the note, into the running text, or into a `> **Note:** …` callout. Examples: how to view a picture, where a log is, how to restart a service, which tab to use. Move what a Check does and needs into the task's `> **Check:** …` note. What stays in "Differs from SEED" is only how WebSeed differs from SEED's handout. Drop a note if nothing is left.
- **Check notes:** every task with `"check": true` ends with one `> **Check:** …` note: what the Check tests, and anything the student must not do while it runs. Take the wording from the task's existing notes and `checks/NN.sh`; never say how to pass.
- **Questions:** where a task lists questions for the lab report (a `### Questions` heading, or a list of "**Question N:**" items), make them one `> **Questions:** …` callout, keeping SEED's wording and numbering. Keep a question that sits inside a step of the instructions where it is.
- Everything else in the task text stays as it is: SEED's steps, commands, code, numbering and headings.
- `lab.json`: a `goal` for every task, one sentence, at most 160 characters, plain text (no backticks), saying what the student achieves, in the voice of the examples in spec 3.5 and this plan's per-lab notes.

- [ ] **Step 5: Run the tests**

Run: `node --test test/*.test.ts && ./node_modules/.bin/tsc --noEmit`
Expected: PASS: the content test, the renderer (figure safety, headings, Check notes) and the loader (goals).

- [ ] **Step 6: Look at it**

Outside the sandbox: `node site/build.ts`, serve `out/site` on a free port in the background, and run `node out/shots.mjs` (from Task 6) for `/labs/<id>/#concepts`, `#environment` and two task steps (one with a Check note and one with Questions, where the lab has them). Also shoot the Concepts step scrolled to its figure: in a copy of the script, call `await page.locator(".fig").scrollIntoViewIfNeeded()` before the screenshot. Open every image with the Read tool and check:
- the figure reads at 1440 and 390, in light and dark, with nothing clipped or overlapping;
- the Concepts step opens with the overview, then reads as short sections, not a wall;
- the Check note sits in the Check box; Differs from SEED is folded; the Questions panel stands out.
Fix and re-shoot until right. Stop the server by its process id.

- [ ] **Step 7: Commit**

```bash
git add labs/<id> test/labs-content.test.ts
git commit -m "<Lab title>: a Concepts step, task goals, Check notes and folded SEED notes"
```

#### Per-lab notes

**Task 7: `secret-key-encryption`** (crypto). Figure `figures/ecb-cbc.svg`: two rows. ECB: three plaintext blocks, each into its own "AES with key K" box, each giving a ciphertext block, with no links between them. CBC: an IV and three plaintext blocks; each plaintext block is XORed (a small ⊕ drawn as a circle with a cross, in SVG) with the previous ciphertext block (the IV for the first), then encrypted. Caption: "ECB encrypts each block alone; CBC chains each block to the one before." Concept sections: secret-key encryption (one shared key; the algorithm is public, the key is secret); substitution ciphers and why letter frequencies break them; block ciphers (AES: 128-bit blocks, the same input and key give the same output); modes of operation (ECB, CBC, and the stream modes CFB, OFB and CTR); padding and initial vectors (PKCS#7 padding fills the last block; an IV must not repeat, and in CBC must not be predictable). Goal example for Task 3: "Encrypt a picture with ECB and with CBC, and compare what each leaves visible."

**Task 8: `buffer-overflow-arm64`** (software). Figure `figures/arm64-stack.svg`: two stack frames, higher addresses at the top. The caller's frame is above, holding its locals; at its bottom (lowest addresses) are its saved frame pointer and link register (x29, x30), the frame record. The vulnerable function's frame is below, with its own frame record at its bottom and its buffer above that. An arrow from the buffer points upward ("the overflow writes upward") into the caller's frame record. Label the caller's saved x30 as "return address used when the caller returns". Check the layout against SEED's ARM64 handout and the lab's `server-code/stack.c` before drawing. On arm64 a function's own saved x30 sits below its locals, so an overflow reaches the caller's saved return address, not the function's own. Concept sections: a running program's memory (code, data, heap, stack; the stack grows toward lower addresses); function calls on arm64 (`bl` puts the return address in x30; a function that calls others saves x29 and x30 on the stack and restores them before `ret`); how an overflow changes control flow (copying more than the buffer holds overwrites what lies above it, including a saved return address); shellcode (machine code that starts a shell, with no zero bytes when it is copied as a string); countermeasures (ASLR, stack canaries, non-executable stacks). No offsets, addresses or exploit layout for this lab's servers.

**Task 9: `arp-cache-poisoning`** (network). Figure `figures/arp-mitm.svg`: hosts A and B and the attacker M on one LAN (a switch). Before: A's ARP cache maps B's IP to B's MAC. M sends a forged ARP message (attack colour). After: A's cache maps B's IP to M's MAC, and A's traffic for B goes through M (dashed attack flow), which forwards it on to B. Use labels such as "B's IP → M's MAC", not this lab's addresses. Caption: "A forged ARP message puts the attacker between A and B." Concept sections: IP addresses and MAC addresses (a LAN delivers frames by MAC address); ARP (a broadcast request "who has this IP?", a reply with the MAC, a cache that keeps answers for a while); why ARP trusts anyone (no authentication: hosts update their caches from replies, requests and gratuitous messages); man in the middle (poison both directions, forward packets so the connection lives, and read or change them on the way); defences (static entries, switch features such as Dynamic ARP Inspection, detection, and encryption at higher layers such as TLS and SSH).

**Task 10: `xss`** (web). Figure `figures/stored-xss.svg`: three parties: the attacker's browser (attacker), the web server (server), and the victim's browser (victim). (1) The attacker saves a script into their profile on the server. (2) The victim views that profile. (3) The server sends the page with the script inside. (4) The script runs in the victim's browser, as the site's own code, and sends a request to the server with the victim's session (attack colour). Caption: "Stored XSS: the site serves the attacker's script to every visitor." Concept sections: origins and the same-origin policy; cookies and sessions (a session cookie identifies a logged-in user and goes with every request to the site); cross-site scripting (a site puts untrusted input into its pages unencoded, so the browser runs it as the site's code; stored and reflected XSS); what an injected script can do (read the page and any cookie not marked HttpOnly, send requests as the user with the page's own tokens, change the page; a worm copies itself into each victim's content); defences (encode output, filter input, HttpOnly cookies, Content Security Policy). The self-check must not explain Elgg's request format, its tokens, or any part of this lab's worm.

---

### Task 11: Documentation and the whole check

**Files:**
- Modify: `docs/superpowers/specs/2026-12-17-webseed-design.md` (section 8.2), `labs/README.md`, `README.md` (the `site/` line under Layout)

- [ ] **Step 1: Spec 8.2**

Replace the bullet "- **Left: instructions.** The lab's introduction and tasks, prerendered. Each task with a check has a Check button and its last result (passed, or the hint with a time)." with:

```markdown
- **Left: instructions,** prerendered, as steps: Concepts (in a guided lab: the ideas the lab relies on, a figure, key terms and a self-check), Lab environment (or an unguided lab's Introduction), then each task with its goal. A step bar at the top shows where the student is and each task's last Check result; Back and Next end every step. One step shows at a time, from the URL's hash; without JavaScript every step shows in order. Each task with a check has a Check box: what the Check does, the button, and its last result (passed, or the hint with a time). Details: `2026-12-23-webseed-guided-instructions-design.md`.
```

- [ ] **Step 2: `labs/README.md`**

In "### Files", replace the `intro.md` bullet with:

```markdown
- `learn.md` (a guided lab): the Concepts step (guided instructions spec 3.1): the lab's overview, three to five short `###` sections on the ideas it relies on, one figure, `### Key terms` and `### Check yourself` with three to five `question` blocks; 600 to 1000 words; no answers to the lab. A lab with `learn.md` needs a `goal` for every task.
- `intro.md`: the Lab environment step: where the files are (`~/lab`), the hosts and their addresses, accounts, the tools, how the Checks behave, and one lab-wide `> **Differs from SEED:** …` box. In a guided lab its headings are `###`; in other labs it also opens with what the student does.
- `figures/<name>.svg`: a guided lab's figures, inlined into the page. Only plain drawing passes the build (spec 3.4): no colours, styles, scripts or links; colours come from the stylesheet's figure classes (`.node`, `.region`, `.flow`, `.head`, …).
```

In the `lab.json` bullet, after "`check: true` only where `checks/<id>.sh` exists." add: "`goal`: one plain sentence, at most 160 characters, saying what the student achieves (required in a guided lab)."

After the `tasks/NN-slug.md` bullet, add:

````markdown
- Markdown conventions (spec 3.3): `> **Questions:** …` (the task's questions for the report), `> **Check:** …` (what the task's Check does, shown in its Check box; once, in a task with a Check), `> **Note:** …` (a practical note) and `> **Differs from SEED:** …` (folded in a guided lab, so it holds only differences from SEED). A self-check question is a fenced block:

  ```question
  The question?
  ---
  The answer.
  ```
````

Keep every other line of `labs/README.md` as it is (`test/vm/web-helpers.test.ts` reads parts of it).

- [ ] **Step 3: `README.md`**

In "## Layout", change the `site/` line to: "- `site/` is the static site: `build.ts`, `render.ts` (pages), `instructions.ts` (a lab's instructions as steps), `markdown.ts` (lab Markdown and its conventions), `figure.ts` (figures), `serve.ts` (a local server that behaves like GitHub Pages), `sw.js` and `client/` (the lab page's code)."

- [ ] **Step 4: Run everything**

```bash
node --test test/*.test.ts
./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/tsc --noEmit -p site/client
npm run test:web
```

The last runs outside the sandbox. Expected: all PASS. The VM suite is unaffected (no guest file changed; `lab.json`'s `goal` is the only bundle change and the guest does not read it), so it is not run.

- [ ] **Step 5: Commit**

```bash
git add docs/superpowers/specs/2026-12-17-webseed-design.md labs/README.md README.md
git commit -m "Docs: guided instructions in the spec, the lab package guide and the README"
```
