# WebSeed Plan 2: Website, Service Worker and Deploy

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build WebSeed's static website, where each lab page boots the lab machine in the student's browser with terminals, Check, Export and Reset. Test it in Chrome against the built disk, measure the browser half of spike S1, set up CI and deployment to GitHub Pages, and link it from the personal site.

**Architecture:** `site/build.ts` renders static HTML from the lab packages with Markdown rendered at build time, and copies in the content-hashed disk, the unkernel SDK and the terminal (wterm). It bundles one small client with esbuild. In the browser the client:
1. checks support;
2. makes the page cross-origin isolated through a tiny service worker;
3. takes a Web Lock per lab;
4. boots unkernel in a worker, with the disk over HTTP, an OPFS data disk per lab and the lab bundle mounted at `/opt/seed/lab`;
5. runs `setup.sh`, and drives terminals, Checks, Export and Reset through `vm.spawn()` and `vm.exec()`.

Everything a lab runs, including Export's archive, runs in the guest (R1). Chrome tests run through `playwright-core` against a local server that behaves like GitHub Pages.

**Tech Stack:**
- Node ≥ 24.20 and TypeScript, run by Node's type stripping for host code.
- `node:test`.
- unkernel `0.3.0-261211-8c60aa6` (`unkernel/web` in the page).
- `@wterm/dom` (terminal; shipped).
- `esbuild` (bundles the client; build only).
- `marked` (Markdown; build only).
- `playwright-core` with the installed Google Chrome (tests only).
- GitHub Actions and GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-17-webseed-design.md`. Read sections 1 to 4, 8, 10, 12 and 13 before starting any task.

**Plan 1** (merged) built the disk, the lab toolchain (`src/lab/`, `src/vm/`) and the three pilot labs. Its plan is `docs/superpowers/plans/2026-12-18-disk-and-lab-toolchain.md`. **Plan 3** covers the web labs and Firefox (S3). It also covers these items, deferred from Plan 1's final review:
- whether `lab.sh` ships in bundles;
- shared VM test helpers;
- a lab-authoring checklist;
- one shared safe directory walker.

## Global Constraints

- **R1. Everything runs inside unkernel.** Every program a lab uses runs in the guest, including setup, Checks and Export's archive. The page only hosts unkernel and shows its terminals.
- **R2. Nobody installs anything.**
  - Students install nothing.
  - Maintainers need only Node and `npm install`. CI builds the disk and deploys the site.
- **R3. Lightweight.**
  - No UI framework, server, web fonts, analytics, containers or machine snapshots.
  - One stylesheet, one client bundle, system fonts.
  - Build-time tools (`esbuild`, `marked`) never reach the page.
- **R4. Fast.** Spec section 10, measured by the tests:
  - page code (HTML, CSS and client JS, compressed, excluding the SDK and terminal): at most 100 KB, or 150 KB for web labs;
  - at most 40 MB fetched before the first prompt;
  - first prompt within 15 s on a first visit and 3 s warm;
  - `setup.sh` within 5 s (crypto, software), 10 s (network) or 60 s (web);
  - a typical Check within 5 s.
- **R5. Self-contained.** A page requests nothing from any host but its own origin. Links to other sites are fine, because a link is not a request.
- **Pins.**
  - unkernel stays exactly `0.3.0-261211-8c60aa6`.
  - New dependencies are pinned to exact versions: `@wterm/dom` (dependency), and `esbuild`, `marked` and `playwright-core` (dev dependencies).
  - If safe-chain refuses a version for its minimum package age, install the newest version it allows (`npm view PKG versions` lists them), pin that exactly, and say so in the report.
- **TypeScript.**
  - Host code runs through Node's type stripping, and client code is bundled by esbuild.
  - Imports carry `.ts` extensions, and types are imported with `import type` or `type` specifiers.
  - No enums, namespaces or constructor parameter properties.
  - Client modules that host tests import must not import `unkernel/web` or `@wterm/dom` at run time; type-only imports are fine.
- **Guest scripts** are bash (`#!/bin/bash`). In bash with `set -o pipefail`, never end a pipeline with `grep -q`.
- **Student-facing text.**
  - Plain Australian English, with no inflated claims.
  - All of the client's messages live in `site/client/messages.ts`.
  - Text from the guest (hints, setup output, error messages) is untrusted. It is shown with `textContent` or written to a terminal, never as HTML, and is passed through `cleanText()` (Task 1).
- **No answers in public.**
  - Reference solutions never go in this repository; `solutions/` is a separate private repository, ignored here.
  - Public tests may make a Check pass only in the fixture lab `test/fixtures/labs/hello`, never in a real lab.
- **Outputs.** Build outputs go to `out/` (git-ignored), and temporary files to `os.tmpdir()`.
- **Sandbox and time.**
  - These need the network: `npm install`, `npm view` and the disk build. `npm` goes through safe-chain, which must write to `~/.safe-chain`.
  - These need local sockets and the VM: anything that boots unkernel under Node (`site/build.ts` when lab programs are stale, `test/vm`), the local server and Chrome (`test/web`).
  - Run all of these outside the sandbox. Run the disk build (about 35 minutes) and long test files in the background.
  - The `gh` CLI is blocked in this project by a local hook; never use it locally.
- **Git.** Commits are signed by the user's git config. Never pass `--no-gpg-sign`, never change git config, and never delete `.git/index.lock`. Every commit message ends with the `Co-Authored-By:` line of the model that wrote it (the examples below show `Claude Opus 5.5 <noreply@anthropic.com>`).
- **Run commands directly.** Run tests with `node --test …` and type-check with `./node_modules/.bin/tsc …`, not through `npm run`. `npm` goes through the safe-chain proxy; the `npm run` scripts below exist for maintainers.

## Decisions made while planning (2026-12-19)

These refine the spec. Each task that touches the spec records its change there.

1. **Without the service worker, the machine still runs in a worker, on one CPU.** It does not run inline, because the OPFS data disk needs a dedicated worker (`DataDiskSpec.backend` "opfs", unkernel typings). Spec 8.8 says "inline"; Task 5 corrects it.
2. **The deployed disk is named by its sha256** (`/disk/seed-<first 16 hex>.erofs`), as spec 5.3 already says. The SDK is under `/sdk/<unkernel version>/` and the terminal under `/vendor/wterm-<version>/`. The client, the stylesheet and each lab bundle are `name-<hash>`.
3. **The terminal ships as a separate vendor module** with its wasm served as a file (`wasmUrl`), so its size does not count as our page code, like the SDK's. It is counted in the fetch budget.
4. **Build-time and test-only packages are allowed:** `esbuild`, `marked` and `playwright-core`. They never reach the page. `playwright-core` uses the installed Google Chrome (`channel: "chrome"`) and downloads no browser. GitHub's Ubuntu runners have Chrome.
5. **CI layout.**
   - `.github/workflows/ci.yml` runs the type-check and host tests on every push and pull request.
   - `.github/workflows/deploy.yml` runs on `main`. Its `disk` job builds the disk only when no release `disk-<id>` exists for the inputs' id. It then runs the VM and Chrome tests and deploys to Pages.
   - This replaces the spec's `disk.yml`, and its cached provisioned data disk: the release keyed by the input id serves that purpose.
6. **Two banners from spec 12 wait for an SDK signal:**
   - unkernel's safe mode;
   - "the machine lost its connection to the disk".

   In worker mode, unkernel `0.3.0-261211-8c60aa6` tells the page neither when the upper layer is broken nor when the distro disk's HTTP reads fail; the guest just sees I/O errors (checked in the typings, 2026-12-19). `onDiskError` reports only failed saves of the data disk, such as a full quota, and gets a banner.

   A changed disk is detected by the page itself: it compares the disk's sha256 with the one it saw last. A machine that stops because of disk errors shows the "stopped" banner with Restart.
7. **`setup.sh`'s output appears in the first terminal only when it fails.** It runs alongside the shells, as spec 10 requires ("The shell prompt appears before `setup.sh` finishes"). Writing a successful setup's output into a live shell would only clutter it.
8. **Host tabs run `seedsh <host>` as root.** This gives `root@<host>`, as in SEED's containers, without relying on sudo.
9. **`sw.js` is plain JavaScript** (about 20 lines), so the build needs no worker type library.
10. **The GitHub organisation, the first push, the Pages deployment and the personal-site link need the user.** Tasks 12 and 13 stop and ask before any outward-facing step.
11. **One item deferred from Plan 1 is a question for unkernel's authors, not code:** does `nodeFs` follow guest-made symlinks in intermediate path components? Asking upstream is outward-facing, so the controller lists it for the user at the end of the plan. Plan 2 does not depend on the answer: the page mounts a file tree (`FsTree`), not `nodeFs`.

## File Structure

```
WebSeed/
├── package.json, tsconfig.json, README.md        (modified)
├── src/
│   ├── budgets.ts            + pageCodeBytes
│   ├── lab/
│   │   ├── check.ts          NEW: check command, hint cleaning (shared by Node and the page)
│   │   ├── bundle-tree.ts    NEW: Bundle types + bundleToTree (browser-safe)
│   │   └── bundle.ts         makeBundle, re-exports bundle-tree
│   └── vm/lab.ts             uses check.ts; prebuilt stamp keyed on disk.json's sha256
├── disk/
│   ├── provision.sh          seed's uid pinned to 1001
│   └── id.ts                 NEW: the disk's input id (build.ts and CI)
├── scripts/
│   ├── disk-id.ts            NEW: prints the disk id
│   └── update-measured.ts    NEW: copies browser download sizes into site/measured.json
├── site/
│   ├── build.ts              NEW: builds out/site (or --labs/--out)
│   ├── render.ts             NEW: pages as HTML (pure)
│   ├── serve.ts              NEW: Pages-like static server (Range, ETag), counts bytes
│   ├── style.css             NEW: the one stylesheet
│   ├── sw.js                 NEW: COOP/COEP on page loads only
│   ├── measured.json         NEW (Task 10): first-visit download sizes for the home page
│   ├── vendor/wterm.ts       NEW: esbuild entry for the terminal vendor module
│   ├── guest/export.sh       NEW: builds the Export archive in the guest
│   └── client/
│       ├── tsconfig.json     NEW: DOM types, no Node types
│       ├── env.d.ts          "*.sh" imports are text
│       ├── boot.ts           entry: support, isolation, lock, machine, wiring
│       ├── config.ts         PageConfig, readConfig, scriptJson
│       ├── messages.ts       every student-facing message
│       ├── ui.ts             state line, banner, notices
│       ├── isolation.ts      service worker registration, one reload
│       ├── lock.ts           Web Lock per lab
│       ├── storage.ts        OPFS/persist plan, disk-changed check
│       ├── machine.ts        createKernel options
│       ├── transcript.ts     per-tab output for Export (2 MB)
│       ├── terminals.ts      terminal tabs (wterm + vm.spawn)
│       ├── results.ts        stored Check results
│       ├── tasks.ts          Check buttons
│       ├── export-files.ts   archive name, meta.json, page files
│       ├── archive.ts        stages files and runs export.sh
│       ├── export.ts         Export button and download
│       └── reset.ts          Reset lab
├── test/
│   ├── *.test.ts             host tests (new: check, prebuilt-stamp, render, client-*, disk-id)
│   ├── vm/export.test.ts     NEW: export.sh in the guest
│   └── web/                  NEW: Chrome tests (support.ts, serve, build, page, isolation,
│                             workspace, checks, export, lifecycle, budgets)
└── .github/workflows/        NEW: ci.yml, deploy.yml
```

`npm` scripts after this plan:

```json
"test": "node --test test/*.test.ts",
"test:vm": "node scripts/build-labs.ts && node --test --test-concurrency=1 test/vm/*.test.ts",
"test:web": "node site/build.ts && node site/build.ts --labs test/fixtures/labs --out out/site-fixture && node --test --test-concurrency=1 test/web/*.test.ts",
"typecheck": "tsc --noEmit && tsc --noEmit -p site/client",
"disk:build": "node disk/build.ts",
"labs:build": "node scripts/build-labs.ts",
"site:build": "node site/build.ts",
"site:serve": "node site/serve.ts out/site 8080"
```

---

### Task 1: Dependencies and the modules shared by Node and the page

**Files:**
- Modify: `package.json` (dependencies; `typecheck` script)
- Create: `src/lab/check.ts`, `src/lab/bundle-tree.ts`, `site/client/tsconfig.json`
- Modify: `src/lab/bundle.ts` (move the tree half out), `src/vm/lab.ts` (use `check.ts`), `tsconfig.json` (include `site`)
- Test: `test/check.test.ts`. The existing `test/bundle.test.ts` must still pass unchanged.

**Interfaces:**
- Consumes: `src/vm/lab.ts` `runCheck(m, id)` (Plan 1), `src/lab/bundle.ts` `makeBundle`, `bundleToTree`.
- Produces:
  - `src/lab/check.ts`: `CHECK_TIMEOUT_MS = 30_000`, `HINT_LINES = 20`, `HINT_MAX_BYTES = 4096`, `TIMEOUT_HINT: string`, `interface CheckResult { passed: boolean; hint: string; ms: number }`, `checkCommand(id: string): [string, string[]]`, `cleanText(text: string, maxBytes?: number): string`, `capBytes(text: string, maxBytes: number): string`, `checkHint(stdout: string, stderr: string): string`.
  - `src/lab/bundle-tree.ts`: `interface BundleFile`, `interface Bundle`, `bundleToTree(bundle: Bundle): FsTree`. It has no Node imports.
  - `src/lab/bundle.ts` re-exports these, so existing imports keep working.
  - `site/client/tsconfig.json` for the browser code.

- [ ] **Step 1: Install the dependencies**

Run outside the sandbox (network and safe-chain):

```bash
npm install --save-exact @wterm/dom@0.6.1
npm install --save-dev --save-exact esbuild@0.28.2 marked@18.4.2 playwright-core@1.66.0
```

Expected: `package.json` gains `"@wterm/dom": "0.6.1"` under `dependencies`, and the three dev dependencies with exact versions. If safe-chain suppresses a version for its minimum age, install the newest version it allows and pin that exactly (Global Constraints). `node_modules/@wterm/core/wasm/wterm.wasm` and `node_modules/@wterm/dom/src/terminal.css` must exist:

```bash
ls node_modules/@wterm/core/wasm/wterm.wasm node_modules/@wterm/dom/src/terminal.css
```

- [ ] **Step 2: Write the failing test** `test/check.test.ts`

```ts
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
  assert.equal(TIMEOUT_HINT, "The check did not finish within 30 s.");
});
```

- [ ] **Step 3: Run it to see it fail**

Run: `node --test test/check.test.ts`
Expected: FAIL, `Cannot find module '.../src/lab/check.ts'`.

- [ ] **Step 4: Write `src/lab/check.ts`**

```ts
// What a Check runs and how its output becomes the hint (spec 6 and 8.5).
// Shared by the Node runtime (src/vm/lab.ts) and the page (site/client/tasks.ts).

/** A check's run limit. exec()'s own timeout limits only the connection, so callers abort the run with a signal. */
export const CHECK_TIMEOUT_MS = 30_000;
export const HINT_LINES = 20;
/** The hint is untrusted guest output: at most this many UTF-8 bytes of it reach the page. */
export const HINT_MAX_BYTES = 4096;
export const TIMEOUT_HINT = `The check did not finish within ${CHECK_TIMEOUT_MS / 1000} s.`;

export interface CheckResult {
  passed: boolean;
  /**
   * The first HINT_LINES lines of the check's output, cleaned by cleanText()
   * and capped at HINT_MAX_BYTES. It is still untrusted guest output: render it
   * as text, never as HTML.
   */
  hint: string;
  ms: number;
}

/** The program and arguments that run check `id`, as root in the guest. */
export function checkCommand(id: string): [string, string[]] {
  if (!/^[0-9]{2}$/.test(id)) throw new Error(`bad check id: ${JSON.stringify(id)}`);
  return ["bash", [`/opt/seed/lab/checks/${id}.sh`]];
}

// CSI (ESC [ ... final byte), OSC (ESC ] ... BEL or ESC \), and other two-byte ESC sequences.
const ESCAPES = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)?|\x1b[@-Z\\-_]/g;
// C0 controls except tab and newline, DEL, and C1 controls.
const CONTROLS = /[\x00-\x08\x0b-\x1f\x7f-\x9f]/g;

/** Text safe to show: escape sequences and control characters removed, line ends as "\n", at most `maxBytes` UTF-8 bytes. */
export function cleanText(text: string, maxBytes = HINT_MAX_BYTES): string {
  const clean = text.replace(/\r\n?/g, "\n").replace(ESCAPES, "").replace(CONTROLS, "");
  return capBytes(clean, maxBytes);
}

/** The longest prefix of `text` of at most `maxBytes` UTF-8 bytes that does not split a character. */
export function capBytes(text: string, maxBytes: number): string {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length <= maxBytes) return text;
  let end = maxBytes;
  // bytes[end] is the first byte left out; while it continues a character, cut before that character.
  while (end > 0 && (bytes[end] & 0xc0) === 0x80) end--;
  return new TextDecoder().decode(bytes.subarray(0, end));
}

/** The hint from a check's output: stdout then stderr, cleaned, the first HINT_LINES lines, trimmed and capped. */
export function checkHint(stdout: string, stderr: string): string {
  const lines = cleanText(`${stdout}${stderr}`, Infinity).split("\n").slice(0, HINT_LINES);
  return capBytes(lines.join("\n").trim(), HINT_MAX_BYTES);
}
```

- [ ] **Step 5: Run the test**

Run: `node --test test/check.test.ts`
Expected: PASS, 8 tests.

- [ ] **Step 6: Use it in `src/vm/lab.ts`**

In `src/vm/lab.ts`:
- Delete the line `const CHECK_TIMEOUT_MS = 30_000;`.
- Delete the `export interface CheckResult { ... }` block, including its doc comment.
- Add these imports beside the others:

```ts
import { CHECK_TIMEOUT_MS, TIMEOUT_HINT, checkCommand, checkHint, type CheckResult } from "../lab/check.ts";
export type { CheckResult } from "../lab/check.ts";
```

Replace `runCheck` with:

```ts
export async function runCheck(m: Vm, id: string): Promise<CheckResult> {
  const t0 = performance.now();
  const [file, args] = checkCommand(id);
  let r;
  try {
    r = await m.vm.exec(file, args, { user: "root", signal: AbortSignal.timeout(CHECK_TIMEOUT_MS) });
  } catch (e) {
    if (e instanceof PtyError && e.code === "ABORTED") return { passed: false, hint: TIMEOUT_HINT, ms: performance.now() - t0 };
    throw e;
  }
  return { passed: r.exitCode === 0, hint: checkHint(r.stdout, r.stderr), ms: performance.now() - t0 };
}
```

- [ ] **Step 7: Split `src/lab/bundle.ts`**

Create `src/lab/bundle-tree.ts`. Move these out of `bundle.ts` unchanged: the `BundleFile` and `Bundle` interfaces, `fromBase64` and `bundleToTree`. Change only the type import:

```ts
// The lab bundle as the guest sees it: the Bundle format and its conversion
// to a file tree for createKernel's `mounts`. No Node imports, so the page
// (site/client) uses it too.
import type { FsTree } from "unkernel/web";

export interface BundleFile {
  text?: string;
  base64?: string;
}

export interface Bundle {
  v: 1;
  id: string;
  /** Paths relative to /opt/seed/lab, sorted. */
  files: Record<string, BundleFile>;
}

function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** The bundle as a file tree for createKernel's `mounts`. */
export function bundleToTree(bundle: Bundle): FsTree {
  if (bundle.v !== 1) throw new Error(`bundle ${bundle.id}: unknown version ${bundle.v}`);
  const root: FsTree = {};
  for (const [path, file] of Object.entries(bundle.files)) {
    const parts = path.split("/");
    // "__proto__" cannot be stored as a key: assigning it sets the prototype.
    if (parts.some((p) => p === "" || p === "." || p === ".." || p === "__proto__")) {
      throw new Error(`bundle ${bundle.id}: bad path ${path}`);
    }
    if (file.text === undefined && file.base64 === undefined) {
      throw new Error(`bundle ${bundle.id}: ${path} has neither text nor base64`);
    }
    let dir = root;
    for (const part of parts.slice(0, -1)) {
      // Own properties only: inherited names such as "constructor" are absent.
      if (!Object.hasOwn(dir, part)) dir[part] = {};
      const next = dir[part];
      if (typeof next === "string" || typeof next === "function" || next instanceof Uint8Array) {
        throw new Error(`bundle ${bundle.id}: ${path} is under a file`);
      }
      dir = next;
    }
    const name = parts[parts.length - 1];
    if (Object.hasOwn(dir, name)) throw new Error(`bundle ${bundle.id}: ${path} is under a file or given twice`);
    dir[name] = file.text ?? fromBase64(file.base64 ?? "");
  }
  return root;
}
```

`bundleToTree`'s body above is the one in `bundle.ts` today, moved unchanged.

In `bundle.ts`:
- Delete what moved, and the `import type { FsTree } from "unkernel/node";` line.
- Keep the header comment, `inBundle`, `utf8`, `toBase64`, `encode` and `makeBundle`.
- Add these lines after the `import type { Lab, LabFile } from "./load.ts";` line:

```ts
import type { Bundle, BundleFile } from "./bundle-tree.ts";
export { bundleToTree, type Bundle, type BundleFile } from "./bundle-tree.ts";
```

- [ ] **Step 8: Add the client's TypeScript project**

Create `site/client/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "es2022",
    "module": "esnext",
    "moduleResolution": "bundler",
    "lib": ["es2024", "dom", "dom.iterable"],
    "types": [],
    "allowImportingTsExtensions": true,
    "erasableSyntaxOnly": true,
    "verbatimModuleSyntax": true,
    "noEmit": true,
    "strict": true,
    "skipLibCheck": true
  },
  "include": ["./**/*.ts", "../../src/lab/check.ts", "../../src/lab/bundle-tree.ts"]
}
```

In the root `tsconfig.json`:
- set `"include": ["src", "test", "disk", "scripts", "site"]`;
- add `"exclude": ["site/client"]`.

The browser code has its own project. The root project still checks the client modules that host tests import, under its default libraries, which include the DOM.

In `package.json`, set `"typecheck": "tsc --noEmit && tsc --noEmit -p site/client"`.

- [ ] **Step 9: Run the checks**

```bash
./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/tsc --noEmit -p site/client && echo TSC-OK
node --test test/*.test.ts
```

Expected: `TSC-OK`; every host test passes, including `bundle.test.ts` (unchanged) and the 8 new ones.

Then, outside the sandbox, run the VM tests that use `runCheck` and the bundle:

```bash
node --test --test-concurrency=1 test/vm/lab-runtime.test.ts test/vm/labs-smoke.test.ts
```

Expected: PASS.

- [ ] **Step 10: Commit**

```bash
git add package.json package-lock.json tsconfig.json site/client/tsconfig.json src/lab/check.ts src/lab/bundle-tree.ts src/lab/bundle.ts src/vm/lab.ts test/check.test.ts
git commit -m "feat: share Check and bundle code between Node and the page

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Disk and VM tests ready for CI

The first deployment to students has to happen on a disk whose `seed` account has a fixed uid. Students' saved files keep their owner's uid across disk updates (Plan 1 final review). This task also does two other things. It keys the prebuilt programs on the disk's sha256, so CI, which downloads the disk, does not rebuild them every run. And it drives the telnet test by its prompts instead of fixed sleeps.

**Files:**
- Modify: `disk/provision.sh` (the `useradd` line, plus a guard), `test/vm/disk.test.ts` (uid assertion), `src/vm/lab.ts` (`prebuiltStamp`), `test/vm/lab-tcp-attacks.test.ts` (telnet test), `docs/superpowers/specs/2026-12-17-webseed-design.md` (5.3)
- Test: `test/prebuilt-stamp.test.ts` (new host test); the VM suite.

**Interfaces:**
- Consumes: `prebuiltStamp(lab)` in `src/vm/lab.ts`; `diskPath()` in `src/paths.ts`.
- Produces: `prebuiltStamp(lab)` now depends on `disk.json`'s `sha256` next to the disk when that file exists, and otherwise on the disk's size and mtime.

- [ ] **Step 1: Pin seed's uid**

In `disk/provision.sh`, replace

```bash
id -u seed >/dev/null 2>&1 || useradd --create-home --shell /bin/bash --groups sudo seed
```

with

```bash
# WebSeed: seed's uid is fixed, because students' saved files (on their data
# disks) keep it across disk updates. unkernel's own account, user, is 1000.
id -u seed >/dev/null 2>&1 || useradd --create-home --shell /bin/bash --groups sudo --uid 1001 seed
if [ "$(id -u seed)" != 1001 ]; then
	echo "provision: seed must have uid 1001, not $(id -u seed)" >&2
	exit 1
fi
```

In `test/vm/disk.test.ts`, add this line to the test "has the seed account, password dees, with sudo", after its first assertion:

```ts
    assert.equal(await sh(m.vm, "id -u seed; id -u user"), "1001\n1000\n");
```

- [ ] **Step 2: Write the failing stamp test** `test/prebuilt-stamp.test.ts`

```ts
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadLab } from "../src/lab/load.ts";
import { ROOT } from "../src/paths.ts";
import { prebuiltStamp } from "../src/vm/lab.ts";

let dir: string;
let saved: string | undefined;
before(() => {
  dir = mkdtempSync(join(tmpdir(), "webseed-stamp-"));
  writeFileSync(join(dir, "seed.erofs"), "not really a disk");
  saved = process.env.WEBSEED_DISK;
  process.env.WEBSEED_DISK = join(dir, "seed.erofs");
});
after(() => {
  if (saved === undefined) delete process.env.WEBSEED_DISK;
  else process.env.WEBSEED_DISK = saved;
  rmSync(dir, { recursive: true, force: true });
});

const meta = (sha256: string) => writeFileSync(join(dir, "disk.json"), JSON.stringify({ sha256 }));

test("the prebuilt stamp follows disk.json's sha256, not the disk file's time", async () => {
  const lab = await loadLab(join(ROOT, "test/fixtures/labs/hello"));
  meta("a".repeat(64));
  const first = prebuiltStamp(lab);
  utimesSync(join(dir, "seed.erofs"), new Date(), new Date(Date.now() + 60_000));
  assert.equal(prebuiltStamp(lab), first, "touching the disk must not change the stamp");
  meta("b".repeat(64));
  assert.notEqual(prebuiltStamp(lab), first, "a new disk build must change the stamp");
});

test("without disk.json the stamp falls back to the disk's size and time", async () => {
  const lab = await loadLab(join(ROOT, "test/fixtures/labs/hello"));
  rmSync(join(dir, "disk.json"), { force: true });
  const first = prebuiltStamp(lab);
  writeFileSync(join(dir, "seed.erofs"), "a different disk");
  assert.notEqual(prebuiltStamp(lab), first);
});
```

Run: `node --test test/prebuilt-stamp.test.ts`
Expected: FAIL on "touching the disk must not change the stamp".

- [ ] **Step 3: Key the stamp on disk.json**

In `src/vm/lab.ts`:
- Add `dirname` to the `node:path` import.
- Add this function above `prebuiltStamp`:

```ts
/** Identifies the disk build: disk.json's sha256 next to the disk, else the disk file's size and time. */
function diskIdentity(): string {
  const meta = join(dirname(diskPath()), "disk.json");
  if (existsSync(meta)) {
    const { sha256 } = JSON.parse(readFileSync(meta, "utf8")) as { sha256?: unknown };
    if (typeof sha256 === "string" && /^[0-9a-f]{64}$/.test(sha256)) return `sha256 ${sha256}`;
  }
  const disk = statSync(diskPath());
  return `size ${disk.size} mtime ${disk.mtimeMs}`;
}
```

In `prebuiltStamp`, replace the two lines

```ts
  const disk = statSync(diskPath());
  h.update(`disk ${disk.size} ${disk.mtimeMs}\n`);
```

with

```ts
  h.update(`disk ${diskIdentity()}\n`);
```

Run: `node --test test/prebuilt-stamp.test.ts`
Expected: PASS, 2 tests.

- [ ] **Step 4: Drive the telnet test by its prompts**

In `test/vm/lab-tcp-attacks.test.ts`, replace the test "telnet from a user to the victim logs in as seed" with:

```ts
  test("telnet from a user to the victim logs in as seed", async () => {
    // Driven by the prompts, not by fixed sleeps, so a slow machine (CI) cannot send the password early.
    const script = String.raw`
import os, select, subprocess, sys, time
p = subprocess.Popen(["telnet", "10.9.0.5"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
seen = b""
def expect(pattern, timeout=60):
    global seen
    end = time.time() + timeout
    while time.time() < end:
        ready, _, _ = select.select([p.stdout], [], [], 0.5)
        if ready:
            chunk = os.read(p.stdout.fileno(), 4096)
            if not chunk:
                break
            seen += chunk
            if pattern in seen:
                return
    sys.stdout.write(seen.decode(errors="replace"))
    sys.exit("timed out waiting for %r" % pattern)
def send(text):
    p.stdin.write(text.encode() + b"\r\n")
    p.stdin.flush()
expect(b"login: ")
send("seed")
expect(b"Password:")
send("dees")
expect(b"$ ")
send("echo LOGIN-OK-$((6*7))")
expect(b"LOGIN-OK-42")
send("exit")
p.wait(timeout=30)
sys.stdout.write(seen.decode(errors="replace"))
`;
    const r = await run(m.vm, `ip netns exec user1 python3 - <<'PY'\n${script}\nPY`, { timeoutMs: 180_000 });
    assert.equal(r.exitCode, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /LOGIN-OK-42/, r.stdout);
    // SEED-style, with the host: a sniffer waits for "$ ".
    assert.match(r.stdout, /seed@victim:~\$ /, r.stdout);
  });
```

- [ ] **Step 4b: Commit the code**

```bash
git add disk/provision.sh test/vm/disk.test.ts src/vm/lab.ts test/prebuilt-stamp.test.ts test/vm/lab-tcp-attacks.test.ts
git commit -m "fix: pin seed's uid, key prebuilt programs on the disk's sha256, prompt-driven telnet test

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 5: Rebuild the disk**

Run outside the sandbox, because it needs the network for Debian packages. It takes about 35 minutes, and boot 1 reruns because `provision.sh` changed. Run it in the background if your tools allow, and wait for it to finish. If they do not, stop after committing Steps 1 to 4 and report DONE_WITH_CONCERNS: "disk rebuild pending". The controller then runs Steps 5 to 7.

```bash
node disk/build.ts > "$TMPDIR/webseed-disk-build.log" 2>&1
```

Expected: it exits 0, and `out/disk/disk.json` has a new `id`, `sha256` and `built`. Record the new `size` and `id`.

- [ ] **Step 6: Rebuild the lab programs and run the VM suite**

Outside the sandbox:

```bash
node scripts/build-labs.ts
node --test --test-concurrency=1 test/vm/*.test.ts
node --test test/*.test.ts
```

Expected:
- `build-labs` reports `built` for both labs that have `build.sh`, because the disk's sha256 changed.
- Every VM test passes, including the uid assertion and the prompt-driven telnet test.
- The host tests pass.

- [ ] **Step 7: Record the rebuilt disk in the spec**

In spec section 5.3, after the paragraph that starts "Measured on 2026-12-18", add one line with the numbers from Step 5:

```markdown
Rebuilt on 2026-12-19 with `seed`'s uid fixed at 1001: SIZE bytes, id `ID`.
```

Replace `SIZE` (digits grouped with commas, as above) and `ID` with the values from `out/disk/disk.json`.

- [ ] **Step 8: Commit the spec**

Commit only after the VM suite in Step 6 passes on the rebuilt disk. Fix any failure first, and commit the fix with the code.

```bash
git add docs/superpowers/specs/2026-12-17-webseed-design.md
git commit -m "docs: record the disk rebuilt with seed's uid fixed

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: The pages as HTML

**Files:**
- Create: `site/client/config.ts`, `site/render.ts`, `site/style.css`
- Test: `test/render.test.ts`

**Interfaces:**
- Consumes: `Lab` from `src/lab/load.ts` (`manifest`, `files: { path, data }[]`), `Category`, `LabManifest` and `Terminal` from `src/lab/manifest.ts`.
- Produces:
  - `site/client/config.ts`: `interface PageConfig { id; title; category; vm; terminals; checks: string[]; bundle: string; disk: { url: string; sha256: string }; termWasm: string; build: string }`, `CONFIG_ID = "webseed-config"`, `readConfig(doc: Document): PageConfig`, `scriptJson(value: unknown): string`.
  - `site/render.ts`: `esc(s)`, `markdown(src)`, `interface PageAssets { styles: string[]; app: string; importMap: Record<string, string> }`, `interface Download { bytes: number; date: string }`, `interface LicenseLinks { sdk: { version: string; dir: string }; wterm: { version: string; dir: string } }`, `labConfig(lab, urls): PageConfig`, `renderLabPage(lab, config, assets): string`, `renderHome(labs, styles, downloads?): string`, `renderLicenses(styles, links): string`.
- The lab page's element ids, which Tasks 4 to 9 rely on:
  - `#state` (the status line);
  - `#export` and `#reset` (buttons, initially disabled);
  - `#banner` (`role="alert"`, hidden);
  - `#tabs` (tablist) and `#panes`;
  - `#needs` (the no-JavaScript text);
  - `[data-check="NN"]` wrappers, each holding a `button` and a `.result`.

- [ ] **Step 1: Write the failing test** `test/render.test.ts`

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab, loadLabs } from "../src/lab/load.ts";
import { ROOT } from "../src/paths.ts";
import { CONFIG_ID, scriptJson } from "../site/client/config.ts";
import { esc, labConfig, markdown, renderHome, renderLabPage, renderLicenses, type PageAssets } from "../site/render.ts";

const assets: PageAssets = {
  styles: ["/style-abc.css", "/vendor/wterm-0.6.1/wterm.css"],
  app: "/app-XYZ.js",
  importMap: { "unkernel/web": "/sdk/0.3.0/web.mjs", "@wterm/dom": "/vendor/wterm-0.6.1/wterm.js" },
};
const urls = {
  bundle: "/labs/hello/bundle-123.json",
  disk: { url: "/disk/seed-0123456789abcdef.erofs", sha256: "0123456789abcdef".repeat(4) },
  termWasm: "/vendor/wterm-0.6.1/wterm.wasm",
  build: "b1",
};

test("esc escapes the five HTML characters", () => {
  assert.equal(esc(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
});

test("markdown shows raw HTML as text", () => {
  const html = markdown("Hi <img src=x onerror=alert(1)> there\n\n<script>alert(1)</script>\n");
  assert.doesNotMatch(html, /<img|<script/);
  assert.match(html, /&lt;img/);
});

test("markdown renders a fenced code block inside a list item, and autolinks", () => {
  const html = markdown("1. Run this:\n\n   ```\n   ls -l\n   ```\n\nSee https://example.org/x.\n");
  assert.match(html, /<li>[\s\S]*<pre><code>ls -l\n<\/code><\/pre>[\s\S]*<\/li>/);
  assert.match(html, /<a href="https:\/\/example.org\/x">/);
});

test("scriptJson cannot end its script element", () => {
  const s = scriptJson({ title: "</script><script>alert(1)</script>" });
  assert.doesNotMatch(s, /<\/script/i);
  assert.equal(JSON.parse(s).title, "</script><script>alert(1)</script>");
});

test("a lab page has the instructions, one Check per checked task, and its configuration", async () => {
  const lab = await loadLab(join(ROOT, "test/fixtures/labs/hello"));
  const config = labConfig(lab, urls);
  assert.deepEqual(config.checks, ["01"]);
  const html = renderLabPage(lab, config, assets);
  assert.match(html, /<h2 id="task-01-title">Task 1: Say hello<\/h2>/);
  assert.match(html, /<h2 id="task-02-title">Task 2: Look around<\/h2>/);
  assert.equal(html.match(/data-check="/g)?.length, 1);
  assert.match(html, /data-check="01"/);
  assert.match(html, /id="state"[^>]*>Needs JavaScript</);
  assert.match(html, /<button type="button" id="export" disabled>/);
  assert.match(html, /<button type="button" id="reset" disabled>/);
  assert.match(html, /<div class="banner" id="banner" role="alert" hidden><\/div>/);
  assert.match(html, /<p class="needs" id="needs">/);
  const json = html.match(new RegExp(`<script type="application/json" id="${CONFIG_ID}">(.*?)</script>`))?.[1];
  assert.ok(json, "the configuration is in the page");
  assert.deepEqual(JSON.parse(json), config);
  assert.match(html, /<script type="importmap">\{"imports":\{"unkernel\/web":"\/sdk\/0.3.0\/web.mjs"/);
  assert.match(html, /<script type="module" src="\/app-XYZ.js"><\/script>/);
  assert.match(html, /<link rel="stylesheet" href="\/style-abc.css">/);
  // Credit to SEED and the original lab on every lab page (spec 16).
  assert.match(html, /Wenliang Du/);
  assert.match(html, new RegExp(`<a href="${lab.manifest.seed.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}">`));
  assert.match(html, /adapted this lab/, "the fixture's status is adapted");
});

test("every real lab renders, with every task's text", async () => {
  for (const lab of await loadLabs(LABS_DIR)) {
    const html = renderLabPage(lab, labConfig(lab, { ...urls, bundle: `/labs/${lab.manifest.id}/bundle-1.json` }), assets);
    for (const t of lab.manifest.tasks) assert.match(html, new RegExp(`id="task-${t.id}-title"`), `${lab.manifest.id} task ${t.id}`);
  }
});

test("the home page lists the labs by category with their status and download size", async () => {
  const labs = await loadLabs(LABS_DIR);
  const html = renderHome(labs, ["/style-abc.css"], { "tcp-attacks": { bytes: 25_300_000, date: "2026-12-19" } });
  for (const lab of labs) assert.match(html, new RegExp(`<a href="/labs/${lab.manifest.id}/">`));
  assert.match(html, /<h3 id="cat-crypto">Cryptography<\/h3>/);
  assert.match(html, /<h3 id="cat-network">Network security<\/h3>/);
  assert.doesNotMatch(html, /cat-web/, "no web labs yet");
  assert.match(html, /A first visit downloads at most 26 MB \(measured 2026-12-19\)/);
  assert.match(html, /Chrome or Edge 137 or later, Firefox 153 or later, or Safari 27 or later/);
  assert.match(html, /<a href="\/licenses.html">/);
});

test("the licences page links the SDK's and the terminal's licence files", () => {
  const html = renderLicenses(["/style-abc.css"], { sdk: { version: "0.3.0", dir: "/sdk/0.3.0/" }, wterm: { version: "0.6.1", dir: "/vendor/wterm-0.6.1/" } });
  for (const href of ["/sdk/0.3.0/LICENSE", "/sdk/0.3.0/LICENSE-MIT", "/sdk/0.3.0/THIRD-PARTY.md", "/vendor/wterm-0.6.1/LICENSE"]) {
    assert.match(html, new RegExp(`href="${href}"`));
  }
  assert.match(html, /CC BY-NC-SA 4.0/);
});
```

Run: `node --test test/render.test.ts`
Expected: FAIL, cannot find `site/client/config.ts`.

- [ ] **Step 2: Write `site/client/config.ts`**

```ts
// The lab page's configuration (spec 4): written into the page by
// site/build.ts and read by the client.
import type { Category, LabManifest, Terminal } from "../../src/lab/manifest.ts";

export interface PageConfig {
  id: string;
  title: string;
  category: Category;
  vm: LabManifest["vm"];
  terminals: Terminal[];
  /** Ids of the tasks that have a Check. */
  checks: string[];
  /** URL of the lab's bundle (bundle-<hash>.json). */
  bundle: string;
  /** The disk, named by its sha256. */
  disk: { url: string; sha256: string };
  /** URL of the terminal's wasm. */
  termWasm: string;
  /** Identifies this build of the site (Export's meta.json). */
  build: string;
}

export const CONFIG_ID = "webseed-config";

/** The page's configuration, from its <script type="application/json" id="webseed-config">. */
export function readConfig(doc: Document): PageConfig {
  const text = doc.getElementById(CONFIG_ID)?.textContent;
  if (!text) throw new Error("this page has no WebSeed configuration");
  return JSON.parse(text) as PageConfig;
}

/** JSON that is safe inside a <script> element: "<" is escaped, so "</script>" cannot end it. */
export function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
```

If `src/lab/manifest.ts` names the terminal type differently, import the name it uses. The lab.json fields are `label` and an optional `host`.

- [ ] **Step 3: Write `site/render.ts`**

```ts
// WebSeed's pages as static HTML (spec 8): the home page, one page per lab
// and the licences. Pure: site/build.ts passes everything in. Task text is
// Markdown rendered here, at build time, so the instructions read without
// JavaScript.
import { Marked } from "marked";
import type { Lab } from "../src/lab/load.ts";
import type { Category } from "../src/lab/manifest.ts";
import { CONFIG_ID, scriptJson, type PageConfig } from "./client/config.ts";

export interface PageAssets {
  /** Stylesheet URLs, in order. */
  styles: string[];
  /** The client module's URL. */
  app: string;
  /** Bare module names to URLs: the page's import map. */
  importMap: Record<string, string>;
}

/** A lab's first-visit download, as measured (site/measured.json). */
export interface Download {
  bytes: number;
  date: string;
}

export interface LicenseLinks {
  sdk: { version: string; dir: string };
  wterm: { version: string; dir: string };
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

// Lab Markdown has no raw HTML (labs/README.md); any that slips in is shown as text.
const md = new Marked({ gfm: true, async: false, renderer: { html: (token) => esc(token.text) } });

export function markdown(src: string): string {
  return md.parse(src) as string;
}

function text(lab: Lab, path: string): string {
  const file = lab.files.find((f) => f.path === path);
  if (!file) throw new Error(`${lab.manifest.id}: no ${path}`);
  return new TextDecoder().decode(file.data);
}

function taskText(lab: Lab, id: string): string {
  const file = lab.files.find((f) => f.path.startsWith(`tasks/${id}-`) && f.path.endsWith(".md"));
  if (!file) throw new Error(`${lab.manifest.id}: no task file for task ${id}`);
  return new TextDecoder().decode(file.data);
}

function page(o: { title: string; styles: string[]; head?: string; bodyClass: string; body: string }): string {
  const links = o.styles.map((href) => `<link rel="stylesheet" href="${esc(href)}">`).join("\n");
  return `<!doctype html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${esc(o.title)}</title>
${links}
${o.head ?? ""}
</head>
<body class="${o.bodyClass}">
${o.body}
</body>
</html>
`;
}

/** The page configuration for a lab, given the URLs the build chose. */
export function labConfig(
  lab: Lab,
  urls: { bundle: string; disk: { url: string; sha256: string }; termWasm: string; build: string },
): PageConfig {
  const m = lab.manifest;
  return {
    id: m.id,
    title: m.title,
    category: m.category,
    vm: m.vm,
    terminals: m.terminals,
    checks: m.tasks.filter((t) => t.check).map((t) => t.id),
    ...urls,
  };
}

export function renderLabPage(lab: Lab, config: PageConfig, assets: PageAssets): string {
  const m = lab.manifest;
  const tasks = m.tasks
    .map((t) => {
      const n = Number(t.id);
      const check = t.check
        ? `<div class="check" data-check="${esc(t.id)}">
<button type="button" disabled>Check task ${n}</button>
<div class="result" aria-live="polite"></div>
</div>`
        : "";
      return `<section class="task" id="task-${esc(t.id)}" aria-labelledby="task-${esc(t.id)}-title">
<h2 id="task-${esc(t.id)}-title">Task ${n}: ${esc(t.title)}</h2>
${markdown(taskText(lab, t.id))}${check}
</section>`;
    })
    .join("\n");
  const adapted =
    m.status === "adapted"
      ? `<p class="note">WebSeed has adapted this lab: some of SEED's tasks are changed or left out, and the "Differs from SEED" notes say which.</p>`
      : "";
  const head = `<script type="importmap">${scriptJson({ imports: assets.importMap })}</script>
<script type="application/json" id="${CONFIG_ID}">${scriptJson(config)}</script>
<script type="module" src="${esc(assets.app)}"></script>`;
  const body = `<header class="bar">
<a class="home" href="/">WebSeed</a>
<h1>${esc(m.title)}</h1>
<p class="state" id="state" role="status">Needs JavaScript</p>
<div class="actions">
<button type="button" id="export" disabled>Export</button>
<button type="button" id="reset" disabled>Reset lab</button>
</div>
</header>
<div class="banner" id="banner" role="alert" hidden></div>
<main class="split">
<article class="instructions" aria-label="Instructions">
<p class="credit">Adapted from SEED Labs' <a href="${esc(m.seed)}">${esc(m.title)}</a>, by Wenliang Du, under CC BY-NC-SA 4.0.</p>
${adapted}
<section class="intro">
${markdown(text(lab, "intro.md"))}
</section>
${tasks}
</article>
<section class="workspace" aria-label="Workspace">
<div class="tabs" id="tabs" role="tablist" aria-label="Terminals"></div>
<div class="panes" id="panes">
<p class="needs" id="needs">The lab machine needs JavaScript and a recent Chrome, Edge, Firefox or Safari (see the <a href="/">requirements</a>). The instructions work without them.</p>
</div>
</section>
</main>`;
  return page({ title: `${m.title} · WebSeed`, styles: assets.styles, head, bodyClass: "lab", body });
}

const CATEGORIES: Category[] = ["crypto", "software", "network", "web"];
const CATEGORY_NAMES: Record<Category, string> = {
  crypto: "Cryptography",
  software: "Software security",
  network: "Network security",
  web: "Web security",
};

export function renderHome(labs: Lab[], styles: string[], downloads: Record<string, Download> = {}): string {
  const sections = CATEGORIES.map((c) => {
    const inCategory = labs
      .filter((l) => l.manifest.category === c)
      .sort((a, b) => a.manifest.title.localeCompare(b.manifest.title));
    if (inCategory.length === 0) return "";
    const items = inCategory
      .map((l) => {
        const m = l.manifest;
        const d = downloads[m.id];
        const size = d
          ? ` <span class="meta">A first visit downloads at most ${Math.ceil(d.bytes / 1e6)} MB (measured ${esc(d.date)}).</span>`
          : "";
        const status = m.status === "faithful" ? "Same tasks as SEED." : "Adapted.";
        return `<li><a href="/labs/${esc(m.id)}/">${esc(m.title)}</a> <span class="status">${status}</span>${size}</li>`;
      })
      .join("\n");
    return `<section aria-labelledby="cat-${c}">
<h3 id="cat-${c}">${CATEGORY_NAMES[c]}</h3>
<ul class="labs">
${items}
</ul>
</section>`;
  }).join("\n");
  const body = `<main class="home">
<h1>WebSeed</h1>
<p class="lede">WebSeed runs <a href="https://seedsecuritylabs.org/">SEED Security Labs</a> in your web browser. Each lab starts a small Linux machine inside the page, with the lab's tools and services ready next to its instructions.</p>
<p>You install nothing. The machine runs on your own computer, with no Internet connection, and nothing you do is sent anywhere: your files stay in your browser until you export them.</p>
<h2>What you need</h2>
<ul>
<li>A desktop browser that supports WebAssembly JavaScript Promise Integration: Chrome or Edge 137 or later, Firefox 153 or later, or Safari 27 or later.</li>
<li>A laptop with 8 GB of memory or more.</li>
</ul>
<h2>Labs</h2>
${sections}
<h2>Credits</h2>
<p>The labs are adapted from <a href="https://seedsecuritylabs.org/">SEED Labs</a> by Wenliang Du, under CC BY-NC-SA 4.0. The lab machine is <a href="https://github.com/pithings/unkernel">unkernel</a>'s Linux, running in WebAssembly. See the <a href="/licenses.html">licences</a>.</p>
</main>`;
  return page({ title: "WebSeed: SEED labs in your browser", styles, bodyClass: "home", body });
}

export function renderLicenses(styles: string[], links: LicenseLinks): string {
  const { sdk, wterm } = links;
  const body = `<main class="prose">
<h1>Licences</h1>
<p><a href="/">WebSeed</a>'s own code is under the MIT licence.</p>
<h2>Labs</h2>
<p>The lab instructions and files are adapted from <a href="https://seedsecuritylabs.org/">SEED Labs</a> by Wenliang Du and keep their licence, <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a>. Each lab page links to the lab it adapts. This site is non-commercial.</p>
<h2>The lab machine</h2>
<ul>
<li>unkernel ${esc(sdk.version)}, under MIT and GPL-2.0: <a href="${esc(sdk.dir)}LICENSE">LICENSE</a>, <a href="${esc(sdk.dir)}LICENSE-MIT">LICENSE-MIT</a> and <a href="${esc(sdk.dir)}THIRD-PARTY.md">third-party notices</a>.</li>
<li>The disk holds Debian 13 packages, each under its own licence. Inside the lab machine, <code>/usr/share/doc/PACKAGE/copyright</code> gives each package's terms.</li>
<li>The terminal is <a href="https://wterm.dev/">wterm</a> ${esc(wterm.version)}, under the Apache License 2.0: <a href="${esc(wterm.dir)}LICENSE">LICENSE</a>.</li>
</ul>
</main>`;
  return page({ title: "Licences · WebSeed", styles, bodyClass: "licences", body });
}
```

- [ ] **Step 4: Write `site/style.css`**

```css
/* WebSeed's one stylesheet (spec 8.2): system fonts, light and dark schemes, WCAG 2.1 AA contrast. */
:root {
  color-scheme: light dark;
  --bg: #ffffff;
  --fg: #1b1b1b;
  --muted: #555555;
  --line: #d0d0d0;
  --accent: #0b57d0;
  --panel: #f4f4f4;
  --ok: #146c2e;
  --bad: #a3141e;
  --note: #fff6d6;
  --note-fg: #3d3000;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  line-height: 1.5;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #121212;
    --fg: #e8e8e8;
    --muted: #b0b0b0;
    --line: #3a3a3a;
    --accent: #8ab4f8;
    --panel: #1e1e1e;
    --ok: #7ee2a0;
    --bad: #ff9a9a;
    --note: #3a3000;
    --note-fg: #ffe9a8;
  }
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--fg); }
a { color: var(--accent); }
code, pre { font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; font-size: 0.92em; }
pre { background: var(--panel); padding: 0.75rem; overflow-x: auto; border-radius: 4px; }
blockquote { margin: 1rem 0; padding: 0.5rem 1rem; border-left: 4px solid var(--accent); background: var(--panel); }
button { font: inherit; padding: 0.35rem 0.9rem; border: 1px solid var(--line); border-radius: 4px; background: var(--panel); color: var(--fg); cursor: pointer; }
button:disabled { opacity: 0.55; cursor: default; }
button:focus-visible, a:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.home, .prose { max-width: 44rem; margin: 0 auto; padding: 2rem 1.25rem; }
.lede { font-size: 1.15rem; }
.labs li { margin: 0.4rem 0; }
.status, .meta { color: var(--muted); font-size: 0.9em; }
.bar { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1rem; padding: 0.5rem 1rem; border-bottom: 1px solid var(--line); }
.bar h1 { font-size: 1.1rem; margin: 0; flex: 1; }
.bar .home { font-weight: 600; text-decoration: none; }
.state { margin: 0; color: var(--muted); }
.actions { display: flex; gap: 0.5rem; }
.banner, .notice { margin: 0; padding: 0.6rem 1rem; background: var(--note); color: var(--note-fg); border-bottom: 1px solid var(--line); white-space: pre-line; }
.term { height: 100%; }
.banner button { margin-left: 0.75rem; }
.split { display: grid; grid-template-columns: minmax(20rem, 2fr) 3fr; height: calc(100vh - 3.2rem); }
.instructions { overflow-y: auto; padding: 1rem 1.5rem; border-right: 1px solid var(--line); }
.workspace { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
.tabs { display: flex; flex-wrap: wrap; gap: 0.25rem; padding: 0.4rem 0.5rem 0; border-bottom: 1px solid var(--line); }
.tabs [role="tab"] { border-bottom: none; border-radius: 4px 4px 0 0; }
.tabs [aria-selected="true"] { background: var(--bg); font-weight: 600; }
.tabs .ended { text-decoration: line-through; }
.panes { flex: 1; min-height: 0; position: relative; }
.pane { position: absolute; inset: 0; padding: 0.25rem; }
.pane[hidden] { display: block; visibility: hidden; } /* keeps its size, so the terminal does not refit to nothing */
.needs { padding: 1rem; }
.task { border-top: 1px solid var(--line); margin-top: 1.5rem; }
.check { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.75rem; margin: 1rem 0; }
.result .passed { color: var(--ok); font-weight: 600; }
.result .notyet { color: var(--bad); font-weight: 600; }
.result time { color: var(--muted); margin-left: 0.5rem; font-size: 0.9em; }
.result pre { width: 100%; margin: 0.4rem 0 0; white-space: pre-wrap; }
.credit, .note { color: var(--muted); font-size: 0.9em; }
@media (max-width: 60rem) {
  .split { grid-template-columns: 1fr; height: auto; }
  .instructions { border-right: none; }
  .workspace { height: 80vh; }
}
```

- [ ] **Step 5: Run the tests**

```bash
node --test test/render.test.ts
./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/tsc --noEmit -p site/client && echo TSC-OK
```

Expected: PASS, 9 tests; `TSC-OK`.

- [ ] **Step 6: Commit**

```bash
git add site/client/config.ts site/render.ts site/style.css test/render.test.ts
git commit -m "feat: render the home, lab and licence pages as static HTML

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Site build, local server and the first Chrome tests

**Files:**
- Create: `site/build.ts`, `site/serve.ts`, `site/vendor/wterm.ts`, `site/sw.js`, `site/client/boot.ts`, `site/client/messages.ts`, `site/client/ui.ts`
- Modify: `src/budgets.ts` (`pageCodeBytes`), `package.json` (scripts), `README.md`
- Test: `test/client-safety.test.ts`, `test/client-messages.test.ts` (host); `test/web/support.ts`, `test/web/serve.test.ts`, `test/web/build.test.ts`, `test/web/page.test.ts` (Chrome and the built sites)

**Interfaces:**
- Consumes:
  - `labConfig`, `renderLabPage`, `renderHome`, `renderLicenses`, `PageAssets`, `Download` (Task 3);
  - `makeBundle` (`src/lab/bundle.ts`), `loadLabs` and `LABS_DIR` (`src/lab/load.ts`), `buildPrebuilt` and `prebuiltFiles` (`src/vm/lab.ts`);
  - `diskPath()`, `OUT`, `ROOT` (`src/paths.ts`), `record` (`src/measure.ts`), `BUDGET` (`src/budgets.ts`).
- Produces:
  - `site/build.ts`: `interface SiteManifest`, `buildSite(o: { labsDir: string; out: string }): Promise<SiteManifest>`, and a CLI (`--labs DIR --out DIR`). It writes `OUT/build.json` (the manifest).
  - `site/serve.ts`: `parseRange(header, size)`, `interface SiteServer { url; bytes; paths; resetBytes(); close() }`, `serveSite(root, port = 0): Promise<SiteServer>`, and a CLI `node site/serve.ts DIR [PORT]`.
  - `site/client/messages.ts`: `MSG` (every student-facing message, including those Tasks 5 to 9 use).
  - `site/client/ui.ts`: `interface BannerAction { label; run }`, and `class Ui` with `state(text)`, `banner(text, ...actions)`, `clearBanner()`, `notice(text)` and `button(id)`.
  - `test/web/support.ts`: `SITE`, `FIXTURE_SITE`, `startServer(dir)`, `interface Chrome`, `openChrome(opts)`, `waitForText(page, selector, pattern, timeoutMs)`, `typeLine(page, n, line)`, `waitForReady(page, timeoutMs)`.
  - The site layout:
    - `/index.html`, `/licenses.html`, `/sw.js`, `/build.json`;
    - `/style-<hash>.css`, `/app-<hash>.js`;
    - `/labs/<id>/index.html` and `/labs/<id>/bundle-<hash>.json`;
    - `/disk/seed-<sha256 first 16>.erofs`;
    - `/sdk/<version>/` (`web.mjs`, `_chunks/*.mjs`, the wasm files, the licences);
    - `/vendor/wterm-<version>/` (`wterm.js` and its chunks, `wterm.css`, `wterm.wasm`, `LICENSE`).

`messages.ts` holds every message the page will show, including those Tasks 5 to 9 use. Keeping them in one file, written once, is a Global Constraint.

- [ ] **Step 1: Add the page-code budget**

In `src/budgets.ts`, add this entry to `BUDGET`, after `compileMs`:

```ts
  /** Our own page code per lab page (HTML, CSS and client JS, gzip), by category (spec 10). Bytes, so no SLACK. */
  pageCodeBytes: { crypto: 100_000, software: 100_000, network: 100_000, web: 150_000 } as Record<Category, number>,
```

- [ ] **Step 2: Write `site/client/messages.ts`**

```ts
// Every message the lab page shows a student (Global Constraints: plain
// Australian English, no inflated claims). Guest text never goes in here:
// callers pass it through cleanText() and show it as text.
import type { BootProgress } from "unkernel/web";

const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1e6));

export const MSG = {
  state: {
    checking: "Checking your browser",
    unsupported: "Cannot run here",
    elsewhere: "Open in another tab",
    starting: "Starting the lab machine",
    settingUp: "Setting up the lab",
    ready: "Ready",
    setupFailed: "Setup failed",
    stopped: "Stopped",
    failed: "Could not start",
    resetting: "Resetting the lab",
  },
  unsupported: (problems: string[]) =>
    `This browser cannot run the lab machine (${problems.join("; ")}). Use Chrome or Edge 137 or later, Firefox 153 or later, or Safari 27 or later. The instructions on the left still work.`,
  oneCpu: "This page is not cross-origin isolated, so the lab machine runs on one CPU and is slower. Reloading the page usually fixes this.",
  elsewhere: "This lab is open in another tab. Close it there, then reload this page.",
  noOpfs: "This browser cannot store the lab's files here (for example, in a private window), so your work is lost when you close the tab. Use Export to keep a copy.",
  lowSpace: "Your browser has little storage space left for this site, so the lab runs without saving your files. Use Export to keep a copy of your work.",
  lowSpaceSaved: "Your browser has little storage space left for this site. Use Export to keep a copy of your work.",
  notPersisted: "Your browser may clear this lab's files if it runs short of space. Use Export now and then to keep a copy of your work.",
  diskChanged: "The lab machine's disk has been updated since your last visit. If anything misbehaves, use Export, then Reset lab.",
  diskError: "The lab machine could not save to its disk, perhaps because your browser's storage is full. Use Export to keep a copy of your work, then reload the page.",
  setupFailed: "The lab's setup did not finish. Its output is in the first terminal. Reset lab starts the lab again on a fresh machine.",
  stopped: (reason: string) => `The lab machine stopped (${reason}). Your files are saved.`,
  bootFailed: (reason: string) => `The lab machine could not start (${reason}). Reload the page to try again.`,
  resetFailed: (reason: string) => `Reset did not finish (${reason}). Reload the page and try again.`,
  resetConfirm:
    "Reset this lab? This deletes your files and Check results for this lab and starts a fresh machine. Use Export first if you want to keep a copy.",
  restart: "Restart",
  reload: "Reload",
  resetLab: "Reset lab",
  newTerminal: "Open another seed@VM terminal",
  sessionEnded: "[This terminal's session has ended.]",
  transcriptDropped: "[Earlier output was not kept: WebSeed keeps the last 2 MB of each terminal.]",
  check: { running: "Checking…", passed: "Passed", notYet: "Not yet", unfinished: "Check did not finish" },
  exporting: "Exporting…",
  exportTooLarge: (detail: string) => `Export stopped: ${detail}\nDelete or move files you do not need from ~/lab, then try again.`,
  exportFailed: (reason: string) => `Export failed (${reason}).`,
  /** meta.json's note (spec 8.6). */
  exportNote:
    "This archive was made by WebSeed on the student's own computer. It records their work, but it is not tamper-proof: anyone can change its files.",
  /** The status line while the machine boots. */
  progress(p: BootProgress): string {
    if (p.stage === "download") {
      return p.total > 0 ? `Downloading the lab machine (${mb(p.loaded)} of ${mb(p.total)} MB)` : "Downloading the lab machine";
    }
    if (p.stage === "compile" || p.stage === "compiled") return "Preparing the lab machine";
    return "Starting the lab machine";
  },
};
```

- [ ] **Step 3: Write `site/client/ui.ts`**

```ts
// The lab page's status line, banner, notices and top-bar buttons (spec 8.2
// and 12). Everything is set as text, never as HTML.
export interface BannerAction {
  label: string;
  run: () => void;
}

export class Ui {
  #doc: Document;

  constructor(doc: Document) {
    this.#doc = doc;
  }

  #get(id: string): HTMLElement {
    const el = this.#doc.getElementById(id);
    if (!el) throw new Error(`the page has no #${id}`);
    return el;
  }

  /** The machine's state in the top bar. */
  state(text: string): void {
    this.#get("state").textContent = text;
  }

  /** Shows one message in the banner, replacing any earlier one, with optional buttons. */
  banner(text: string, ...actions: BannerAction[]): void {
    const banner = this.#get("banner");
    const message = this.#doc.createElement("span");
    message.textContent = text;
    const buttons = actions.map((a) => {
      const b = this.#doc.createElement("button");
      b.type = "button";
      b.textContent = a.label;
      b.addEventListener("click", a.run);
      return b;
    });
    banner.replaceChildren(message, ...buttons);
    banner.hidden = false;
  }

  clearBanner(): void {
    const banner = this.#get("banner");
    banner.replaceChildren();
    banner.hidden = true;
  }

  /** Adds a lasting notice below the banner. */
  notice(text: string): void {
    const p = this.#doc.createElement("p");
    p.className = "notice";
    p.setAttribute("role", "status");
    p.textContent = text;
    this.#get("banner").after(p);
  }

  button(id: "export" | "reset"): HTMLButtonElement {
    return this.#get(id) as HTMLButtonElement;
  }
}
```

- [ ] **Step 4: Write the first `site/client/boot.ts`**

This checks support only. Task 5 adds isolation and the lock, and Task 6 boots the machine.

```ts
// WebSeed's lab page (spec 4): checks that this browser can run the lab machine.
import { checkSupport } from "unkernel/web";
import { cleanText } from "../../src/lab/check.ts";
import { readConfig } from "./config.ts";
import { MSG } from "./messages.ts";
import { Ui } from "./ui.ts";

const ui = new Ui(document);

async function main(): Promise<void> {
  readConfig(document);
  ui.state(MSG.state.checking);
  const support = await checkSupport();
  if (!support.ok) {
    ui.state(MSG.state.unsupported);
    ui.banner(MSG.unsupported(support.problems));
    return;
  }
  ui.state(MSG.state.starting);
}

main().catch((e: unknown) => {
  console.error(e);
  ui.state(MSG.state.failed);
  ui.banner(MSG.bootFailed(cleanText(e instanceof Error ? e.message : String(e), 1000)));
});
```

- [ ] **Step 5: Write the host tests for the client's rules**

`test/client-safety.test.ts`:

```ts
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

test("every client message lives in messages.ts", () => {
  const dir = join(ROOT, "site", "client");
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".ts") && f !== "messages.ts")) {
    const src = readFileSync(join(dir, f), "utf8");
    // A sentence in a string literal: a capital letter, words, and a full stop or question mark before the quote.
    assert.doesNotMatch(src, /["'`][A-Z][a-z]+ [^"'`\n]{10,}[.?]["'`]/, `${f} has a sentence outside messages.ts`);
  }
});
```

`test/client-messages.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { MSG } from "../site/client/messages.ts";

test("the boot progress reads as a status line", () => {
  assert.equal(MSG.progress({ stage: "download", what: "kernel", url: "/sdk/x/unkernel.wasm", loaded: 6_400_000, total: 13_300_000, done: false }), "Downloading the lab machine (6 of 13 MB)");
  assert.equal(MSG.progress({ stage: "compile" }), "Preparing the lab machine");
  assert.equal(MSG.progress({ stage: "start", cmdline: "" }), "Starting the lab machine");
});

test("the unsupported banner names the problems and the supported browsers", () => {
  const text = MSG.unsupported(["no JSPI", "no memory64"]);
  assert.match(text, /\(no JSPI; no memory64\)/);
  assert.match(text, /Chrome or Edge 137 or later, Firefox 153 or later, or Safari 27 or later/);
});
```

Run: `node --test test/client-safety.test.ts test/client-messages.test.ts`
Expected: PASS, 4 tests.

- [ ] **Step 6: Write `site/sw.js` and `site/vendor/wterm.ts`**

`site/sw.js`:

```js
// WebSeed's service worker (spec 8.8). GitHub Pages cannot send the headers
// that make a page cross-origin isolated, and the lab machine needs that for
// more than one CPU. This adds them to page loads only. Every other request
// passes through untouched, including the disk's range requests; nothing is cached.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).then((response) => {
      if (response.type === "opaqueredirect" || response.status === 0) return response;
      const headers = new Headers(response.headers);
      headers.set("Cross-Origin-Opener-Policy", "same-origin");
      headers.set("Cross-Origin-Embedder-Policy", "require-corp");
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    }),
  );
});
```

`site/vendor/wterm.ts`:

```ts
// The terminal, built by site/build.ts into /vendor/wterm-<version>/wterm.js.
// Only what the page uses, so esbuild leaves the rest out.
export { WTerm } from "@wterm/dom";
```

- [ ] **Step 7: Write `site/serve.ts`**

```ts
// A static file server that behaves like GitHub Pages, for the Chrome tests and
// for maintainers. It answers Range requests and sends ETag and 304, with
// `Cache-Control: max-age=600` and no COOP/COEP headers; the service worker
// adds those. It counts the body bytes it sends, for the budget tests.
// Usage: node site/serve.ts DIR [PORT]
import { createReadStream, realpathSync, statSync, type Stats } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join, resolve, sep } from "node:path";

export interface SiteServer {
  /** http://127.0.0.1:PORT, with no trailing slash. */
  url: string;
  /** Body bytes sent since the start or the last resetBytes(). */
  readonly bytes: number;
  /** Paths asked for since the start or the last resetBytes(), in order. */
  readonly paths: readonly string[];
  resetBytes(): void;
  close(): Promise<void>;
}

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

function typeOf(file: string): string {
  const ext = extname(file);
  return TYPES[ext] ?? (ext === "" ? "text/plain; charset=utf-8" : "application/octet-stream");
}

/** The byte range a Range header asks for, inclusive; "bad" when it cannot be met; null for the whole file. */
export function parseRange(header: string | undefined, size: number): [number, number] | "bad" | null {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  // Several ranges, or a malformed header: send the whole file, as HTTP allows.
  if (!m || (m[1] === "" && m[2] === "")) return null;
  if (m[1] === "") {
    const n = Number(m[2]);
    return n === 0 || size === 0 ? "bad" : [Math.max(0, size - n), size - 1];
  }
  const start = Number(m[1]);
  const end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  return start >= size || start > end ? "bad" : [start, end];
}

function statOrNull(file: string): Stats | null {
  try {
    return statSync(file);
  } catch {
    return null;
  }
}

function inside(root: string, file: string): boolean {
  try {
    return realpathSync(file).startsWith(root + sep);
  } catch {
    return false;
  }
}

function handle(root: string, req: IncomingMessage, res: ServerResponse, sent: (n: number) => void, asked: (p: string) => void): void {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  const url = new URL(req.url ?? "/", "http://localhost");
  let path: string;
  try {
    path = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  asked(path);
  if (path.includes("\0") || path.split("/").includes("..")) {
    res.writeHead(400).end();
    return;
  }
  let file = join(root, path);
  let stat = statOrNull(file);
  if (stat?.isDirectory()) {
    if (!path.endsWith("/")) {
      res.writeHead(301, { Location: `${url.pathname}/${url.search}` }).end();
      return;
    }
    file = join(file, "index.html");
    stat = statOrNull(file);
  }
  if (!stat?.isFile() || !inside(root, file)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found\n");
    return;
  }
  const etag = `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
  const headers: Record<string, string | number> = {
    "Content-Type": typeOf(file),
    "Cache-Control": "max-age=600",
    ETag: etag,
    "Last-Modified": stat.mtime.toUTCString(),
    "Accept-Ranges": "bytes",
    "Access-Control-Allow-Origin": "*",
  };
  if (req.headers["if-none-match"] === etag) {
    res.writeHead(304, headers).end();
    return;
  }
  const range = parseRange(req.headers.range, stat.size);
  if (range === "bad") {
    res.writeHead(416, { ...headers, "Content-Range": `bytes */${stat.size}` }).end();
    return;
  }
  const [start, end] = range ?? [0, stat.size - 1];
  const length = stat.size === 0 ? 0 : end - start + 1;
  if (range) headers["Content-Range"] = `bytes ${start}-${end}/${stat.size}`;
  res.writeHead(range ? 206 : 200, { ...headers, "Content-Length": length });
  if (req.method === "HEAD" || length === 0) {
    res.end();
    return;
  }
  createReadStream(file, { start, end })
    .on("data", (chunk) => sent(chunk.length))
    .on("error", () => res.destroy())
    .pipe(res);
}

/** Serves `root` on 127.0.0.1 (port 0: any free port). */
export function serveSite(root: string, port = 0): Promise<SiteServer> {
  const realRoot = realpathSync(resolve(root));
  let bytes = 0;
  let paths: string[] = [];
  const server = createServer((req, res) =>
    handle(realRoot, req, res, (n) => { bytes += n; }, (p) => { paths.push(p); }),
  );
  return new Promise((resolveServer, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      const { port: actual } = server.address() as AddressInfo;
      resolveServer({
        url: `http://127.0.0.1:${actual}`,
        get bytes() {
          return bytes;
        },
        get paths() {
          return paths;
        },
        resetBytes() {
          bytes = 0;
          paths = [];
        },
        close: () =>
          new Promise<void>((done) => {
            server.closeAllConnections();
            server.close(() => done());
          }),
      });
    });
  });
}

if (import.meta.main) {
  const [dir = "out/site", port = "8080"] = process.argv.slice(2);
  const s = await serveSite(dir, Number(port));
  console.log(`Serving ${dir} at ${s.url}/ (Ctrl-C to stop)`);
}
```

- [ ] **Step 8: Write `site/build.ts`**

```ts
// Builds WebSeed's static site (spec 4 and 8):
// - the home, lab and licence pages;
// - each lab's bundle;
// - the disk, named by its sha256;
// - the unkernel SDK and the terminal;
// - the client.
// Lab programs are built in the guest first when they are stale
// (buildPrebuilt), which boots unkernel under Node.
// Usage: node site/build.ts [--labs DIR] [--out DIR]
import { createHash } from "node:crypto";
import { constants, copyFileSync, createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { build } from "esbuild";
import { makeBundle } from "../src/lab/bundle.ts";
import { LABS_DIR, loadLabs } from "../src/lab/load.ts";
import { OUT, ROOT, diskPath } from "../src/paths.ts";
import { buildPrebuilt, prebuiltFiles } from "../src/vm/lab.ts";
import { labConfig, renderHome, renderLabPage, renderLicenses, type Download, type PageAssets } from "./render.ts";

export interface SiteManifest {
  /** Identifies this build (a hash of every hashed name below). */
  build: string;
  disk: { url: string; sha256: string; size: number };
  sdk: { version: string; dir: string };
  wterm: { version: string; dir: string };
  app: string;
  style: string;
  labs: Record<string, { page: string; bundle: string }>;
}

const SITE = join(ROOT, "site");
const MODULES = join(ROOT, "node_modules");
/** SDK files the page never loads (Node and CLI only). */
const SDK_SKIP = new Set(["node.mjs", "cli-imports.mjs"]);

const hash = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex").slice(0, 12);
const version = (pkg: string) => (JSON.parse(readFileSync(join(MODULES, pkg, "package.json"), "utf8")) as { version: string }).version;

function sha256File(path: string): Promise<string> {
  return new Promise((done, fail) => {
    const h = createHash("sha256");
    createReadStream(path)
      .on("data", (chunk) => h.update(chunk))
      .on("end", () => done(h.digest("hex")))
      .on("error", fail);
  });
}

/** Writes `data` at `path` under `out`; returns its URL path. */
function emit(out: string, path: string, data: string | Uint8Array): string {
  const file = join(out, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
  return `/${path}`;
}

function copy(from: string, out: string, path: string): void {
  mkdirSync(dirname(join(out, path)), { recursive: true });
  copyFileSync(from, join(out, path), constants.COPYFILE_FICLONE);
}

/** The disk, checked against disk.json and named by its sha256 (spec 5.3). */
async function copyDisk(out: string): Promise<SiteManifest["disk"]> {
  const disk = diskPath();
  const meta = JSON.parse(readFileSync(join(dirname(disk), "disk.json"), "utf8")) as { sha256: string };
  const sha256 = await sha256File(disk);
  if (sha256 !== meta.sha256) {
    throw new Error(`${disk} does not match disk.json (sha256 ${sha256}, expected ${meta.sha256}): rebuild it, or download the matching release`);
  }
  const path = `disk/seed-${sha256.slice(0, 16)}.erofs`;
  copy(disk, out, path);
  return { url: `/${path}`, sha256, size: statSync(disk).size };
}

/** unkernel's browser files, as published, under /sdk/<version>/. */
function copySdk(out: string): SiteManifest["sdk"] {
  const v = version("unkernel");
  const dir = `sdk/${v}/`;
  const src = join(MODULES, "unkernel");
  const chunks = readdirSync(join(src, "dist", "_chunks")).filter((f) => f.endsWith(".mjs") && !SDK_SKIP.has(f));
  for (const f of ["web.mjs", "unkernel.wasm", "virgl.mjs", "virgl.wasm", "kwvk-naga.wasm", ...chunks.map((c) => `_chunks/${c}`)]) {
    copy(join(src, "dist", f), out, `${dir}${f}`);
  }
  for (const f of ["LICENSE", "LICENSE-MIT", "THIRD-PARTY.md"]) copy(join(src, f), out, `${dir}${f}`);
  return { version: v, dir: `/${dir}` };
}

/** The terminal as one module (plus chunks it loads only when asked), its stylesheet and its wasm. */
async function buildWterm(out: string): Promise<SiteManifest["wterm"]> {
  const v = version("@wterm/dom");
  const dir = `vendor/wterm-${v}/`;
  await build({
    entryPoints: { wterm: join(SITE, "vendor", "wterm.ts") },
    bundle: true,
    splitting: true,
    format: "esm",
    minify: true,
    target: "es2022",
    outdir: join(out, dir),
    chunkNames: "chunk-[hash]",
    logLevel: "warning",
  });
  copy(join(MODULES, "@wterm", "core", "wasm", "wterm.wasm"), out, `${dir}wterm.wasm`);
  copy(join(MODULES, "@wterm", "dom", "src", "terminal.css"), out, `${dir}wterm.css`);
  copy(join(MODULES, "@wterm", "dom", "LICENSE"), out, `${dir}LICENSE`);
  return { version: v, dir: `/${dir}` };
}

/** The client: one module, with the SDK and the terminal left to the import map. */
async function buildApp(out: string): Promise<string> {
  const result = await build({
    entryPoints: [join(SITE, "client", "boot.ts")],
    bundle: true,
    format: "esm",
    minify: true,
    target: "es2022",
    external: ["unkernel/web", "@wterm/dom"],
    loader: { ".sh": "text" },
    write: false,
    outdir: out,
    logLevel: "warning",
  });
  if (result.outputFiles.length !== 1) throw new Error(`the client built to ${result.outputFiles.length} files, not 1`);
  const js = result.outputFiles[0].contents;
  return emit(out, `app-${hash(js)}.js`, js);
}

function measured(): Record<string, Download> {
  const file = join(SITE, "measured.json");
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Record<string, Download>) : {};
}

/** Refuses to empty anything but a directory under out/ or the temporary directory. */
function checkOut(out: string): void {
  const ok = [OUT, tmpdir()].some((base) => out.startsWith(resolve(base) + sep));
  if (!ok) throw new Error(`refusing to replace ${out}: the output must be under ${OUT} or ${tmpdir()}`);
}

export async function buildSite(o: { labsDir: string; out: string }): Promise<SiteManifest> {
  const out = resolve(o.out);
  checkOut(out);
  const labs = await loadLabs(o.labsDir);
  if (labs.length === 0) throw new Error(`no labs in ${o.labsDir}`);
  for (const lab of labs) await buildPrebuilt(lab);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  const disk = await copyDisk(out);
  const sdk = copySdk(out);
  const wterm = await buildWterm(out);
  const app = await buildApp(out);
  const css = readFileSync(join(SITE, "style.css"));
  const style = emit(out, `style-${hash(css)}.css`, css);
  copy(join(SITE, "sw.js"), out, "sw.js");

  const bundles = new Map<string, string>();
  for (const lab of labs) {
    const json = JSON.stringify(makeBundle(lab, prebuiltFiles(lab)));
    bundles.set(lab.manifest.id, emit(out, `labs/${lab.manifest.id}/bundle-${hash(json)}.json`, json));
  }
  const buildId = hash([disk.sha256, app, style, ...bundles.values()].join("\n"));

  const assets: PageAssets = {
    styles: [style, `${wterm.dir}wterm.css`],
    app,
    importMap: { "unkernel/web": `${sdk.dir}web.mjs`, "@wterm/dom": `${wterm.dir}wterm.js` },
  };
  const pages: SiteManifest["labs"] = {};
  for (const lab of labs) {
    const id = lab.manifest.id;
    const bundle = bundles.get(id)!;
    const config = labConfig(lab, { bundle, disk: { url: disk.url, sha256: disk.sha256 }, termWasm: `${wterm.dir}wterm.wasm`, build: buildId });
    pages[id] = { page: emit(out, `labs/${id}/index.html`, renderLabPage(lab, config, assets)), bundle };
  }
  emit(out, "index.html", renderHome(labs, [style], measured()));
  emit(out, "licenses.html", renderLicenses([style], { sdk, wterm }));

  const manifest: SiteManifest = { build: buildId, disk, sdk, wterm, app, style, labs: pages };
  emit(out, "build.json", `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { labs: { type: "string" }, out: { type: "string" } } });
  const out = values.out ? resolve(values.out) : join(OUT, "site");
  const m = await buildSite({ labsDir: values.labs ? resolve(values.labs) : LABS_DIR, out });
  console.log(`Built ${Object.keys(m.labs).length} lab(s) into ${relative(ROOT, out)} (build ${m.build})`);
}
```

- [ ] **Step 9: Add the scripts**

In `package.json` `scripts`, add:

```json
"test:web": "node site/build.ts && node site/build.ts --labs test/fixtures/labs --out out/site-fixture && node --test --test-concurrency=1 test/web/*.test.ts",
"site:build": "node site/build.ts",
"site:serve": "node site/serve.ts out/site 8080"
```

- [ ] **Step 10: Build both sites**

Run outside the sandbox; it needs the VM if lab programs are stale:

```bash
node site/build.ts && node site/build.ts --labs test/fixtures/labs --out out/site-fixture
ls out/site out/site/labs/* out/site/sdk/* out/site/vendor/*
```

Expected:
- `Built 3 lab(s) into out/site (build …)` and `Built 1 lab(s) into out/site-fixture (build …)`.
- `out/site` has:
  - `index.html`, `licenses.html`, `sw.js`, `build.json`;
  - `app-<12 hex>.js`, `style-<12 hex>.css`;
  - `disk/seed-<16 hex>.erofs`;
  - `sdk/0.3.0-261211-8c60aa6/` with `web.mjs`, `_chunks/`, `unkernel.wasm` and the three licence files;
  - `vendor/wterm-<version>/` with `wterm.js`, `wterm.css`, `wterm.wasm` and `LICENSE`.

- [ ] **Step 11: Write `test/web/support.ts`**

```ts
// Helpers for the Chrome tests (test/web). The built sites, a local server,
// and Google Chrome with a fresh profile, so OPFS, service workers and the
// HTTP cache start empty. Build the sites first (npm run test:web does).
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type BrowserContext, type Page } from "playwright-core";
import { OUT } from "../../src/paths.ts";
import { serveSite, type SiteServer } from "../../site/serve.ts";

export const SITE = join(OUT, "site");
export const FIXTURE_SITE = join(OUT, "site-fixture");

export function startServer(dir: string): Promise<SiteServer> {
  if (!existsSync(join(dir, "build.json"))) {
    throw new Error(`${dir} is not built: run node site/build.ts (and --labs test/fixtures/labs --out out/site-fixture) first`);
  }
  return serveSite(dir);
}

export interface Chrome {
  context: BrowserContext;
  close(): Promise<void>;
}

/** The installed Google Chrome, headless, with a new profile. */
export async function openChrome(opts: { javaScriptEnabled?: boolean; serviceWorkers?: "allow" | "block" } = {}): Promise<Chrome> {
  const dir = mkdtempSync(join(tmpdir(), "webseed-chrome-"));
  const context = await chromium.launchPersistentContext(dir, { channel: "chrome", headless: true, acceptDownloads: true, ...opts });
  return {
    context,
    close: async () => {
      await context.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

/** Waits until the text of the first element matching `selector` matches `pattern`. */
export async function waitForText(page: Page, selector: string, pattern: RegExp, timeoutMs = 60_000): Promise<void> {
  await page.waitForFunction(
    ([sel, source, flags]) => new RegExp(source, flags).test(document.querySelector(sel)?.textContent ?? ""),
    [selector, pattern.source, pattern.flags] as const,
    { timeout: timeoutMs },
  );
}

/** Types a line, then Enter, into terminal tab `n` (0 is the first). */
export async function typeLine(page: Page, n: number, line: string): Promise<void> {
  await page.locator(`#tab-${n}`).click();
  await page.locator(`#pane-${n}`).click();
  await page.keyboard.type(line);
  await page.keyboard.press("Enter");
}

/** Waits until setup has finished: the state reads "Ready". */
export const waitForReady = (page: Page, timeoutMs = 120_000) => waitForText(page, "#state", /^Ready$/, timeoutMs);
```

- [ ] **Step 12: Write `test/web/serve.test.ts`**

```ts
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseRange, serveSite, type SiteServer } from "../../site/serve.ts";

let dir: string;
let server: SiteServer;
before(async () => {
  dir = mkdtempSync(join(tmpdir(), "webseed-serve-"));
  mkdirSync(join(dir, "site", "labs", "x"), { recursive: true });
  writeFileSync(join(dir, "site", "index.html"), "<p>home</p>");
  writeFileSync(join(dir, "site", "labs", "x", "index.html"), "<p>lab</p>");
  writeFileSync(join(dir, "site", "data.bin"), Buffer.from(Array.from({ length: 100 }, (_, i) => i)));
  writeFileSync(join(dir, "secret.txt"), "SECRET");
  server = await serveSite(join(dir, "site"));
});
after(async () => {
  await server.close();
  rmSync(dir, { recursive: true, force: true });
});

/** A raw request: the path reaches the server exactly as written (a URL string would be normalised first). */
function get(path: string, headers: Record<string, string> = {}, method = "GET"): Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: Buffer }> {
  return new Promise((done, fail) => {
    const req = request({ hostname: "127.0.0.1", port: Number(new URL(server.url).port), path, method, headers }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => done({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on("error", fail);
    req.end();
  });
}

test("parseRange", () => {
  assert.deepEqual(parseRange("bytes=0-9", 100), [0, 9]);
  assert.deepEqual(parseRange("bytes=90-", 100), [90, 99]);
  assert.deepEqual(parseRange("bytes=-10", 100), [90, 99]);
  assert.deepEqual(parseRange("bytes=95-200", 100), [95, 99]);
  assert.equal(parseRange("bytes=100-", 100), "bad");
  assert.equal(parseRange("bytes=0-1,5-6", 100), null);
  assert.equal(parseRange(undefined, 100), null);
});

test("serves files with Pages-like headers, and no isolation headers", async () => {
  const r = await get("/");
  assert.equal(r.status, 200);
  assert.equal(r.body.toString(), "<p>home</p>");
  assert.equal(r.headers["content-type"], "text/html; charset=utf-8");
  assert.equal(r.headers["cache-control"], "max-age=600");
  assert.ok(r.headers.etag);
  assert.equal(r.headers["cross-origin-opener-policy"], undefined);
  assert.equal(r.headers["cross-origin-embedder-policy"], undefined);
});

test("answers range requests", async () => {
  const r = await get("/data.bin", { Range: "bytes=10-19" });
  assert.equal(r.status, 206);
  assert.equal(r.headers["content-range"], "bytes 10-19/100");
  assert.deepEqual([...r.body], [10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
  assert.equal((await get("/data.bin", { Range: "bytes=200-" })).status, 416);
});

test("answers a matching ETag with 304", async () => {
  const first = await get("/data.bin");
  const again = await get("/data.bin", { "If-None-Match": String(first.headers.etag) });
  assert.equal(again.status, 304);
  assert.equal(again.body.length, 0);
});

test("redirects a directory to its slash, and 404s what is missing", async () => {
  const r = await get("/labs/x");
  assert.equal(r.status, 301);
  assert.equal(r.headers.location, "/labs/x/");
  assert.equal((await get("/labs/x/")).body.toString(), "<p>lab</p>");
  assert.equal((await get("/nothing.html")).status, 404);
});

test("never serves anything outside its directory", async () => {
  for (const path of ["/../secret.txt", "/%2e%2e/secret.txt", "/labs/%2e%2e/%2e%2e/secret.txt"]) {
    const r = await get(path);
    assert.ok(r.status === 400 || r.status === 404, `${path}: ${r.status}`);
    assert.doesNotMatch(r.body.toString(), /SECRET/);
  }
});

test("refuses other methods, and counts the bytes it sends", async () => {
  assert.equal((await get("/", {}, "POST")).status, 405);
  server.resetBytes();
  await get("/data.bin");
  await get("/data.bin", { Range: "bytes=0-9" });
  assert.equal(server.bytes, 110);
  assert.deepEqual(server.paths, ["/data.bin", "/data.bin"]);
});
```

- [ ] **Step 13: Write `test/web/build.test.ts`**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { gzipSync } from "node:zlib";
import { BUDGET } from "../../src/budgets.ts";
import { loadLabs } from "../../src/lab/load.ts";
import { record } from "../../src/measure.ts";
import { diskPath } from "../../src/paths.ts";
import type { SiteManifest } from "../../site/build.ts";
import { FIXTURE_SITE, SITE } from "./support.ts";

const manifest = (dir: string) => JSON.parse(readFileSync(join(dir, "build.json"), "utf8")) as SiteManifest;
const file = (dir: string, url: string) => join(dir, url.slice(1));
const sha = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");

function filesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesUnder(join(dir, e.name)) : [join(dir, e.name)]));
}

test("the site has a page and a bundle for every lab", async () => {
  const m = manifest(SITE);
  const labs = await loadLabs();
  assert.deepEqual(Object.keys(m.labs).sort(), labs.map((l) => l.manifest.id).sort());
  for (const [id, { page, bundle }] of Object.entries(m.labs)) {
    assert.ok(existsSync(file(SITE, page)), page);
    const json = readFileSync(file(SITE, bundle));
    assert.equal(bundle, `/labs/${id}/bundle-${sha(json).slice(0, 12)}.json`);
    assert.equal(JSON.parse(json.toString()).id, id);
  }
  assert.deepEqual(Object.keys(manifest(FIXTURE_SITE).labs), ["hello"]);
});

test("the disk is named by its sha256 and matches disk.json", () => {
  const m = manifest(SITE);
  const meta = JSON.parse(readFileSync(join(dirname(diskPath()), "disk.json"), "utf8")) as { sha256: string; size: number };
  assert.equal(m.disk.sha256, meta.sha256);
  assert.equal(m.disk.url, `/disk/seed-${meta.sha256.slice(0, 16)}.erofs`);
  assert.equal(statSync(file(SITE, m.disk.url)).size, meta.size);
});

test("the client and the stylesheet are named by their content", () => {
  const m = manifest(SITE);
  for (const url of [m.app, m.style]) {
    assert.match(url, new RegExp(`-${sha(readFileSync(file(SITE, url))).slice(0, 12)}\\.(js|css)$`), url);
  }
});

test("the SDK is the browser half only, with its licences", () => {
  const dir = file(SITE, manifest(SITE).sdk.dir);
  for (const f of ["web.mjs", "unkernel.wasm", "LICENSE", "LICENSE-MIT", "THIRD-PARTY.md"]) assert.ok(existsSync(join(dir, f)), f);
  for (const f of ["_chunks/node.mjs", "_chunks/cli-imports.mjs", "node.mjs", "cli.mjs"]) assert.ok(!existsSync(join(dir, f)), f);
});

test("every relative import in the SDK and the terminal resolves within the site", () => {
  const m = manifest(SITE);
  for (const dir of [m.sdk.dir, m.wterm.dir]) {
    for (const f of filesUnder(file(SITE, dir)).filter((f) => /\.m?js$/.test(f))) {
      const src = readFileSync(f, "utf8");
      // Static and dynamic imports, and assets found with new URL("./x", import.meta.url).
      const refs = /(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']|new URL\(\s*["'](\.{1,2}\/[^"']+)["']\s*,\s*import\.meta\.url/g;
      for (const m of src.matchAll(refs)) {
        const spec = m[1] ?? m[2];
        assert.ok(existsSync(join(dirname(f), spec)), `${f} refers to ${spec}`);
      }
    }
  }
});

test("each lab page's own code is within its budget", async () => {
  const m = manifest(SITE);
  const gz = (url: string) => gzipSync(readFileSync(file(SITE, url)), { level: 9 }).length;
  for (const lab of await loadLabs()) {
    const id = lab.manifest.id;
    const bytes = gz(m.labs[id].page) + gz(m.style) + gz(m.app);
    record("page-code", id, { bytes, budget: BUDGET.pageCodeBytes[lab.manifest.category] });
    assert.ok(bytes <= BUDGET.pageCodeBytes[lab.manifest.category], `${id}: ${bytes} B`);
  }
});
```

- [ ] **Step 14: Write `test/web/page.test.ts`**

```ts
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { loadLabs } from "../../src/lab/load.ts";
import type { SiteServer } from "../../site/serve.ts";
import { SITE, openChrome, startServer, waitForText, type Chrome } from "./support.ts";

let server: SiteServer;
let noJs: Chrome;
let chrome: Chrome;
before(async () => {
  server = await startServer(SITE);
  noJs = await openChrome({ javaScriptEnabled: false });
  chrome = await openChrome();
});
after(async () => {
  await noJs?.close();
  await chrome?.close();
  await server?.close();
});

test("without JavaScript, every lab page has its instructions and says what the machine needs", async () => {
  const page = await noJs.context.newPage();
  for (const lab of await loadLabs()) {
    await page.goto(`${server.url}/labs/${lab.manifest.id}/`);
    assert.equal(await page.locator("#state").textContent(), "Needs JavaScript");
    assert.ok(await page.locator("#needs").isVisible());
    for (const t of lab.manifest.tasks) {
      assert.ok(await page.locator(`#task-${t.id}-title`).isVisible(), `${lab.manifest.id} task ${t.id}`);
    }
  }
  await page.close();
});

test("the home page links every lab, and every link on the licences page works", async () => {
  const page = await noJs.context.newPage();
  await page.goto(`${server.url}/`);
  for (const lab of await loadLabs()) assert.equal(await page.locator(`a[href="/labs/${lab.manifest.id}/"]`).count(), 1);
  await page.goto(`${server.url}/licenses.html`);
  const hrefs = await page.locator("a[href^='/']").evaluateAll((links) => links.map((a) => a.getAttribute("href") ?? ""));
  assert.ok(hrefs.length >= 5);
  for (const href of hrefs) assert.equal((await fetch(`${server.url}${href}`)).status, 200, href);
  await page.close();
});

test("with JavaScript, Chrome passes the support check", async () => {
  const page = await chrome.context.newPage();
  await page.goto(`${server.url}/labs/secret-key-encryption/`);
  await waitForText(page, "#state", /^(?!Needs JavaScript$|Checking your browser$).+/);
  assert.notEqual(await page.locator("#state").textContent(), "Cannot run here");
  await page.close();
});
```

- [ ] **Step 15: Run the tests**

Host tests:

```bash
node --test test/*.test.ts
./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/tsc --noEmit -p site/client && echo TSC-OK
```

Then, outside the sandbox (local sockets and Chrome):

```bash
node --test --test-concurrency=1 test/web/*.test.ts
```

Expected: all pass, and `TSC-OK`. If Chrome fails to start, check that `/Applications/Google Chrome.app` exists; never download a browser.

- [ ] **Step 16: Document it**

In `README.md`:
- **Commands:** add `npm run site:build`, `npm run site:serve` (open `http://127.0.0.1:8080/`) and `npm run test:web` (builds both sites, then runs the Chrome tests, which need Google Chrome installed).
- **Layout:** add `site/` (build, render, server, client) and `test/web/`.

- [ ] **Step 17: Commit**

```bash
git add src/budgets.ts package.json README.md site/build.ts site/serve.ts site/sw.js site/vendor/wterm.ts site/client/boot.ts site/client/messages.ts site/client/ui.ts test/client-safety.test.ts test/client-messages.test.ts test/web/support.ts test/web/serve.test.ts test/web/build.test.ts test/web/page.test.ts
git commit -m "feat: build the static site and serve it like GitHub Pages

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Cross-origin isolation, the tab lock and storage

**Files:**
- Create: `site/client/isolation.ts`, `site/client/lock.ts`, `site/client/storage.ts`
- Modify: `site/client/boot.ts`, `docs/superpowers/specs/2026-12-17-webseed-design.md` (8.8 and 12)
- Test: `test/client-isolation.test.ts`, `test/client-storage.test.ts` (host); `test/web/isolation.test.ts` (Chrome)

**Interfaces:**
- Consumes:
  - `MSG` and `Ui` (Task 4);
  - `/sw.js` in the site (Task 4);
  - from `unkernel/web`: `opfsAvailable()` and `dataDiskInfo({ name, backend: "opfs" })`, which returns `{ exists: boolean, … }`.
- Produces:
  - `isolation.ts`: `RELOAD_KEY = "webseed:isolation-reload"`, `type IsolationStep = "isolated" | "reload" | "give-up"`, `isolationStep(o: { isolated; canRegister; reloaded }): IsolationStep`, `ensureIsolation(win?: Window): Promise<boolean>`.
  - `lock.ts`: `holdLabLock(id: string, locks?: LockManager): Promise<boolean>`.
  - `storage.ts`:
    - `LOW_SPACE_BYTES`;
    - `interface StorageDeps { opfsAvailable; hasDataDisk; estimate; persisted; persist }`;
    - `interface StoragePlan { opfs: boolean; dataDisk: boolean; notices: string[] }`;
    - `storagePlan(deps): Promise<StoragePlan>`;
    - `browserStorage(nav: Navigator, opfsAvailable: () => Promise<boolean>, hasDataDisk: () => Promise<boolean>): StorageDeps`;
    - `diskKey(id)`, `diskChanged(store, id, sha256): boolean`.

- [ ] **Step 1: Write the failing host tests**

`test/client-isolation.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { isolationStep } from "../site/client/isolation.ts";

test("an isolated page goes on", () => {
  assert.equal(isolationStep({ isolated: true, canRegister: true, reloaded: false }), "isolated");
  assert.equal(isolationStep({ isolated: true, canRegister: false, reloaded: true }), "isolated");
});

test("a page that is not isolated registers the service worker and reloads once", () => {
  assert.equal(isolationStep({ isolated: false, canRegister: true, reloaded: false }), "reload");
});

test("it gives up after one reload, or without service workers", () => {
  assert.equal(isolationStep({ isolated: false, canRegister: true, reloaded: true }), "give-up");
  assert.equal(isolationStep({ isolated: false, canRegister: false, reloaded: false }), "give-up");
});
```

`test/client-storage.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { MSG } from "../site/client/messages.ts";
import { LOW_SPACE_BYTES, diskChanged, storagePlan, type StorageDeps } from "../site/client/storage.ts";

const GB = 1024 ** 3;
function deps(o: Partial<{ opfs: boolean; exists: boolean; quota: number; usage: number; persisted: boolean; persist: boolean | "throws" }> = {}): StorageDeps {
  return {
    opfsAvailable: async () => o.opfs ?? true,
    hasDataDisk: async () => o.exists ?? false,
    estimate: async () => ({ quota: o.quota ?? 10 * GB, usage: o.usage ?? 0 }),
    persisted: async () => o.persisted ?? false,
    persist: async () => {
      if (o.persist === "throws") throw new Error("no");
      return o.persist ?? true;
    },
  };
}

test("normally the lab keeps its files on a data disk, with no notices", async () => {
  assert.deepEqual(await storagePlan(deps()), { opfs: true, dataDisk: true, notices: [] });
  assert.deepEqual(await storagePlan(deps({ persisted: true, persist: false })), { opfs: true, dataDisk: true, notices: [] });
});

test("without OPFS there is no data disk, and a notice says so", async () => {
  assert.deepEqual(await storagePlan(deps({ opfs: false })), { opfs: false, dataDisk: false, notices: [MSG.noOpfs] });
});

test("a refused persist() gives a notice", async () => {
  assert.deepEqual((await storagePlan(deps({ persist: false }))).notices, [MSG.notPersisted]);
  assert.deepEqual((await storagePlan(deps({ persist: "throws" }))).notices, [MSG.notPersisted]);
});

test("little space left: a new lab runs without a data disk, an existing one keeps its disk", async () => {
  const low = { quota: LOW_SPACE_BYTES, usage: 1 };
  assert.deepEqual(await storagePlan(deps(low)), { opfs: true, dataDisk: false, notices: [MSG.lowSpace] });
  const kept = await storagePlan(deps({ ...low, exists: true }));
  assert.equal(kept.dataDisk, true);
  assert.deepEqual(kept.notices, [MSG.lowSpaceSaved]);
});

test("diskChanged is true only when a different disk was seen before", () => {
  const map = new Map<string, string>();
  const store = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
  assert.equal(diskChanged(store, "x", "aaa"), false, "first visit");
  assert.equal(diskChanged(store, "x", "aaa"), false, "same disk");
  assert.equal(diskChanged(store, "x", "bbb"), true, "new disk");
  assert.equal(diskChanged(store, "x", "bbb"), false, "noted");
  assert.equal(map.get("webseed:x:disk"), "bbb");
});
```

Run: `node --test test/client-isolation.test.ts test/client-storage.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 2: Write `site/client/isolation.ts`**

```ts
// Cross-origin isolation through the service worker (spec 4, step 2, and 8.8).
// More than one CPU needs SharedArrayBuffer, which needs COOP and COEP headers,
// which GitHub Pages cannot send. So the first visit registers /sw.js, which
// adds them, and reloads the page once.
export const RELOAD_KEY = "webseed:isolation-reload";
const READY_TIMEOUT_MS = 10_000;

export type IsolationStep = "isolated" | "reload" | "give-up";

export function isolationStep(o: { isolated: boolean; canRegister: boolean; reloaded: boolean }): IsolationStep {
  if (o.isolated) return "isolated";
  return o.canRegister && !o.reloaded ? "reload" : "give-up";
}

/** True when the page is cross-origin isolated; false when it cannot be. May reload the page instead of returning. */
export async function ensureIsolation(win: Window = window): Promise<boolean> {
  let reloaded = false;
  try {
    reloaded = win.sessionStorage.getItem(RELOAD_KEY) !== null;
    win.sessionStorage.removeItem(RELOAD_KEY);
  } catch {
    // No session storage: at worst the page reloads once more than needed.
  }
  const canRegister = "serviceWorker" in win.navigator;
  const step = isolationStep({ isolated: win.crossOriginIsolated, canRegister, reloaded });
  if (step !== "reload") return step === "isolated";
  try {
    await win.navigator.serviceWorker.register("/sw.js");
    const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("service worker not ready")), READY_TIMEOUT_MS));
    await Promise.race([win.navigator.serviceWorker.ready, timeout]);
    win.sessionStorage.setItem(RELOAD_KEY, "1");
  } catch {
    return false;
  }
  win.location.reload();
  return new Promise<boolean>(() => {});
}
```

- [ ] **Step 3: Write `site/client/lock.ts`**

```ts
// One tab per lab (spec 4, step 4): the lab's data disk can be open in one
// place only. The lock is held until the page goes away.

/** True if this page now holds the lab's lock; false if another tab has it. */
export function holdLabLock(id: string, locks: LockManager = navigator.locks): Promise<boolean> {
  return new Promise((resolve, reject) => {
    locks
      .request(`webseed:${id}`, { ifAvailable: true }, (lock) => {
        resolve(lock !== null);
        // Returning a promise that never settles keeps the lock.
        return lock === null ? undefined : new Promise<void>(() => {});
      })
      .catch(reject);
  });
}
```

- [ ] **Step 4: Write `site/client/storage.ts`**

```ts
// Where the lab keeps the student's files (spec 8.7 and 12): a data disk in
// OPFS when the browser allows, with notices when it may not last.
import { MSG } from "./messages.ts";

/** Below this much free quota, a new lab runs without a data disk. */
export const LOW_SPACE_BYTES = 256 * 1024 * 1024;

export interface StorageDeps {
  opfsAvailable(): Promise<boolean>;
  /** The lab's data disk already exists in OPFS. */
  hasDataDisk(): Promise<boolean>;
  estimate(): Promise<{ quota?: number; usage?: number }>;
  persisted(): Promise<boolean>;
  persist(): Promise<boolean>;
}

export interface StoragePlan {
  /** OPFS answers here. */
  opfs: boolean;
  /** Boot with the lab's data disk. */
  dataDisk: boolean;
  /** Notices to show before boot. */
  notices: string[];
}

export async function storagePlan(deps: StorageDeps): Promise<StoragePlan> {
  if (!(await deps.opfsAvailable().catch(() => false))) return { opfs: false, dataDisk: false, notices: [MSG.noOpfs] };
  const { quota, usage = 0 } = await deps.estimate().catch(() => ({ quota: undefined, usage: 0 }));
  if (quota !== undefined && quota - usage < LOW_SPACE_BYTES) {
    return (await deps.hasDataDisk().catch(() => false))
      ? { opfs: true, dataDisk: true, notices: [MSG.lowSpaceSaved] }
      : { opfs: true, dataDisk: false, notices: [MSG.lowSpace] };
  }
  const persisted = (await deps.persisted().catch(() => false)) || (await deps.persist().catch(() => false));
  return { opfs: true, dataDisk: true, notices: persisted ? [] : [MSG.notPersisted] };
}

export function browserStorage(nav: Navigator, opfsAvailable: () => Promise<boolean>, hasDataDisk: () => Promise<boolean>): StorageDeps {
  return {
    opfsAvailable,
    hasDataDisk,
    estimate: () => nav.storage.estimate(),
    persisted: () => nav.storage.persisted(),
    persist: () => nav.storage.persist(),
  };
}

export const diskKey = (id: string) => `webseed:${id}:disk`;

/** Notes this visit's disk; true when an earlier visit saw a different one (spec 12: a deploy changed the disk). */
export function diskChanged(store: Pick<Storage, "getItem" | "setItem">, id: string, sha256: string): boolean {
  const before = store.getItem(diskKey(id));
  store.setItem(diskKey(id), sha256);
  return before !== null && before !== sha256;
}
```

Run: `node --test test/client-isolation.test.ts test/client-storage.test.ts`
Expected: PASS, 8 tests.

- [ ] **Step 5: Use them in `site/client/boot.ts`**

Replace the whole file:

```ts
// WebSeed's lab page (spec 4): support, isolation, the tab lock and storage.
import { checkSupport, dataDiskInfo, opfsAvailable } from "unkernel/web";
import { cleanText } from "../../src/lab/check.ts";
import { readConfig } from "./config.ts";
import { ensureIsolation } from "./isolation.ts";
import { holdLabLock } from "./lock.ts";
import { MSG } from "./messages.ts";
import { browserStorage, diskChanged, pageStore, storagePlan } from "./storage.ts";
import { Ui } from "./ui.ts";

const ui = new Ui(document);

async function main(): Promise<void> {
  const config = readConfig(document);
  ui.state(MSG.state.checking);
  const support = await checkSupport();
  if (!support.ok) {
    ui.state(MSG.state.unsupported);
    ui.banner(MSG.unsupported(support.problems));
    return;
  }
  const isolated = await ensureIsolation();
  if (!isolated) ui.notice(MSG.oneCpu);
  if (!(await holdLabLock(config.id))) {
    ui.state(MSG.state.elsewhere);
    ui.banner(MSG.elsewhere);
    return;
  }
  const name = `seed-${config.id}`;
  const storage = await storagePlan(
    browserStorage(navigator, opfsAvailable, () => dataDiskInfo({ name, backend: "opfs" }).then((i) => i.exists)),
  );
  for (const n of storage.notices) ui.notice(n);
  if (diskChanged(pageStore, config.id, config.disk.sha256)) ui.notice(MSG.diskChanged);
  ui.state(MSG.state.starting);
}

main().catch((e: unknown) => {
  console.error(e);
  ui.state(MSG.state.failed);
  ui.banner(MSG.bootFailed(cleanText(e instanceof Error ? e.message : String(e), 1000)));
});
```

- [ ] **Step 6: Write `test/web/isolation.test.ts`**

```ts
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { SiteServer } from "../../site/serve.ts";
import { MSG } from "../../site/client/messages.ts";
import { FIXTURE_SITE, openChrome, startServer, waitForText, type Chrome } from "./support.ts";

let server: SiteServer;
before(async () => {
  server = await startServer(FIXTURE_SITE);
});
after(async () => {
  await server?.close();
});

test("the first visit reloads once, then the page is cross-origin isolated", { timeout: 120_000 }, async () => {
  const chrome = await openChrome();
  try {
    const page = await chrome.context.newPage();
    let loads = 0;
    page.on("load", () => loads++);
    await page.goto(`${server.url}/labs/hello/`);
    await page.waitForFunction(() => crossOriginIsolated, undefined, { timeout: 30_000 });
    await waitForText(page, "#state", /^(?!Needs JavaScript$|Checking your browser$).+/);
    await page.waitForLoadState("load");
    assert.equal(loads, 2, "one reload");
    assert.equal(await page.locator(".notice", { hasText: MSG.oneCpu }).count(), 0);
    loads = 0;
    await page.reload();
    await page.waitForFunction(() => crossOriginIsolated);
    assert.equal(loads, 1, "no reload once the service worker is installed");
  } finally {
    await chrome.close();
  }
});

test("without service workers the page says it runs on one CPU", { timeout: 120_000 }, async () => {
  const chrome = await openChrome({ serviceWorkers: "block" });
  try {
    const page = await chrome.context.newPage();
    await page.goto(`${server.url}/labs/hello/`);
    await waitForText(page, "body", new RegExp(MSG.oneCpu.slice(0, 40).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.equal(await page.evaluate(() => crossOriginIsolated), false);
  } finally {
    await chrome.close();
  }
});

test("a second tab of the same lab says it is open elsewhere", { timeout: 120_000 }, async () => {
  const chrome = await openChrome();
  try {
    const first = await chrome.context.newPage();
    await first.goto(`${server.url}/labs/hello/`);
    await first.waitForFunction(() => crossOriginIsolated, undefined, { timeout: 30_000 });
    await waitForText(first, "#state", /^(?!Needs JavaScript$|Checking your browser$).+/);
    const second = await chrome.context.newPage();
    await second.goto(`${server.url}/labs/hello/`);
    await waitForText(second, "#state", new RegExp(`^${MSG.state.elsewhere}$`));
    assert.equal(await second.locator("#banner").textContent(), MSG.elsewhere);
    assert.equal(await second.locator("#tabs [role=tab]").count(), 0, "no terminals");
  } finally {
    await chrome.close();
  }
});
```

- [ ] **Step 7: Correct the spec**

In spec section 8.8, replace "Without the service worker (for example, a private window that disables it), the page boots inline on one CPU and says so." with:

```markdown
Without the service worker (for example, a private window that disables it), the page still runs the machine in a worker, on one CPU, and says so. It cannot run inline: the OPFS data disk needs a dedicated worker. The first visit registers `sw.js` and reloads once; if the page is still not isolated after that, it goes on without isolation.
```

In section 12, in the row "Storage refused or quota exceeded", replace the "State" cell "Runs without persistence" with:

```markdown
Runs without persistence, except that a lab whose data disk already exists keeps it
```

- [ ] **Step 8: Run the checks**

```bash
node --test test/*.test.ts
./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/tsc --noEmit -p site/client && echo TSC-OK
```

Then, outside the sandbox:

```bash
node site/build.ts && node site/build.ts --labs test/fixtures/labs --out out/site-fixture
node --test --test-concurrency=1 test/web/*.test.ts
```

Expected: all pass.

- [ ] **Step 9: Commit**

```bash
git add site/client/isolation.ts site/client/lock.ts site/client/storage.ts site/client/boot.ts test/client-isolation.test.ts test/client-storage.test.ts test/web/isolation.test.ts docs/superpowers/specs/2026-12-17-webseed-design.md
git commit -m "feat: isolate the page with the service worker, lock each lab to one tab, plan its storage

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: The lab machine and its terminals

**Files:**
- Create: `site/client/marks.ts`, `site/client/machine.ts`, `site/client/transcript.ts`, `site/client/terminals.ts`
- Modify: `site/client/boot.ts`
- Test: `test/client-machine.test.ts`, `test/client-transcript.test.ts` (host); `test/web/workspace.test.ts` (Chrome)

**Interfaces:**
- Consumes:
  - from Task 1: `bundleToTree` and `Bundle` (`src/lab/bundle-tree.ts`), `cleanText` (`src/lab/check.ts`);
  - `PageConfig` and `readConfig` (Task 3);
  - `MSG` and `Ui` (Task 4);
  - `ensureIsolation`, `holdLabLock`, `storagePlan`, `browserStorage` and `diskChanged` (Task 5);
  - from `unkernel/web`:
    - `createKernel(opts & { worker: true }): Promise<WorkerKernel>`;
    - `vm.spawn(file?, args?, PtyOptions): Promise<Pty>` (`pty.output`, `write`, `resize`, `ended`);
    - `vm.exec(file, args, { user })`, which returns `{ stdout, stderr, exitCode }`;
    - `vm.exited: Promise<ExitResult>` (`{ code, reason, kind }`).
  - From `@wterm/dom`: `new WTerm(el, { wasmUrl, autoResize, cursorBlink })`, `init()`, `write()`, `focus()`, `cols` and `rows`, and the `onData`, `onBinary` and `onResize` properties.
- Produces:
  - `marks.ts`: `MARK = { boot, prompt, setupStart, setupDone, setupFailed }` (strings `webseed:…`), `checkMeasure(id)`.
  - `machine.ts`: `dataDiskName(id)`, `LAB_MOUNT = "/opt/seed/lab"`, `interface MachinePlan`, `kernelOptions(plan): CreateKernelOptions & { worker: true }`.
  - `transcript.ts`: `TRANSCRIPT_MAX_BYTES = 2 MiB`, `DROPPED_NOTE`, `class Transcript { add(bytes); bytes; text() }`.
  - `terminals.ts`: `class Terminals` with `constructor(doc, vm, wasmUrl)`, `openAll(list: Terminal[]): Promise<void>`, `open(t, label?)`, `select(i)`, `write(i, text)`, `transcripts(): { label: string; text: string }[]` and `endAll()`.
  - The DOM:
    - `#tab-N` buttons (`role="tab"`) in `#tabs`, followed by a `+` button (`aria-label` = `MSG.newTerminal`);
    - `#pane-N` (`role="tabpanel"`) in `#panes`, each holding a `.term` element.
    - Extra shells are labelled "seed@VM (2)", "seed@VM (3)" and so on.
  - `boot.ts` is in its final shape, with the module-level names Tasks 7 to 9 edit: `ui`, `config`, `machine: WorkerKernel | null`, `stopped: boolean`, `main()` and `runSetup()`.

- [ ] **Step 1: Write the failing host tests**

`test/client-machine.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import type { PageConfig } from "../site/client/config.ts";
import { LAB_MOUNT, dataDiskName, kernelOptions } from "../site/client/machine.ts";

const config: PageConfig = {
  id: "tcp-attacks",
  title: "TCP Attacks",
  category: "network",
  vm: { memoryMiB: 1024, cpus: 2, browser: false },
  terminals: [{ label: "seed@VM" }],
  checks: [],
  bundle: "/labs/tcp-attacks/bundle-1.json",
  disk: { url: "/disk/seed-0123456789abcdef.erofs", sha256: "ab".repeat(32) },
  termWasm: "/vendor/wterm-0.6.1/wterm.wasm",
  build: "b",
};
const noop = () => {};
const base = { config, origin: "https://webseed-labs.github.io", tree: {}, onProgress: noop, onDiskError: noop, log: noop };

test("the machine runs in a worker with the lab's memory, the disk by absolute URL, and the bundle read-only", () => {
  const o = kernelOptions({ ...base, isolated: true, dataDisk: true });
  assert.equal(o.worker, true);
  assert.equal(o.cpus, 2);
  assert.equal(o.memoryMiB, 1024);
  assert.deepEqual(o.distro, {
    kind: "http",
    url: "https://webseed-labs.github.io/disk/seed-0123456789abcdef.erofs",
    ignoreValidator: true,
    sha256: "ab".repeat(32),
  });
  assert.deepEqual(o.disks, [{ kind: "data", template: "bundled", backend: "opfs", name: "seed-tcp-attacks" }]);
  assert.deepEqual(o.mounts, { [LAB_MOUNT]: { fs: {}, readOnly: true } });
  assert.equal(o.net, undefined, "no network");
});

test("without isolation it asks for one CPU; without a data disk it has no disks", () => {
  const o = kernelOptions({ ...base, isolated: false, dataDisk: false });
  assert.equal(o.cpus, 1);
  assert.deepEqual(o.disks, []);
  assert.equal(dataDiskName("x"), "seed-x");
});
```

`test/client-transcript.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { DROPPED_NOTE, TRANSCRIPT_MAX_BYTES, Transcript } from "../site/client/transcript.ts";

const bytes = (s: string) => new TextEncoder().encode(s);

test("the transcript is the output as plain text", () => {
  const t = new Transcript();
  t.add(bytes("\x1b[?2004h\x1b[01;32mseed@VM\x1b[00m:~$ "));
  t.add(bytes("ls\r\nfile\r\n"));
  assert.equal(t.text(), "seed@VM:~$ ls\nfile\n");
});

test("it keeps the last 2 MB and says that earlier output was dropped", () => {
  const t = new Transcript();
  const chunk = new Uint8Array(1024 * 1024).fill(0x61);
  t.add(chunk);
  t.add(chunk);
  assert.ok(!t.text().startsWith(DROPPED_NOTE));
  t.add(bytes("END"));
  assert.equal(t.bytes, TRANSCRIPT_MAX_BYTES);
  const text = t.text();
  assert.ok(text.startsWith(DROPPED_NOTE));
  assert.ok(text.endsWith("aEND"));
});

test("it copies what it is given, because a stream may reuse its buffer", () => {
  const t = new Transcript();
  const buf = bytes("abc");
  t.add(buf);
  buf.fill(0x7a);
  assert.equal(t.text(), "abc");
});
```

Run: `node --test test/client-machine.test.ts test/client-transcript.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 2: Write `site/client/marks.ts`, `machine.ts` and `transcript.ts`**

`site/client/marks.ts`:

```ts
// Performance marks the budget tests read (test/web/budgets.test.ts).
export const MARK = {
  boot: "webseed:boot",
  prompt: "webseed:prompt",
  setupStart: "webseed:setup-start",
  setupDone: "webseed:setup-done",
  setupFailed: "webseed:setup-failed",
} as const;

/** The measure each Check records, from click to result. */
export const checkMeasure = (id: string) => `webseed:check:${id}`;
```

`site/client/machine.ts`:

```ts
// The createKernel() options for a lab (spec 4, step 5).
import type { BootProgress, CreateKernelOptions, FsTree } from "unkernel/web";
import type { PageConfig } from "./config.ts";

export const LAB_MOUNT = "/opt/seed/lab";
export const dataDiskName = (id: string) => `seed-${id}`;

export interface MachinePlan {
  config: PageConfig;
  /** The page's origin: the disk's URL must be absolute, because the worker fetches it. */
  origin: string;
  /** Cross-origin isolated: CPU threads are possible. */
  isolated: boolean;
  /** Boot with the lab's OPFS data disk (storagePlan). */
  dataDisk: boolean;
  /** The lab bundle (bundleToTree). */
  tree: FsTree;
  onProgress: (p: BootProgress) => void;
  onDiskError: (index: number, error: unknown) => void;
  log: (msg: string) => void;
}

export function kernelOptions(p: MachinePlan): CreateKernelOptions & { worker: true } {
  return {
    worker: true,
    cpus: p.isolated ? p.config.vm.cpus : 1,
    memoryMiB: p.config.vm.memoryMiB,
    distro: { kind: "http", url: new URL(p.config.disk.url, p.origin).href, ignoreValidator: true, sha256: p.config.disk.sha256 },
    disks: p.dataDisk ? [{ kind: "data", template: "bundled", backend: "opfs", name: dataDiskName(p.config.id) }] : [],
    mounts: { [LAB_MOUNT]: { fs: p.tree, readOnly: true } },
    onProgress: p.onProgress,
    onDiskError: p.onDiskError,
    log: p.log,
  };
}
```

`site/client/transcript.ts`:

```ts
// One terminal's output for Export (spec 8.3 and 8.6): the last 2 MB, kept
// in page memory, as plain text.
import { cleanText } from "../../src/lab/check.ts";
import { MSG } from "./messages.ts";

export const TRANSCRIPT_MAX_BYTES = 2 * 1024 * 1024;
export const DROPPED_NOTE = `${MSG.transcriptDropped}\n`;

export class Transcript {
  #chunks: Uint8Array[] = [];
  #bytes = 0;
  #dropped = false;

  add(data: Uint8Array): void {
    this.#chunks.push(data.slice());
    this.#bytes += data.length;
    while (this.#bytes > TRANSCRIPT_MAX_BYTES) {
      const first = this.#chunks[0];
      const extra = this.#bytes - TRANSCRIPT_MAX_BYTES;
      if (first.length <= extra) {
        this.#chunks.shift();
        this.#bytes -= first.length;
      } else {
        this.#chunks[0] = first.subarray(extra);
        this.#bytes -= extra;
      }
      this.#dropped = true;
    }
  }

  get bytes(): number {
    return this.#bytes;
  }

  /** The output with escape sequences and control characters removed. */
  text(): string {
    const all = new Uint8Array(this.#bytes);
    let at = 0;
    for (const c of this.#chunks) {
      all.set(c, at);
      at += c.length;
    }
    const text = cleanText(new TextDecoder().decode(all), Infinity);
    return this.#dropped ? DROPPED_NOTE + text : text;
  }
}
```

Run: `node --test test/client-machine.test.ts test/client-transcript.test.ts`
Expected: PASS, 5 tests.

- [ ] **Step 3: Write `site/client/terminals.ts`**

```ts
// The terminal tabs (spec 8.3). Each tab is one vm.spawn() session: a login
// shell as seed, or `seedsh <host>` as root for a host tab. A `+` opens
// another seed shell.
import { WTerm } from "@wterm/dom";
import type { Pty, WorkerKernel } from "unkernel/web";
import { cleanText } from "../../src/lab/check.ts";
import type { Terminal } from "../../src/lab/manifest.ts";
import { MARK } from "./marks.ts";
import { MSG } from "./messages.ts";
import { Transcript } from "./transcript.ts";

const SEEDSH = "/usr/local/bin/seedsh";
/** A shell prompt at the end of the output: "seed@VM:~$ " or "root@victim:~# ". */
const PROMPT = /[$#] $/;

interface Tab {
  label: string;
  button: HTMLButtonElement;
  pane: HTMLElement;
  term: WTerm;
  transcript: Transcript;
  pty: Pty | null;
}

export class Terminals {
  #doc: Document;
  #vm: WorkerKernel;
  #wasmUrl: string;
  #tabsEl: HTMLElement;
  #panesEl: HTMLElement;
  #add: HTMLButtonElement;
  #tabs: Tab[] = [];
  /** seed shells opened so far (tabs without a host), for the next one's label. */
  #shells = 0;
  #prompted = false;

  constructor(doc: Document, vm: WorkerKernel, wasmUrl: string) {
    this.#doc = doc;
    this.#vm = vm;
    this.#wasmUrl = wasmUrl;
    this.#tabsEl = doc.getElementById("tabs")!;
    this.#panesEl = doc.getElementById("panes")!;
    this.#panesEl.replaceChildren();
    this.#add = doc.createElement("button");
    this.#add.type = "button";
    this.#add.className = "add";
    this.#add.textContent = "+";
    this.#add.setAttribute("aria-label", MSG.newTerminal);
    this.#add.addEventListener("click", () => {
      // open() adds the tab before it first waits, so tab i exists at once.
      const i = this.#tabs.length;
      void this.open({ label: "seed@VM" }, `seed@VM (${this.#shells + 1})`);
      this.select(i);
    });
    this.#tabsEl.replaceChildren(this.#add);
    this.#tabsEl.addEventListener("keydown", (e) => this.#arrows(e));
  }

  /** Opens the lab's terminals in order; the first is shown. */
  async openAll(list: Terminal[]): Promise<void> {
    await Promise.all(list.map((t) => this.open(t)));
  }

  async open(t: Terminal, label = t.label): Promise<void> {
    const i = this.#tabs.length;
    if (!t.host) this.#shells++;
    const button = this.#doc.createElement("button");
    button.type = "button";
    button.id = `tab-${i}`;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-controls", `pane-${i}`);
    button.textContent = label;
    button.addEventListener("click", () => this.select(i));
    this.#tabsEl.insertBefore(button, this.#add);
    const pane = this.#doc.createElement("div");
    pane.className = "pane";
    pane.id = `pane-${i}`;
    pane.setAttribute("role", "tabpanel");
    pane.setAttribute("aria-labelledby", `tab-${i}`);
    const host = this.#doc.createElement("div");
    host.className = "term";
    pane.append(host);
    this.#panesEl.append(pane);
    const term = new WTerm(host, { wasmUrl: this.#wasmUrl, autoResize: true, cursorBlink: true });
    const tab: Tab = { label, button, pane, term, transcript: new Transcript(), pty: null };
    this.#tabs.push(tab);
    // Show the first tab at once; later tabs open behind the selected one.
    this.select(i === 0 ? 0 : this.#selected());
    await term.init();
    const pty = await this.#vm.spawn(t.host ? SEEDSH : undefined, t.host ? [t.host] : [], {
      user: t.host ? "root" : "seed",
      cwd: t.host ? "/root" : "/home/seed",
      cols: term.cols,
      rows: term.rows,
      term: "xterm-256color",
    });
    tab.pty = pty;
    // A write to a session that has ended fails; the tab already says it ended.
    term.onData = (data) => void pty.write(data).catch(() => {});
    term.onBinary = (data) => void pty.write(data).catch(() => {});
    term.onResize = (cols, rows) => {
      if (cols > 1 && rows > 1) pty.resize(cols, rows);
    };
    void this.#pump(tab, pty);
    void pty.ended.then(() => this.#ended(tab));
  }

  select(i: number): void {
    this.#tabs.forEach((t, j) => {
      const on = i === j;
      t.button.setAttribute("aria-selected", String(on));
      t.button.tabIndex = on ? 0 : -1;
      t.pane.hidden = !on;
    });
    this.#tabs[i]?.term.focus();
  }

  /** Writes text (from the page, not from a shell) into tab `i`, and into its transcript. */
  write(i: number, text: string): void {
    const tab = this.#tabs[i];
    if (!tab) return;
    const bytes = new TextEncoder().encode(text.replace(/\r?\n/g, "\r\n"));
    tab.term.write(bytes);
    tab.transcript.add(bytes);
  }

  transcripts(): { label: string; text: string }[] {
    return this.#tabs.map((t) => ({ label: t.label, text: t.transcript.text() }));
  }

  /** Marks every tab as ended (the machine stopped). */
  endAll(): void {
    for (const t of this.#tabs) this.#ended(t);
  }

  #selected(): number {
    return this.#tabs.findIndex((t) => t.button.getAttribute("aria-selected") === "true");
  }

  async #pump(tab: Tab, pty: Pty): Promise<void> {
    const reader = pty.output.getReader();
    const decoder = new TextDecoder();
    for (;;) {
      const { value, done } = await reader.read().catch(() => ({ value: undefined, done: true as const }));
      if (done || !value) return;
      tab.term.write(value);
      tab.transcript.add(value);
      if (!this.#prompted && PROMPT.test(cleanText(decoder.decode(value), Infinity))) {
        this.#prompted = true;
        performance.mark(MARK.prompt);
      }
    }
  }

  #ended(tab: Tab): void {
    if (tab.button.classList.contains("ended")) return;
    tab.button.classList.add("ended");
    this.write(this.#tabs.indexOf(tab), `\n${MSG.sessionEnded}\n`);
  }

  #arrows(e: KeyboardEvent): void {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const n = this.#tabs.length;
    if (n === 0) return;
    const next = (this.#selected() + (e.key === "ArrowRight" ? 1 : n - 1)) % n;
    this.select(next);
    this.#tabs[next].button.focus();
  }
}
```

- [ ] **Step 4: Replace `site/client/boot.ts` with its final shape**

```ts
// WebSeed's lab page (spec 4): support, isolation, the tab lock, storage, the
// lab machine, its terminals and setup.
import { checkSupport, createKernel, dataDiskInfo, opfsAvailable, type WorkerKernel } from "unkernel/web";
import { bundleToTree, type Bundle } from "../../src/lab/bundle-tree.ts";
import { cleanText } from "../../src/lab/check.ts";
import { readConfig } from "./config.ts";
import { ensureIsolation } from "./isolation.ts";
import { holdLabLock } from "./lock.ts";
import { dataDiskName, kernelOptions } from "./machine.ts";
import { MARK } from "./marks.ts";
import { MSG } from "./messages.ts";
import { browserStorage, diskChanged, pageStore, storagePlan } from "./storage.ts";
import { Terminals } from "./terminals.ts";
import { Ui } from "./ui.ts";

const ui = new Ui(document);
const config = readConfig(document);
let machine: WorkerKernel | null = null;
let stopped = false;

const reason = (e: unknown) => cleanText(e instanceof Error ? e.message : String(e), 1000);

async function fetchBundle(url: string): Promise<Bundle> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`the lab's files did not download (HTTP ${r.status})`);
  return (await r.json()) as Bundle;
}

/** Runs setup.sh as root (spec 4, step 6). Its output goes to the first terminal only if it fails. */
async function runSetup(vm: WorkerKernel, terms: Terminals): Promise<boolean> {
  performance.mark(MARK.setupStart);
  const r = await vm.exec("bash", ["/opt/seed/lab/setup.sh"], { user: "root" });
  if (r.exitCode === 0) {
    performance.mark(MARK.setupDone);
    return true;
  }
  performance.mark(MARK.setupFailed);
  terms.write(0, `\n${cleanText(r.stdout + r.stderr, 64 * 1024)}\n`);
  return false;
}

async function main(): Promise<void> {
  ui.state(MSG.state.checking);
  const support = await checkSupport();
  if (!support.ok) {
    ui.state(MSG.state.unsupported);
    ui.banner(MSG.unsupported(support.problems));
    return;
  }
  const isolated = await ensureIsolation();
  if (!isolated) ui.notice(MSG.oneCpu);
  if (!(await holdLabLock(config.id))) {
    ui.state(MSG.state.elsewhere);
    ui.banner(MSG.elsewhere);
    return;
  }
  const name = dataDiskName(config.id);
  const storage = await storagePlan(
    browserStorage(navigator, opfsAvailable, () => dataDiskInfo({ name, backend: "opfs" }).then((i) => i.exists)),
  );
  for (const n of storage.notices) ui.notice(n);
  if (diskChanged(pageStore, config.id, config.disk.sha256)) ui.notice(MSG.diskChanged);

  ui.state(MSG.state.starting);
  const tree = bundleToTree(await fetchBundle(config.bundle));
  performance.mark(MARK.boot);
  const vm = await createKernel(
    kernelOptions({
      config,
      origin: location.origin,
      isolated,
      dataDisk: storage.dataDisk,
      tree,
      onProgress: (p) => ui.state(MSG.progress(p)),
      onDiskError: () => ui.banner(MSG.diskError, { label: MSG.reload, run: () => location.reload() }),
      log: (msg) => console.debug(`[unkernel] ${msg}`),
    }),
  );
  machine = vm;
  const terms = new Terminals(document, vm, config.termWasm);
  void vm.exited.then((r) => {
    stopped = true;
    terms.endAll();
    ui.state(MSG.state.stopped);
    ui.banner(MSG.stopped(r.reason || r.kind), { label: MSG.restart, run: () => location.reload() });
  });

  ui.state(MSG.state.settingUp);
  const [, ok] = await Promise.all([terms.openAll(config.terminals), runSetup(vm, terms)]);
  if (stopped) return;
  if (ok) {
    ui.state(MSG.state.ready);
  } else {
    ui.state(MSG.state.setupFailed);
    ui.banner(MSG.setupFailed);
  }
}

main().catch((e: unknown) => {
  console.error(e);
  if (stopped) return;
  ui.state(MSG.state.failed);
  ui.banner(MSG.bootFailed(reason(e)));
});
```

- [ ] **Step 5: Write `test/web/workspace.test.ts`**

```ts
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import type { SiteServer } from "../../site/serve.ts";
import { MSG } from "../../site/client/messages.ts";
import { SITE, openChrome, startServer, typeLine, waitForReady, waitForText, type Chrome } from "./support.ts";

let server: SiteServer;
let chrome: Chrome;
before(async () => {
  server = await startServer(SITE);
  chrome = await openChrome();
});
after(async () => {
  await chrome?.close();
  await server?.close();
});

/** Opens a lab and records every request URL the page and its workers make. */
async function openLab(id: string): Promise<{ page: Page; urls: string[] }> {
  const urls: string[] = [];
  const page = await chrome.context.newPage();
  page.on("request", (r) => urls.push(r.url()));
  chrome.context.on("request", (r) => urls.push(r.url()));
  await page.goto(`${server.url}/labs/${id}/`);
  await waitForReady(page);
  return { page, urls };
}

test("a crypto lab boots to a shell as seed that runs commands", { timeout: 240_000 }, async () => {
  const { page, urls } = await openLab("secret-key-encryption");
  try {
    await waitForText(page, "#pane-0", /seed@VM:~\$ /);
    await typeLine(page, 0, "echo WEBSEED-$((6*7)); whoami; ls /opt/seed/lab/lab.json");
    await waitForText(page, "#pane-0", /WEBSEED-42[\s\S]*seed[\s\S]*\/opt\/seed\/lab\/lab\.json/);
    // R5: everything the page fetched came from its own origin.
    const foreign = urls.filter((u) => !u.startsWith(`${server.url}/`) && !u.startsWith("blob:") && !u.startsWith("data:"));
    assert.deepEqual(foreign, []);
    assert.ok(server.paths.some((p) => p.startsWith("/disk/seed-")), "the disk was read over HTTP");
    // The + tab opens another seed shell, numbered after the lab's two.
    await page.getByRole("button", { name: MSG.newTerminal }).click();
    await waitForText(page, "#tab-2", /^seed@VM \(3\)$/);
    await waitForText(page, "#pane-2", /seed@VM:~\$ /);
  } finally {
    await page.close();
  }
});

test("a network lab opens a root shell on each host", { timeout: 240_000 }, async () => {
  const { page } = await openLab("tcp-attacks");
  try {
    const tabs = await page.locator("#tabs [role=tab]").allTextContents();
    assert.deepEqual(tabs, ["seed@VM", "victim", "user1", "user2"]);
    await waitForText(page, "#pane-1", /root@victim/);
    await typeLine(page, 1, "hostname; ip -brief addr show eth0");
    await waitForText(page, "#pane-1", /victim[\s\S]*10\.9\.0\.5/);
  } finally {
    await page.close();
  }
});
```

The TCP lab's terminals and the victim's address come from `labs/tcp-attacks/lab.json` and its `setup.sh` (Plan 1). `seed_host` names each host's interface `eth0`.

- [ ] **Step 6: Run the checks**

```bash
node --test test/*.test.ts
./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/tsc --noEmit -p site/client && echo TSC-OK
```

Then, outside the sandbox:

```bash
node site/build.ts && node site/build.ts --labs test/fixtures/labs --out out/site-fixture
node --test --test-concurrency=1 test/web/*.test.ts
```

Expected: all pass. In `isolation.test.ts`, the pages now boot the fixture lab; that is expected.

If `createKernel` or `spawn` reject in Chrome, the page's banner shows the reason and the browser console has `[unkernel]` log lines. Read them with `page.on("console", (m) => console.log(m.text()))` in a scratch run, and report the cause in the report; do not weaken a test.

- [ ] **Step 7: Commit**

```bash
git add site/client/marks.ts site/client/machine.ts site/client/transcript.ts site/client/terminals.ts site/client/boot.ts test/client-machine.test.ts test/client-transcript.test.ts test/web/workspace.test.ts
git commit -m "feat: boot the lab machine in the page with its terminals and setup

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Check

**Files:**
- Create: `site/client/results.ts`, `site/client/tasks.ts`
- Modify: `site/client/boot.ts`
- Test: `test/client-results.test.ts`, `test/client-check.test.ts` (host); `test/web/checks.test.ts` (Chrome, fixture site)

**Interfaces:**
- Consumes:
  - from Task 1: `CHECK_TIMEOUT_MS`, `TIMEOUT_HINT`, `checkCommand`, `checkHint` and `cleanText`;
  - from Tasks 4 and 6: `MSG.check`, `checkMeasure(id)` and `boot.ts` (`config`, the `vm.exited` handler, `ui.state(MSG.state.ready)`);
  - the lab page's `[data-check="NN"]` boxes, each with a `button` and a `.result` (Task 3).
- Produces:
  - `results.ts`: `interface StoredResult { passed: boolean; at: string }`, `type StoredResults`, `resultsKey(labId)`, `loadResults(store, labId)`, `saveResult(store, labId, taskId, r)`, `clearResults(store, labId)`.
  - `tasks.ts`: `interface CheckRunner`, `interface CheckOutcome { passed; hint; finished }`, `check(vm: CheckRunner, id): Promise<CheckOutcome>`, and `class Checks` with `constructor(doc, labId, store)`, `enable(vm)` and `disable()`.

- [ ] **Step 1: Write the failing host tests**

`test/client-results.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { clearResults, loadResults, resultsKey, saveResult } from "../site/client/results.ts";

function memory() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

test("results are kept per lab, as passed and time", () => {
  const s = memory();
  saveResult(s, "hello", "01", { passed: false, at: "2026-12-19T01:00:00.000Z" });
  saveResult(s, "hello", "01", { passed: true, at: "2026-12-19T02:00:00.000Z" });
  saveResult(s, "other", "03", { passed: true, at: "2026-12-19T03:00:00.000Z" });
  assert.deepEqual(loadResults(s, "hello"), { "01": { passed: true, at: "2026-12-19T02:00:00.000Z" } });
  assert.equal(resultsKey("hello"), "webseed:hello:checks");
  clearResults(s, "hello");
  assert.deepEqual(loadResults(s, "hello"), {});
  assert.equal(Object.keys(loadResults(s, "other")).length, 1);
});

test("only well-formed entries are read back", () => {
  const s = memory();
  s.setItem(
    resultsKey("x"),
    '{"__proto__":{"passed":true,"at":"2026-12-19T00:00:00Z"},"1":{"passed":true,"at":"2026-12-19T00:00:00Z"},"02":{"passed":"yes","at":"x"},"03":{"passed":true,"at":"not a date"},"04":{"passed":false,"at":"2026-12-19T00:00:00Z"}}',
  );
  const r = loadResults(s, "x");
  assert.deepEqual(Object.keys(r), ["04"]);
  assert.equal(Object.getPrototypeOf(r), Object.prototype);
  s.setItem(resultsKey("y"), "not json");
  assert.deepEqual(loadResults(s, "y"), {});
});

test("saveResult refuses a bad task id", () => {
  assert.throws(() => saveResult(memory(), "x", "__proto__", { passed: true, at: "2026-12-19T00:00:00Z" }), /bad task id/);
});

test("refused storage loses the results quietly, without throwing", () => {
  const refused = () => {
    throw new Error("SecurityError: access is denied for this document");
  };
  const s = { getItem: refused, setItem: refused, removeItem: refused };
  assert.deepEqual(saveResult(s, "x", "01", { passed: true, at: "2026-12-19T00:00:00Z" }), { "01": { passed: true, at: "2026-12-19T00:00:00Z" } });
  assert.deepEqual(loadResults(s, "x"), {});
  clearResults(s, "x");
});
```

`test/client-check.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { TIMEOUT_HINT } from "../src/lab/check.ts";
import { check, type CheckRunner } from "../site/client/tasks.ts";

const runner = (result: { stdout?: string; stderr?: string; exitCode: number | null } | Error): CheckRunner & { calls: unknown[][] } => {
  const calls: unknown[][] = [];
  return {
    calls,
    exec: async (file, args, opts) => {
      calls.push([file, args, opts.user, opts.signal instanceof AbortSignal]);
      if (result instanceof Error) throw result;
      return { stdout: result.stdout ?? "", stderr: result.stderr ?? "", exitCode: result.exitCode };
    },
  };
};

test("a check runs checks/NN.sh as root with a time limit", async () => {
  const vm = runner({ exitCode: 0, stdout: "ok\n" });
  assert.deepEqual(await check(vm, "03"), { passed: true, hint: "ok", finished: true });
  assert.deepEqual(vm.calls, [["bash", ["/opt/seed/lab/checks/03.sh"], "root", true]]);
});

test("a failing check gives its cleaned output as the hint", async () => {
  assert.deepEqual(await check(runner({ exitCode: 1, stdout: "\x1b[31mnot yet\x1b[0m\n" }), "01"), { passed: false, hint: "not yet", finished: true });
});

test("a check that runs out of time, or cannot run, did not finish", async () => {
  const aborted = Object.assign(new Error("aborted"), { code: "ABORTED" });
  assert.deepEqual(await check(runner(aborted), "01"), { passed: false, hint: TIMEOUT_HINT, finished: false });
  assert.deepEqual(await check(runner(new Error("no connection")), "01"), { passed: false, hint: "no connection", finished: false });
});
```

Run: `node --test test/client-results.test.ts test/client-check.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 2: Write `site/client/results.ts`**

```ts
// Stored Check results (spec 8.5): localStorage "webseed:<lab-id>:checks",
// holding { "<task id>": { passed, at } }. Only well-formed entries are read back.
export interface StoredResult {
  passed: boolean;
  /** When the check ran (ISO 8601). */
  at: string;
}

export type StoredResults = Record<string, StoredResult>;

const TASK_ID = /^[0-9]{2}$/;

export const resultsKey = (labId: string) => `webseed:${labId}:checks`;

export function loadResults(store: Pick<Storage, "getItem">, labId: string): StoredResults {
  const out: StoredResults = {};
  let raw: unknown;
  try {
    raw = JSON.parse(store.getItem(resultsKey(labId)) ?? "{}");
  } catch {
    return out;
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return out;
  for (const [id, value] of Object.entries(raw)) {
    if (!TASK_ID.test(id) || typeof value !== "object" || value === null) continue;
    const { passed, at } = value as Record<string, unknown>;
    if (typeof passed === "boolean" && typeof at === "string" && !Number.isNaN(Date.parse(at))) out[id] = { passed, at };
  }
  return out;
}

export function saveResult(store: Pick<Storage, "getItem" | "setItem">, labId: string, taskId: string, r: StoredResult): StoredResults {
  if (!TASK_ID.test(taskId)) throw new Error(`bad task id: ${JSON.stringify(taskId)}`);
  const all = { ...loadResults(store, labId), [taskId]: { passed: r.passed, at: r.at } };
  try {
    store.setItem(resultsKey(labId), JSON.stringify(all));
  } catch {
    // Storage refused (blocked or full): the result shows but is not kept.
  }
  return all;
}

export function clearResults(store: Pick<Storage, "removeItem">, labId: string): void {
  try {
    store.removeItem(resultsKey(labId));
  } catch {
    // Storage refused: there is nothing kept to clear.
  }
}
```

- [ ] **Step 3: Write `site/client/tasks.ts`**

```ts
// The Check buttons (spec 8.5). Each runs checks/NN.sh as root in the guest,
// then shows and keeps the result. Hints are guest output, shown as text only.
import { CHECK_TIMEOUT_MS, TIMEOUT_HINT, checkCommand, checkHint, cleanText } from "../../src/lab/check.ts";
import { checkMeasure } from "./marks.ts";
import { MSG } from "./messages.ts";
import { loadResults, saveResult } from "./results.ts";

/** What a check needs of the machine: WorkerKernel fits it. */
export interface CheckRunner {
  exec(
    file: string,
    args: readonly string[],
    opts: { user: string; signal: AbortSignal },
  ): Promise<{ stdout: string; stderr: string; exitCode: number | null }>;
}

export interface CheckOutcome {
  passed: boolean;
  hint: string;
  /** False when the check timed out or could not run: nothing is stored. */
  finished: boolean;
}

export async function check(vm: CheckRunner, id: string): Promise<CheckOutcome> {
  const [file, args] = checkCommand(id);
  try {
    const r = await vm.exec(file, args, { user: "root", signal: AbortSignal.timeout(CHECK_TIMEOUT_MS) });
    return { passed: r.exitCode === 0, hint: checkHint(r.stdout, r.stderr), finished: true };
  } catch (e) {
    const aborted = typeof e === "object" && e !== null && (e as { code?: unknown }).code === "ABORTED";
    return { passed: false, hint: aborted ? TIMEOUT_HINT : cleanText(e instanceof Error ? e.message : String(e)), finished: false };
  }
}

export class Checks {
  #doc: Document;
  #labId: string;
  #store: Storage;
  #vm: CheckRunner | null = null;

  constructor(doc: Document, labId: string, store: Storage) {
    this.#doc = doc;
    this.#labId = labId;
    this.#store = store;
    for (const [id, r] of Object.entries(loadResults(store, labId))) {
      this.#show(id, r.passed ? MSG.check.passed : MSG.check.notYet, r.passed, r.at, "");
    }
    for (const box of this.#boxes()) {
      const id = box.dataset.check ?? "";
      box.querySelector("button")?.addEventListener("click", () => void this.#run(id));
    }
  }

  enable(vm: CheckRunner): void {
    this.#vm = vm;
    this.#setButtons(true);
  }

  disable(): void {
    this.#vm = null;
    this.#setButtons(false);
  }

  #boxes(): HTMLElement[] {
    return [...this.#doc.querySelectorAll<HTMLElement>("[data-check]")];
  }

  #setButtons(enabled: boolean): void {
    for (const box of this.#boxes()) {
      const b = box.querySelector("button");
      if (b) b.disabled = !enabled;
    }
  }

  async #run(id: string): Promise<void> {
    const vm = this.#vm;
    const box = this.#doc.querySelector<HTMLElement>(`[data-check="${id}"]`);
    const button = box?.querySelector("button");
    if (!vm || !button) return;
    button.disabled = true;
    this.#show(id, MSG.check.running, null, null, "");
    const start = performance.now();
    const outcome = await check(vm, id);
    performance.measure(checkMeasure(id), { start });
    if (outcome.finished) {
      const at = new Date().toISOString();
      try {
        saveResult(this.#store, this.#labId, id, { passed: outcome.passed, at });
      } catch {
        // Storage full or refused: the result is still shown.
      }
      this.#show(id, outcome.passed ? MSG.check.passed : MSG.check.notYet, outcome.passed, at, outcome.hint);
    } else {
      this.#show(id, MSG.check.unfinished, false, null, outcome.hint);
    }
    button.disabled = this.#vm === null;
  }

  #show(id: string, label: string, passed: boolean | null, at: string | null, hint: string): void {
    const result = this.#doc.querySelector(`[data-check="${id}"] .result`);
    if (!result) return;
    const status = this.#doc.createElement("span");
    if (passed !== null) status.className = passed ? "passed" : "notyet";
    status.textContent = label;
    const nodes: Node[] = [status];
    if (at) {
      const time = this.#doc.createElement("time");
      time.dateTime = at;
      time.textContent = new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
      nodes.push(time);
    }
    if (hint) {
      const pre = this.#doc.createElement("pre");
      pre.textContent = hint;
      nodes.push(pre);
    }
    result.replaceChildren(...nodes);
  }
}
```

Run: `node --test test/client-results.test.ts test/client-check.test.ts`
Expected: PASS, 7 tests.

- [ ] **Step 4: Wire it in `site/client/boot.ts`**

Make three changes:

1. Add the import: `import { Checks } from "./tasks.ts";`
2. After `const config = readConfig(document);`, add:

   ```ts
   // Stored results show at once, before the machine boots.
   const checks = new Checks(document, config.id, pageStore);
   ```

3. In the `vm.exited` handler, after `terms.endAll();`, add `checks.disable();`. After `ui.state(MSG.state.ready);`, add `checks.enable(vm);`.

- [ ] **Step 5: Write `test/web/checks.test.ts`**

```ts
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { SiteServer } from "../../site/serve.ts";
import { FIXTURE_SITE, openChrome, startServer, typeLine, waitForReady, waitForText, type Chrome } from "./support.ts";

let server: SiteServer;
let chrome: Chrome;
before(async () => {
  server = await startServer(FIXTURE_SITE);
  chrome = await openChrome();
});
after(async () => {
  await chrome?.close();
  await server?.close();
});

const RESULT = '[data-check="01"] .result';

test("Check gives the hint, then passes, and the result is kept", { timeout: 240_000 }, async () => {
  const page = await chrome.context.newPage();
  await page.goto(`${server.url}/labs/hello/`);
  await waitForReady(page);
  assert.equal(await page.locator('[data-check="02"]').count(), 0, "task 2 has no Check");

  await page.locator('[data-check="01"] button').click();
  await waitForText(page, RESULT, /^Not yet/);
  assert.equal(await page.locator(`${RESULT} pre`).textContent(), "Write the answer into ~/lab/answer.txt.");

  await typeLine(page, 0, "echo 42 > ~/lab/answer.txt; sync; echo SAVED-$((1+1))");
  await waitForText(page, "#pane-0", /SAVED-2/);
  await page.locator('[data-check="01"] button').click();
  await waitForText(page, RESULT, /^Passed/);
  const stored = JSON.parse((await page.evaluate(() => localStorage.getItem("webseed:hello:checks"))) ?? "{}");
  assert.equal(stored["01"].passed, true);
  assert.ok(!Number.isNaN(Date.parse(stored["01"].at)));
  const measures = await page.evaluate(() => performance.getEntriesByName("webseed:check:01").map((e) => e.duration));
  assert.equal(measures.length, 2);

  // The result shows again at once on the next visit, before the machine is ready.
  await page.reload();
  await waitForText(page, RESULT, /^Passed/, 5_000);
  assert.equal(await page.locator('[data-check="01"] button').isDisabled(), true);
  await waitForReady(page);
  assert.equal(await page.locator('[data-check="01"] button').isDisabled(), false);
  await page.close();
});
```

- [ ] **Step 6: Run the checks**

```bash
node --test test/*.test.ts
./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/tsc --noEmit -p site/client && echo TSC-OK
```

Then, outside the sandbox:

```bash
node site/build.ts && node site/build.ts --labs test/fixtures/labs --out out/site-fixture
node --test --test-concurrency=1 test/web/*.test.ts
```

Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add site/client/results.ts site/client/tasks.ts site/client/boot.ts test/client-results.test.ts test/client-check.test.ts test/web/checks.test.ts
git commit -m "feat: Check buttons that run each task's check in the guest and keep the result

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Export

**Files:**
- Create: `site/guest/export.sh`, `site/client/env.d.ts`, `site/client/archive.ts`, `site/client/export-files.ts`, `site/client/export.ts`
- Modify: `site/client/boot.ts`
- Test: `test/client-export.test.ts` (host); `test/vm/export.test.ts` (VM); `test/web/export.test.ts` (Chrome, fixture site)

**Interfaces:**
- Consumes:
  - `cleanText` (Task 1); `PageConfig` (Task 3);
  - `MSG.exporting`, `MSG.exportTooLarge`, `MSG.exportFailed` and `MSG.exportNote`, and `Ui` (Task 4);
  - `Terminals.transcripts()` (Task 6); `loadResults` and `StoredResults` (Task 7);
  - from `unkernel/web` (types): `ExecOptions` and `ExecResult`;
  - for the VM test: `startLab`, `LabVm`, `buildPrebuilt` (`src/vm/lab.ts`), `sh` (`src/vm/boot.ts`), `loadLab`.
- Produces:
  - `archive.ts`: `STAGE = "/tmp/webseed-export"`, `interface GuestExec`, `interface PageFile { path; data }`, `class ExportTooLarge extends Error { detail }`, `buildArchive(vm, files, script): Promise<Uint8Array>`.
  - `export-files.ts`: `exportName(labId, now)`, `transcriptName(index, label)`, `interface ExportMeta`, `exportMeta(o)`, `pageFiles(o)`.
  - `export.ts`: `interface ExportWiring`, `wireExport(w)`, `download(doc, bytes, name)`.
  - The archive's layout (spec 8.6): `lab/`, `history/<user>.bash_history`, `transcripts/NN-<label>.txt`, `checks.json` and `meta.json`.

- [ ] **Step 1: Write the failing host test** `test/client-export.test.ts`

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import type { PageConfig } from "../site/client/config.ts";
import { exportMeta, exportName, pageFiles, transcriptName } from "../site/client/export-files.ts";
import { MSG } from "../site/client/messages.ts";

const config = { id: "hello", title: "Hello", disk: { url: "/disk/x.erofs", sha256: "ab".repeat(32) }, build: "b1" } as PageConfig;

test("the archive is named after the lab and the local time", () => {
  assert.equal(exportName("hello", new Date(2026, 11, 9, 7, 5)), "webseed-hello-20261209-0705.tar.gz");
});

test("transcripts are numbered and named after their tabs", () => {
  assert.equal(transcriptName(0, "seed@VM"), "transcripts/01-seed@vm.txt");
  assert.equal(transcriptName(1, "seed@VM (2)"), "transcripts/02-seed@vm-2.txt");
  assert.equal(transcriptName(11, "../../etc"), "transcripts/12-..-..-etc.txt");
  assert.equal(transcriptName(2, "  "), "transcripts/03-terminal.txt");
});

test("meta.json says what made the archive, and that it is not tamper-proof", () => {
  const started = new Date("2026-12-19T01:00:00.000Z");
  const now = new Date("2026-12-19T02:00:00.000Z");
  assert.deepEqual(exportMeta({ config, browser: "UA", started, now }), {
    lab: "hello",
    title: "Hello",
    disk: "ab".repeat(32),
    build: "b1",
    browser: "UA",
    sessionStarted: "2026-12-19T01:00:00.000Z",
    exported: "2026-12-19T02:00:00.000Z",
    note: MSG.exportNote,
  });
});

test("the page's files are the transcripts, checks.json and meta.json", () => {
  const meta = exportMeta({ config, browser: "UA", started: new Date(0), now: new Date(0) });
  const files = pageFiles({
    transcripts: [{ label: "seed@VM", text: "hi\n" }, { label: "victim", text: "" }],
    checks: { "01": { passed: true, at: "2026-12-19T00:00:00.000Z" } },
    meta,
  });
  assert.deepEqual(files.map((f) => f.path), ["transcripts/01-seed@vm.txt", "transcripts/02-victim.txt", "checks.json", "meta.json"]);
  assert.deepEqual(JSON.parse(files[2].data), { "01": { passed: true, at: "2026-12-19T00:00:00.000Z" } });
  assert.deepEqual(JSON.parse(files[3].data), meta);
});
```

`transcriptName(11, "../../etc")` gives a single file name inside `transcripts/`; `buildArchive` also refuses any path with a `/` segment that starts with a dot.

Run: `node --test test/client-export.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 2: Write `site/client/export-files.ts`**

```ts
// What the page adds to an Export archive (spec 8.6), and the archive's name.
import type { PageFile } from "./archive.ts";
import type { PageConfig } from "./config.ts";
import { MSG } from "./messages.ts";
import type { StoredResults } from "./results.ts";

const pad = (n: number) => String(n).padStart(2, "0");

/** webseed-<lab-id>-<YYYYMMDD-HHMM>.tar.gz, in the student's local time. */
export function exportName(labId: string, now: Date): string {
  const day = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  return `webseed-${labId}-${day}-${pad(now.getHours())}${pad(now.getMinutes())}.tar.gz`;
}

/** transcripts/NN-<label>.txt: the label in lower case, with anything but letters, digits, "@", "." and "-" made "-". */
export function transcriptName(index: number, label: string): string {
  const slug = label.toLowerCase().replace(/[^a-z0-9@.-]+/g, "-").replace(/^-+|-+$/g, "") || "terminal";
  return `transcripts/${pad(index + 1)}-${slug}.txt`;
}

export interface ExportMeta {
  lab: string;
  title: string;
  /** The disk's sha256. */
  disk: string;
  /** The site build (build.json). */
  build: string;
  browser: string;
  sessionStarted: string;
  exported: string;
  note: string;
}

export function exportMeta(o: { config: PageConfig; browser: string; started: Date; now: Date }): ExportMeta {
  return {
    lab: o.config.id,
    title: o.config.title,
    disk: o.config.disk.sha256,
    build: o.config.build,
    browser: o.browser,
    sessionStarted: o.started.toISOString(),
    exported: o.now.toISOString(),
    note: MSG.exportNote,
  };
}

export function pageFiles(o: { transcripts: { label: string; text: string }[]; checks: StoredResults; meta: ExportMeta }): PageFile[] {
  return [
    ...o.transcripts.map((t, i) => ({ path: transcriptName(i, t.label), data: t.text })),
    { path: "checks.json", data: `${JSON.stringify(o.checks, null, 2)}\n` },
    { path: "meta.json", data: `${JSON.stringify(o.meta, null, 2)}\n` },
  ];
}
```

- [ ] **Step 3: Write `site/guest/export.sh`**

```bash
#!/bin/bash
# WebSeed's Export (spec 8.6), run as root inside the lab machine by
# site/client/archive.ts. $1 is the staging directory, which already holds
# the page's files (transcripts/, checks.json, meta.json). This adds the
# student's ~/lab and the shells' histories and writes the archive (tar.gz)
# to stdout. An archive over 50 MB is not written: the largest files go to
# stderr and the exit status is 3.
set -euo pipefail
stage=$1
limit=$((50 * 1024 * 1024))
out=$(mktemp /tmp/webseed-export-XXXXXX)
trap 'rm -rf "$stage" "$out"' EXIT

mkdir -p "$stage/lab" "$stage/history"
if [ -d /home/seed/lab ]; then
	cp -a /home/seed/lab/. "$stage/lab/"
fi
for user in seed root; do
	home=$(getent passwd "$user" | cut -d: -f6)
	if [ -f "$home/.bash_history" ]; then
		cp "$home/.bash_history" "$stage/history/$user.bash_history"
	fi
done

tar -czf "$out" -C "$stage" .
size=$(stat -c %s "$out")
if [ "$size" -gt "$limit" ]; then
	echo "the archive would be $((size / 1024 / 1024)) MB, over the 50 MB limit. The largest files in ~/lab:" >&2
	# sed, not head, reads all its input, so sort never gets SIGPIPE under pipefail.
	find "$stage/lab" -type f -printf '%s %P\n' | sort -rn | sed -n '1,5p' | while read -r bytes path; do
		echo "  ~/lab/$path ($((bytes / 1024 / 1024)) MB)" >&2
	done
	exit 3
fi
cat "$out"
```

Make it executable: `chmod +x site/guest/export.sh`.

- [ ] **Step 4: Write `site/client/archive.ts` and `site/client/env.d.ts`**

`site/client/archive.ts`:

```ts
// Builds the Export archive in the guest (spec 8.6, R1). The page stages its
// own files under STAGE, then export.sh adds the student's work and packs it.
// No DOM here: test/vm/export.test.ts runs it under Node.
import type { ExecOptions, ExecResult } from "unkernel/web";
import { cleanText } from "../../src/lab/check.ts";

export const STAGE = "/tmp/webseed-export";
const MAX_ARCHIVE_BUFFER = 64 * 1024 * 1024;
/** Relative paths whose segments start with a letter or digit: nothing can leave STAGE. */
const SAFE_PATH = /^[a-z0-9][a-z0-9@._-]*(\/[a-z0-9][a-z0-9@._-]*)*$/;

/** What the archive needs of the machine: WorkerKernel and the Node KernelInstance fit it. */
export interface GuestExec {
  exec(file: string, args: readonly string[] | undefined, opts: ExecOptions & { encoding: "buffer" }): Promise<ExecResult<Uint8Array>>;
}

export interface PageFile {
  /** Relative to the archive's root. */
  path: string;
  data: string;
}

/** The archive would be over 50 MB. `detail` (from export.sh) names the largest files. */
export class ExportTooLarge extends Error {
  detail: string;
  constructor(detail: string) {
    super(detail);
    this.name = "ExportTooLarge";
    this.detail = detail;
  }
}

const text = (b: Uint8Array) => new TextDecoder().decode(b);

export async function buildArchive(vm: GuestExec, files: PageFile[], script: string): Promise<Uint8Array> {
  for (const f of files) if (!SAFE_PATH.test(f.path)) throw new Error(`bad export path: ${JSON.stringify(f.path)}`);
  const asRoot = { user: "root", encoding: "buffer" } as const;
  await vm.exec("rm", ["-rf", STAGE], asRoot);
  for (const f of files) {
    const r = await vm.exec("bash", ["-c", 'mkdir -p "$(dirname "$1")" && cat > "$1"', "stage", `${STAGE}/${f.path}`], { ...asRoot, input: f.data });
    if (r.exitCode !== 0) throw new Error(`could not stage ${f.path}: ${cleanText(text(r.stderr))}`);
  }
  const r = await vm.exec("bash", ["-c", script, "export.sh", STAGE], { ...asRoot, maxBuffer: MAX_ARCHIVE_BUFFER });
  if (r.exitCode === 0) return r.stdout;
  const err = cleanText(text(r.stderr)).trim();
  if (r.exitCode === 3) throw new ExportTooLarge(err);
  throw new Error(err || `export.sh exited with status ${r.exitCode}`);
}
```

`site/client/env.d.ts`:

```ts
// Guest scripts are bundled as text (site/build.ts: loader ".sh": "text").
declare module "*.sh" {
  const text: string;
  export default text;
}
```

Run: `node --test test/client-export.test.ts`
Expected: PASS, 4 tests.

- [ ] **Step 5: Write `test/vm/export.test.ts`**

```ts
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadLab } from "../../src/lab/load.ts";
import { ROOT } from "../../src/paths.ts";
import { sh } from "../../src/vm/boot.ts";
import { buildPrebuilt, startLab, type LabVm } from "../../src/vm/lab.ts";
import { ExportTooLarge, buildArchive, type PageFile } from "../../site/client/archive.ts";

const FIXTURE = join(ROOT, "test", "fixtures", "labs", "hello");
const SCRIPT = readFileSync(join(ROOT, "site", "guest", "export.sh"), "utf8");
const FILES: PageFile[] = [
  { path: "transcripts/01-seed@vm.txt", data: "seed@VM:~$ echo hi\nhi\n" },
  { path: "checks.json", data: '{"01":{"passed":true,"at":"2026-12-19T00:00:00.000Z"}}\n' },
  { path: "meta.json", data: '{"lab":"hello"}\n' },
];

describe("Export's archive, built in the guest", { timeout: 600_000 }, () => {
  let m: LabVm;
  let dir: string;
  before(async () => {
    const lab = await loadLab(FIXTURE);
    await buildPrebuilt(lab);
    m = await startLab(lab);
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
    dir = mkdtempSync(join(tmpdir(), "webseed-export-"));
  });
  after(async () => {
    await m?.close();
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  test("holds the student's lab, the histories and the page's files", async () => {
    await sh(m.vm, "echo 42 > ~/lab/answer.txt; echo 'cat ~/lab/answer.txt' >> ~/.bash_history", { user: "seed" });
    const tgz = join(dir, "work.tar.gz");
    writeFileSync(tgz, await buildArchive(m.vm, FILES, SCRIPT));
    const out = join(dir, "work");
    mkdirSync(out);
    execFileSync("tar", ["-xzf", tgz, "-C", out]);
    assert.equal(readFileSync(join(out, "lab", "answer.txt"), "utf8"), "42\n");
    assert.equal(readFileSync(join(out, "lab", "hello.txt"), "utf8"), "Hello from the fixture lab.\n");
    assert.match(readFileSync(join(out, "history", "seed.bash_history"), "utf8"), /cat ~\/lab\/answer\.txt/);
    for (const f of FILES) assert.equal(readFileSync(join(out, f.path), "utf8"), f.data);
    assert.equal(await sh(m.vm, "ls -d /tmp/webseed-export* 2>/dev/null | wc -l"), "0\n", "nothing is left in /tmp");
  });

  test("refuses an archive over 50 MB and names the largest files", async () => {
    await sh(m.vm, "head -c 60M /dev/urandom > ~/lab/big.bin", { user: "seed", timeoutMs: 180_000 });
    try {
      await assert.rejects(buildArchive(m.vm, FILES, SCRIPT), (e: unknown) => {
        assert.ok(e instanceof ExportTooLarge);
        assert.match(e.detail, /over the 50 MB limit/);
        assert.match(e.detail, /~\/lab\/big\.bin \(60 MB\)/);
        return true;
      });
    } finally {
      await sh(m.vm, "rm -f ~/lab/big.bin", { user: "seed" });
    }
  });

  test("refuses a path that could leave the staging directory", async () => {
    for (const path of ["../etc/passwd", "a/../../x", "/etc/x", ".hidden"]) {
      await assert.rejects(buildArchive(m.vm, [{ path, data: "x" }], SCRIPT), /bad export path/, path);
    }
  });
});
```

Run outside the sandbox: `node --test test/vm/export.test.ts`
Expected: PASS, 3 tests.

- [ ] **Step 6: Write `site/client/export.ts`**

```ts
// The Export button (spec 8.6): the guest builds the archive, and the page
// offers it as a download.
import exportScript from "../guest/export.sh";
import { cleanText } from "../../src/lab/check.ts";
import { ExportTooLarge, buildArchive, type GuestExec } from "./archive.ts";
import type { PageConfig } from "./config.ts";
import { exportMeta, exportName, pageFiles } from "./export-files.ts";
import { MSG } from "./messages.ts";
import type { StoredResults } from "./results.ts";
import type { Ui } from "./ui.ts";

export interface ExportWiring {
  ui: Ui;
  vm: GuestExec;
  config: PageConfig;
  /** When this page session started (meta.json). */
  started: Date;
  transcripts: () => { label: string; text: string }[];
  results: () => StoredResults;
}

export function wireExport(w: ExportWiring): void {
  const button = w.ui.button("export");
  const label = button.textContent ?? "";
  button.disabled = false;
  button.addEventListener("click", async () => {
    button.disabled = true;
    button.textContent = MSG.exporting;
    try {
      const now = new Date();
      const meta = exportMeta({ config: w.config, browser: navigator.userAgent, started: w.started, now });
      const files = pageFiles({ transcripts: w.transcripts(), checks: w.results(), meta });
      download(document, await buildArchive(w.vm, files, exportScript), exportName(w.config.id, now));
    } catch (e) {
      w.ui.banner(e instanceof ExportTooLarge ? MSG.exportTooLarge(e.detail) : MSG.exportFailed(cleanText(e instanceof Error ? e.message : String(e), 1000)));
    } finally {
      button.textContent = label;
      button.disabled = false;
    }
  });
}

export function download(doc: Document, bytes: Uint8Array, name: string): void {
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/gzip" }));
  const a = doc.createElement("a");
  a.href = url;
  a.download = name;
  doc.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
```

- [ ] **Step 7: Wire it in `site/client/boot.ts`**

Make three changes:

1. Add the imports: `import { wireExport } from "./export.ts";` and `import { loadResults } from "./results.ts";`
2. After `let stopped = false;`, add `const started = new Date();`.
3. Right after `const terms = new Terminals(document, vm, config.termWasm);`, add:

   ```ts
   wireExport({
     ui,
     vm,
     config,
     started,
     transcripts: () => terms.transcripts(),
     results: () => loadResults(pageStore, config.id),
   });
   ```

- [ ] **Step 8: Write `test/web/export.test.ts`**

```ts
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SiteManifest } from "../../site/build.ts";
import type { SiteServer } from "../../site/serve.ts";
import { FIXTURE_SITE, openChrome, startServer, typeLine, waitForReady, waitForText, type Chrome } from "./support.ts";

let server: SiteServer;
let chrome: Chrome;
let dir: string;
before(async () => {
  server = await startServer(FIXTURE_SITE);
  chrome = await openChrome();
  dir = mkdtempSync(join(tmpdir(), "webseed-web-export-"));
});
after(async () => {
  await chrome?.close();
  await server?.close();
  if (dir) rmSync(dir, { recursive: true, force: true });
});

test("Export downloads the student's work, packed in the guest", { timeout: 240_000 }, async () => {
  const site = JSON.parse(readFileSync(join(FIXTURE_SITE, "build.json"), "utf8")) as SiteManifest;
  const page = await chrome.context.newPage();
  await page.goto(`${server.url}/labs/hello/`);
  await waitForReady(page);
  await typeLine(page, 0, "echo 42 > ~/lab/answer.txt; echo EXPORT-$((2*3))");
  await waitForText(page, "#pane-0", /EXPORT-6/);
  await page.locator('[data-check="01"] button').click();
  await waitForText(page, '[data-check="01"] .result', /^Passed/);

  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 120_000 }), page.locator("#export").click()]);
  assert.match(download.suggestedFilename(), /^webseed-hello-\d{8}-\d{4}\.tar\.gz$/);
  const tgz = join(dir, "export.tar.gz");
  await download.saveAs(tgz);
  const out = join(dir, "export");
  mkdirSync(out);
  execFileSync("tar", ["-xzf", tgz, "-C", out]);

  assert.equal(readFileSync(join(out, "lab", "answer.txt"), "utf8"), "42\n");
  assert.match(readFileSync(join(out, "transcripts", "01-seed@vm.txt"), "utf8"), /EXPORT-6/);
  assert.doesNotMatch(readFileSync(join(out, "transcripts", "01-seed@vm.txt"), "utf8"), /\x1b/);
  assert.equal(JSON.parse(readFileSync(join(out, "checks.json"), "utf8"))["01"].passed, true);
  const meta = JSON.parse(readFileSync(join(out, "meta.json"), "utf8"));
  assert.equal(meta.lab, "hello");
  assert.equal(meta.disk, site.disk.sha256);
  assert.equal(meta.build, site.build);
  assert.match(meta.note, /not tamper-proof/);
  assert.equal(await page.locator("#export").isDisabled(), false);
  await page.close();
});
```

- [ ] **Step 9: Run the checks**

```bash
node --test test/*.test.ts
./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/tsc --noEmit -p site/client && echo TSC-OK
```

Then, outside the sandbox:

```bash
node site/build.ts && node site/build.ts --labs test/fixtures/labs --out out/site-fixture
node --test --test-concurrency=1 test/vm/export.test.ts test/web/*.test.ts
```

Expected: all pass. Check that the page code budget in `test/web/build.test.ts` still passes, since the client grew.

- [ ] **Step 10: Commit**

```bash
git add site/guest/export.sh site/client/env.d.ts site/client/archive.ts site/client/export-files.ts site/client/export.ts site/client/boot.ts test/client-export.test.ts test/vm/export.test.ts test/web/export.test.ts
git commit -m "feat: Export the student's work as an archive built in the guest

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Reset, Restart and saving on leave

**Files:**
- Create: `site/client/reset.ts`
- Modify: `site/client/boot.ts`, `docs/superpowers/specs/2026-12-17-webseed-design.md` (section 12)
- Test: `test/client-reset.test.ts` (host); `test/web/lifecycle.test.ts` (Chrome, fixture site)

**Interfaces:**
- Consumes:
  - `MSG.resetConfirm`, `MSG.resetLab`, `MSG.resetFailed`, `MSG.state.resetting`, `MSG.restart` and `MSG.reload` (Task 4);
  - `dataDiskName` (Task 6); `clearResults` (Task 7); `boot.ts` as of Task 8;
  - from `unkernel/web`: `resetDataDisk({ name, backend: "opfs" })`, `DiskInUseError`, `vm.stop(): Promise<ExitResult>` and `vm.sync({ timeout }): Promise<boolean>`.
- Produces:
  - `reset.ts`: `retryWhileInUse(run, o)` and `resetLab(o: { vm; resetDisk; inUse; clear }): Promise<void>`.
  - Page behaviour:
    - The Reset lab button is enabled once the lab's lock is held. It asks to confirm, stops the machine, deletes the data disk and the stored results, and reloads.
    - The setup-failed banner offers Reset lab.
    - The stopped banner offers Restart, which reloads the page.
    - When the page is hidden, the machine syncs its disks.

- [ ] **Step 1: Write the failing host test** `test/client-reset.test.ts`

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { resetLab, retryWhileInUse } from "../site/client/reset.ts";

class InUse extends Error {}
const inUse = (e: unknown) => e instanceof InUse;
const noSleep = async () => {};

test("retryWhileInUse retries while the disk is still held, then succeeds", async () => {
  let tries = 0;
  const r = await retryWhileInUse(
    async () => {
      if (++tries < 3) throw new InUse();
      return "done";
    },
    { inUse, sleep: noSleep },
  );
  assert.equal(r, "done");
  assert.equal(tries, 3);
});

test("retryWhileInUse gives up after its attempts, and does not retry other errors", async () => {
  let tries = 0;
  await assert.rejects(retryWhileInUse(async () => { tries++; throw new InUse(); }, { inUse, attempts: 4, sleep: noSleep }), InUse);
  assert.equal(tries, 4);
  tries = 0;
  await assert.rejects(retryWhileInUse(async () => { tries++; throw new Error("other"); }, { inUse, sleep: noSleep }), /other/);
  assert.equal(tries, 1);
});

test("resetLab stops the machine before deleting its disk, then clears the results", async () => {
  const steps: string[] = [];
  await resetLab({
    vm: { stop: async () => void steps.push("stop") },
    resetDisk: async () => void steps.push("disk"),
    inUse,
    clear: () => void steps.push("clear"),
  });
  assert.deepEqual(steps, ["stop", "disk", "clear"]);
});

test("resetLab works with no machine, and goes on if stopping fails", async () => {
  const steps: string[] = [];
  await resetLab({ vm: null, resetDisk: async () => void steps.push("disk"), inUse, clear: () => void steps.push("clear") });
  await resetLab({
    vm: { stop: async () => { throw new Error("already stopped"); } },
    resetDisk: async () => void steps.push("disk"),
    inUse,
    clear: () => void steps.push("clear"),
  });
  assert.deepEqual(steps, ["disk", "clear", "disk", "clear"]);
});
```

Run: `node --test test/client-reset.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 2: Write `site/client/reset.ts`**

```ts
// Reset lab (spec 8.7): stop the machine, delete the lab's data disk and its
// stored Check results. The page then reloads, which boots a fresh machine.

/** Runs `run`, retrying while the disk is still held by a closing worker. */
export async function retryWhileInUse<T>(
  run: () => Promise<T>,
  o: { inUse: (e: unknown) => boolean; attempts?: number; delayMs?: number; sleep?: (ms: number) => Promise<void> },
): Promise<T> {
  const attempts = o.attempts ?? 10;
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  for (let i = 1; ; i++) {
    try {
      return await run();
    } catch (e) {
      if (!o.inUse(e) || i >= attempts) throw e;
      await sleep(o.delayMs ?? 500);
    }
  }
}

export async function resetLab(o: {
  vm: { stop(): Promise<unknown> } | null;
  resetDisk: () => Promise<void>;
  inUse: (e: unknown) => boolean;
  clear: () => void;
}): Promise<void> {
  await o.vm?.stop().catch(() => undefined);
  await retryWhileInUse(o.resetDisk, { inUse: o.inUse });
  o.clear();
}
```

Run: `node --test test/client-reset.test.ts`
Expected: PASS, 4 tests.

- [ ] **Step 3: Wire it in `site/client/boot.ts`**

Make these changes:

1. In the `unkernel/web` import, add `DiskInUseError` and `resetDataDisk`. Change `import { loadResults } from "./results.ts";` to `import { clearResults, loadResults } from "./results.ts";`. Add `import { resetLab } from "./reset.ts";`.
2. After `const started = new Date();`, add `let resetting = false;`.
3. Add this function after `runSetup`:

   ```ts
   /** Reset lab (spec 8.7), after a confirmation that suggests exporting first. */
   async function reset(opfs: boolean): Promise<void> {
     if (!confirm(MSG.resetConfirm)) return;
     resetting = true;
     ui.state(MSG.state.resetting);
     try {
       await resetLab({
         vm: machine,
         resetDisk: opfs ? () => resetDataDisk({ name: dataDiskName(config.id), backend: "opfs" }) : async () => {},
         inUse: (e) => e instanceof DiskInUseError,
         clear: () => clearResults(pageStore, config.id),
       });
       location.reload();
     } catch (e) {
       resetting = false;
       ui.banner(MSG.resetFailed(reason(e)), { label: MSG.reload, run: () => location.reload() });
     }
   }
   ```

4. In `main()`, right after the loop `for (const n of storage.notices) ui.notice(n);`, add:

   ```ts
   const resetButton = ui.button("reset");
   resetButton.disabled = false;
   resetButton.addEventListener("click", () => void reset(storage.opfs));
   ```

5. Right after `machine = vm;`, add:

   ```ts
   // Keep the student's latest work when the tab is hidden or closed (spec 8.7).
   const save = () => void vm.sync({ timeout: 5_000 }).catch(() => false);
   document.addEventListener("visibilitychange", () => {
     if (document.visibilityState === "hidden") save();
   });
   addEventListener("pagehide", save);
   ```

6. Make the `vm.exited` handler start with `if (resetting) return;`, before `stopped = true;`. Add `ui.button("export").disabled = true;` after `checks.disable();`.
7. Replace `ui.banner(MSG.setupFailed);` with:

   ```ts
   ui.banner(MSG.setupFailed, { label: MSG.resetLab, run: () => void reset(storage.opfs) });
   ```

- [ ] **Step 4: Write `test/web/lifecycle.test.ts`**

```ts
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import type { SiteServer } from "../../site/serve.ts";
import { MSG } from "../../site/client/messages.ts";
import { FIXTURE_SITE, openChrome, startServer, typeLine, waitForReady, waitForText, type Chrome } from "./support.ts";

let server: SiteServer;
let chrome: Chrome;
before(async () => {
  server = await startServer(FIXTURE_SITE);
  chrome = await openChrome();
});
after(async () => {
  await chrome?.close();
  await server?.close();
});

const RESULT = '[data-check="01"] .result';

async function passCheck(page: Page): Promise<void> {
  await typeLine(page, 0, "echo 42 > ~/lab/answer.txt; sync; echo SAVED-$((1+1))");
  await waitForText(page, "#pane-0", /SAVED-2/);
  await page.locator('[data-check="01"] button').click();
  await waitForText(page, RESULT, /^Passed/);
}

test("Reset lab asks first; dismissed, it changes nothing; accepted, the lab starts fresh", { timeout: 300_000 }, async () => {
  const page = await chrome.context.newPage();
  await page.goto(`${server.url}/labs/hello/`);
  await waitForReady(page);
  await passCheck(page);

  page.once("dialog", (d) => {
    assert.equal(d.message(), MSG.resetConfirm);
    void d.dismiss();
  });
  await page.locator("#reset").click();
  assert.equal(await page.locator("#state").textContent(), MSG.state.ready);
  await typeLine(page, 0, "cat ~/lab/answer.txt; echo KEPT-$((1+1))");
  await waitForText(page, "#pane-0", /42\s[\s\S]*KEPT-2/);

  page.once("dialog", (d) => void d.accept());
  await Promise.all([page.waitForEvent("load", { timeout: 60_000 }), page.locator("#reset").click()]);
  await waitForReady(page);
  assert.equal(await page.locator(RESULT).textContent(), "");
  assert.equal(await page.evaluate(() => localStorage.getItem("webseed:hello:checks")), null);
  await typeLine(page, 0, "ls ~/lab/answer.txt 2>&1; echo FRESH-$((1+1))");
  await waitForText(page, "#pane-0", /No such file[\s\S]*FRESH-2/);
  await page.close();
});

test("a machine that powers off shows Stopped with Restart, which boots it again", { timeout: 300_000 }, async () => {
  const page = await chrome.context.newPage();
  await page.goto(`${server.url}/labs/hello/`);
  await waitForReady(page);
  await typeLine(page, 0, "echo dees | sudo -S poweroff");
  await waitForText(page, "#state", new RegExp(`^${MSG.state.stopped}$`));
  await waitForText(page, "#banner", /The lab machine stopped/);
  assert.equal(await page.locator('[data-check="01"] button').isDisabled(), true);
  await Promise.all([page.waitForEvent("load"), page.locator("#banner button", { hasText: MSG.restart }).click()]);
  await waitForReady(page);
  await page.close();
});

test("a failed setup shows its output and offers Reset lab, which repairs it", { timeout: 300_000 }, async () => {
  const page = await chrome.context.newPage();
  await page.goto(`${server.url}/labs/hello/`);
  await waitForReady(page);
  // The fixture's setup.sh installs a program under /opt/seed/run; a plain file there makes it fail.
  await typeLine(page, 0, "echo dees | sudo -S sh -c 'rm -rf /opt/seed/run && touch /opt/seed/run && sync'; echo BROKE-$((1+1))");
  await waitForText(page, "#pane-0", /BROKE-2/);
  await page.reload();
  await waitForText(page, "#state", new RegExp(`^${MSG.state.setupFailed}$`), 120_000);
  await waitForText(page, "#banner", new RegExp(MSG.setupFailed.slice(0, 30)));
  await waitForText(page, "#pane-0", /\/opt\/seed\/run/);
  page.once("dialog", (d) => void d.accept());
  await Promise.all([page.waitForEvent("load", { timeout: 60_000 }), page.locator("#banner button", { hasText: MSG.resetLab }).click()]);
  await waitForReady(page);
  await page.close();
});
```

- [ ] **Step 5: Record the spec's open rows**

In spec section 12, after the table and before "Deploys during a term should not change the disk…", add:

```markdown
In unkernel `0.3.0-261211-8c60aa6`, two rows have no banner yet: "Disk read fails" and "unkernel safe mode". In worker mode the page gets no signal for either; the guest sees I/O errors, and a machine that stops shows the "stopped" banner. `onDiskError` reports only failed saves of the data disk, and shows a banner that suggests Export and a reload. The page syncs the machine's disks when the tab is hidden or closed.
```

- [ ] **Step 6: Run the checks**

```bash
node --test test/*.test.ts
./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/tsc --noEmit -p site/client && echo TSC-OK
```

Then, outside the sandbox:

```bash
node site/build.ts && node site/build.ts --labs test/fixtures/labs --out out/site-fixture
node --test --test-concurrency=1 test/web/*.test.ts
```

Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add site/client/reset.ts site/client/boot.ts test/client-reset.test.ts test/web/lifecycle.test.ts docs/superpowers/specs/2026-12-17-webseed-design.md
git commit -m "feat: Reset lab, Restart after a stop, and save when the tab is hidden

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Browser budgets and spike S1 in Chrome (local)

**Files:**
- Create: `test/web/budgets.test.ts`, `scripts/update-measured.ts`, `site/measured.json` (generated, committed)
- Modify: `docs/superpowers/specs/2026-12-17-webseed-design.md` (section 14, S1), `README.md`
- Test: the budgets test itself

**Interfaces:**
- Consumes:
  - `BUDGET` and `SLACK` (`src/budgets.ts`), `record` and `MEASUREMENTS_DIR` (`src/measure.ts`), `loadLabs`;
  - `MARK` and `checkMeasure` (Task 6);
  - `openChrome`, `startServer`, `waitForReady` and `SITE` (Task 4), and `SiteServer.bytes` and `resetBytes()`.
- Produces:
  - `out/measurements/browser.json` (local server) or `browser-remote.json` (`WEBSEED_URL`). Each lab id maps to `{ base, first: Visit, warm: Visit, budgets, at }`, where `Visit = { bytes, diskBytes, promptMs, setupMs, checkMs }`.
  - `scripts/update-measured.ts`, which writes `site/measured.json` as `{ [labId]: { bytes, date } }`. The home page shows it (`renderHome`'s `downloads`).

- [ ] **Step 1: Write `test/web/budgets.test.ts`**

```ts
// The browser budgets (spec 10) and the browser half of spike S1 (spec 14),
// measured in Chrome. Each lab gets a new profile (a first visit), then a
// second visit in the same profile (warm). Locally, the site comes from
// site/serve.ts, which counts the body bytes it sends. With WEBSEED_URL set to
// the deployed site, bytes are Chrome's own transfer sizes, and the results go
// to out/measurements/browser-remote.json.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Request } from "playwright-core";
import { BUDGET, SLACK } from "../../src/budgets.ts";
import { loadLabs } from "../../src/lab/load.ts";
import { record } from "../../src/measure.ts";
import { MARK, checkMeasure } from "../../site/client/marks.ts";
import type { SiteServer } from "../../site/serve.ts";
import { SITE, openChrome, startServer, waitForReady, type Chrome } from "./support.ts";

const REMOTE = process.env.WEBSEED_URL?.replace(/\/+$/, "");
const NAME = REMOTE ? "browser-remote" : "browser";

interface Visit {
  /** Bytes fetched from the page's start until the first shell prompt. */
  bytes: number;
  /** Of which disk bytes (remote mode only; 0 locally). */
  diskBytes: number;
  /** From navigation to the first shell prompt, including the service worker's one reload on a first visit. */
  promptMs: number;
  setupMs: number;
  /** The lab's first Check (it fails on a fresh lab, which does not matter for its time); null without checks. */
  checkMs: number | null;
}

async function visit(chrome: Chrome, base: string, id: string, server: SiteServer | null): Promise<Visit> {
  let transferred = 0;
  let diskBytes = 0;
  let counting = true;
  const onFinished = async (req: Request) => {
    const sizes = await req.sizes().catch(() => null);
    if (!counting || !sizes) return;
    transferred += sizes.responseHeadersSize + sizes.responseBodySize;
    if (req.url().includes("/disk/")) diskBytes += sizes.responseBodySize;
  };
  chrome.context.on("requestfinished", onFinished);
  server?.resetBytes();
  const page = await chrome.context.newPage();
  try {
    const t0 = Date.now();
    await page.goto(`${base}/labs/${id}/`);
    await page.waitForFunction((mark) => performance.getEntriesByName(mark).length > 0, MARK.prompt, { timeout: 180_000, polling: 50 });
    const promptMs = Date.now() - t0;
    const bytes = server ? server.bytes : transferred;
    counting = false;
    await waitForReady(page, 180_000);
    const setupMs = await page.evaluate(
      ([start, done]) => performance.measure("webseed:setup", start, done).duration,
      [MARK.setupStart, MARK.setupDone] as const,
    );
    let checkMs: number | null = null;
    const box = page.locator("[data-check]").first();
    if ((await box.count()) > 0) {
      const checkId = (await box.getAttribute("data-check")) ?? "";
      await box.locator("button").click();
      await page.waitForFunction((name) => performance.getEntriesByName(name).length > 0, checkMeasure(checkId), { timeout: 60_000 });
      checkMs = await page.evaluate((name) => performance.getEntriesByName(name)[0].duration, checkMeasure(checkId));
    }
    return { bytes, diskBytes, promptMs, setupMs, checkMs };
  } finally {
    chrome.context.off("requestfinished", onFinished);
    await page.close();
  }
}

for (const lab of await loadLabs()) {
  const { id, category } = lab.manifest;
  describe(`browser budgets: ${id}`, { timeout: 900_000 }, () => {
    test("first and warm visits meet spec section 10", async () => {
      const server = REMOTE ? null : await startServer(SITE);
      const base = REMOTE ?? server!.url;
      const chrome = await openChrome();
      try {
        const first = await visit(chrome, base, id, server);
        const warm = await visit(chrome, base, id, server);
        const budgets = {
          bytes: BUDGET.fetchBeforePromptBytes,
          promptFirstMs: BUDGET.promptFirstMs * SLACK,
          promptWarmMs: BUDGET.promptWarmMs * SLACK,
          setupMs: BUDGET.setupMs[category] * SLACK,
          checkMs: BUDGET.checkMs * SLACK,
        };
        record(NAME, id, { base, first, warm, budgets });
        if (REMOTE) assert.ok(first.diskBytes > 0, "Chrome reported no disk transfers, so the byte count would be too low");
        assert.ok(first.bytes <= budgets.bytes, `first visit fetched ${first.bytes} B before the prompt`);
        assert.ok(first.promptMs <= budgets.promptFirstMs, `first prompt after ${first.promptMs} ms`);
        assert.ok(warm.promptMs <= budgets.promptWarmMs, `warm prompt after ${warm.promptMs} ms`);
        for (const v of [first, warm]) {
          assert.ok(v.setupMs <= budgets.setupMs, `setup.sh took ${v.setupMs} ms`);
          if (v.checkMs !== null) assert.ok(v.checkMs <= budgets.checkMs, `a Check took ${v.checkMs} ms`);
        }
      } finally {
        await chrome.close();
        await server?.close();
      }
    });
  });
}
```

- [ ] **Step 2: Run it locally**

Outside the sandbox, after building the site:

```bash
node site/build.ts
node --test --test-concurrency=1 test/web/budgets.test.ts
cat out/measurements/browser.json
```

Expected: PASS for all three labs. `out/measurements/browser.json` has `first` and `warm` for each lab.

If a budget fails, do not raise it. Report the measured numbers as DONE_WITH_CONCERNS, with the failing lab and measure. The spec says a lab that misses a budget is fixed, moved to "later" or dropped, and that decision is the user's.

- [ ] **Step 3: Write `scripts/update-measured.ts`**

```ts
// Copies each lab's measured first-visit download into site/measured.json,
// which the home page shows (spec 8.1). It reads the deployed site's
// measurements (out/measurements/browser-remote.json) when they exist, else the
// local ones (browser.json). Usage: node scripts/update-measured.ts
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { MEASUREMENTS_DIR } from "../src/measure.ts";
import { ROOT } from "../src/paths.ts";

interface Row {
  first?: { bytes?: unknown };
  at?: unknown;
}

const source = ["browser-remote", "browser"].map((n) => join(MEASUREMENTS_DIR, `${n}.json`)).find((f) => existsSync(f));
if (!source) throw new Error(`no browser measurements in ${MEASUREMENTS_DIR}: run test/web/budgets.test.ts first`);
const rows = JSON.parse(readFileSync(source, "utf8")) as Record<string, Row>;
const out: Record<string, { bytes: number; date: string }> = {};
for (const id of Object.keys(rows).sort()) {
  const { first, at } = rows[id];
  if (typeof first?.bytes === "number" && typeof at === "string") out[id] = { bytes: first.bytes, date: at.slice(0, 10) };
}
writeFileSync(join(ROOT, "site", "measured.json"), `${JSON.stringify(out, null, 2)}\n`);
console.log(`site/measured.json: ${Object.keys(out).length} labs, from ${relative(ROOT, source)}`);
```

Run: `node scripts/update-measured.ts && cat site/measured.json`
Expected: three labs, each with `bytes` and a `date` of the form `2026-12-19`.

Then rebuild the site and check that the home page shows the sizes: `node site/build.ts && grep -o 'downloads at most [0-9]* MB' out/site/index.html`.

- [ ] **Step 4: Record S1's browser half in the spec**

In spec section 14, "Results", add a bullet after the "S1 Disk (Node half only)" bullet. Use the numbers from `out/measurements/browser.json`: round bytes to MB with one decimal, and times to 0.1 s.

```markdown
- **S1 Disk (browser half, local server):** <pass or fail per measure>. In Chrome <version>, worker mode, cross-origin isolated through the service worker, served by `site/serve.ts`, which behaves like Pages but is local, so no network time. A first visit fetched <N> to <M> MB before the prompt (budget 40 MB), and the prompt came after <a> to <b> s (budget 15 s), including the one reload. A warm visit reached the prompt in <c> to <d> s (budget 3 s). `setup.sh` took <e> to <f> s, and a Check <g> to <h> s. The figures from a Pages deployment are in Plan 2's Task 12.
```

Replace every `<…>` with a measured value. "Pass" needs every measure within its budget for the crypto lab, as S1's pass condition says. Give the Chrome version from `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --version` (Playwright's persistent contexts have no `browser()`).

- [ ] **Step 5: Document it**

In `README.md`, under Testing, add:
- `npm run test:web` includes the browser budgets (`test/web/budgets.test.ts`), which take a few minutes;
- `WEBSEED_URL=https://ORG.github.io node --test test/web/budgets.test.ts` measures the deployed site;
- `node scripts/update-measured.ts` copies the latest first-visit sizes into `site/measured.json` for the home page.

- [ ] **Step 6: Commit**

```bash
git add test/web/budgets.test.ts scripts/update-measured.ts site/measured.json docs/superpowers/specs/2026-12-17-webseed-design.md README.md
git commit -m "test: browser budgets and spike S1 in Chrome

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: CI and deployment

**Files:**
- Create: `disk/id.ts`, `scripts/disk-id.ts`, `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`
- Modify: `disk/build.ts` (use `disk/id.ts`), `README.md`, `docs/superpowers/specs/2026-12-17-webseed-design.md` (sections 4, 5.2 and 15)
- Test: `test/disk-id.test.ts`

**Interfaces:**
- Consumes:
  - `disk/build.ts`'s `filesUnder`, `unkernelVersion` and `stamp`, which move into `disk/id.ts`;
  - the test suites from Tasks 1 to 10.
- Produces:
  - `disk/id.ts`: `filesUnder(dir)`, `unkernelVersion()`, `stamp(names)`, `provisionStamp()`, and `diskId()` (`seed-<12 hex>`, as `disk.json`'s `id`).
  - `scripts/disk-id.ts`, which prints `diskId()`.
  - The workflows. The release `disk-<id>` holds `seed.erofs` and `disk.json`.

- [ ] **Step 1: Write the failing test** `test/disk-id.test.ts`

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { diskId, provisionStamp } from "../disk/id.ts";
import { diskPath } from "../src/paths.ts";

test("the disk id names the build's inputs", () => {
  assert.match(diskId(), /^seed-[0-9a-f]{12}$/);
  assert.equal(diskId(), diskId());
  assert.match(provisionStamp(), /^[0-9a-f]{64}$/);
  assert.notEqual(diskId().slice(5), provisionStamp().slice(0, 12), "packing is part of the id, not of the provisioning stamp");
});

const meta = join(dirname(diskPath()), "disk.json");
test("it matches the id of the disk built from these inputs", { skip: !existsSync(meta) && "no local disk" }, () => {
  assert.equal(diskId(), JSON.parse(readFileSync(meta, "utf8")).id);
});
```

Run: `node --test test/disk-id.test.ts`
Expected: FAIL, cannot find `disk/id.ts`.

- [ ] **Step 2: Move the id into `disk/id.ts`**

Create `disk/id.ts`. Move `filesUnder`, `unkernelVersion` and `stamp` out of `disk/build.ts`, export them, and add `provisionStamp` and `diskId`:

```ts
// The disk build's input id (spec 5.3): a hash of what disk/build.ts reads
// and of the unkernel version. CI names the disk's release after it
// (disk-<id>), so the disk is rebuilt only when an input changes.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { ROOT } from "../src/paths.ts";

const DISK = join(ROOT, "disk");

export function filesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? filesUnder(join(dir, e.name)) : [join(dir, e.name)],
  );
}

export function unkernelVersion(): string {
  return JSON.parse(readFileSync(join(ROOT, "node_modules", "unkernel", "package.json"), "utf8")).version;
}

/** A hash of the named disk/ files (and every file under disk/rootfs) and the unkernel version. */
export function stamp(names: string[]): string {
  const h = createHash("sha256");
  h.update(`unkernel ${unkernelVersion()}\n`);
  const files = [...names, ...filesUnder(join(DISK, "rootfs")).map((f) => relative(DISK, f))].sort();
  for (const f of files) {
    h.update(`${f}\n`);
    h.update(readFileSync(join(DISK, f)));
  }
  return h.digest("hex");
}

/** Boot 1's inputs: provisioning reruns when this changes. */
export const provisionStamp = () => stamp(["packages.txt", "provision.sh"]);

/** The disk's id, as disk.json records it. */
export const diskId = () => `seed-${stamp(["packages.txt", "provision.sh", "pack.sh"]).slice(0, 12)}`;
```

These three bodies are the ones in `disk/build.ts` today. If they differ when you read it, move the versions from `disk/build.ts` instead. In `disk/build.ts`:
- delete `filesUnder`, `unkernelVersion` and `stamp`;
- import `{ diskId, provisionStamp, unkernelVersion } from "./id.ts"`;
- replace `const provisionStamp = stamp(["packages.txt", "provision.sh"]);` with `const provision = provisionStamp();`, and rename its later uses to `provision`;
- replace the `const id = …` line with `const id = diskId();`;
- remove imports and constants that are no longer used (the `DISK` constant stays if build.ts still uses it).

Create `scripts/disk-id.ts`:

```ts
// Prints the disk's input id (seed-<12 hex>), for CI. Usage: node scripts/disk-id.ts
import { diskId } from "../disk/id.ts";

console.log(diskId());
```

Run:

```bash
node --test test/disk-id.test.ts
node scripts/disk-id.ts
./node_modules/.bin/tsc --noEmit && echo TSC-OK
```

Expected: PASS, 2 tests. The printed id equals `out/disk/disk.json`'s `id`, and `TSC-OK`.

- [ ] **Step 3: Check the actions' current major versions**

Fetch each of these pages with WebFetch and note its latest major version:
- `https://github.com/actions/checkout/releases/latest`
- `https://github.com/actions/setup-node/releases/latest`
- `https://github.com/actions/cache/releases/latest`
- `https://github.com/actions/upload-artifact/releases/latest`
- `https://github.com/actions/upload-pages-artifact/releases/latest`
- `https://github.com/actions/deploy-pages/releases/latest`

The workflows below use `checkout@v5`, `setup-node@v5`, `cache@v4`, `upload-artifact@v4`, `upload-pages-artifact@v4` and `deploy-pages@v4`. Where a newer major exists, use it, after reading its release notes for breaking changes to the inputs used here. Say which versions you used in the report.

- [ ] **Step 4: Write `.github/workflows/ci.yml`**

```yaml
# Type-check and host tests on every push and pull request. The VM and Chrome
# tests need the disk; they run in deploy.yml.
name: CI
on:
  push:
  pull_request:

permissions:
  contents: read

jobs:
  test:
    runs-on: ubuntu-24.04
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: 26
          cache: npm
      - run: npm ci
      - run: ./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/tsc --noEmit -p site/client
      - run: node --test test/*.test.ts
```

- [ ] **Step 5: Write `.github/workflows/deploy.yml`**

This runs the GitHub CLI on GitHub's runners, where it is installed and authorised by the job's token. It is never run locally.

```yaml
# Deploys the site from main:
# - builds the disk only when its inputs change, as the release disk-<id>;
# - runs the VM and Chrome tests against the disk;
# - publishes the site to GitHub Pages.
# Budgets get WEBSEED_BUDGET_SLACK=3, for the shared runners.
name: Deploy
on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: deploy
  cancel-in-progress: false

jobs:
  disk:
    runs-on: ubuntu-24.04
    timeout-minutes: 300
    permissions:
      contents: write
    outputs:
      id: ${{ steps.id.outputs.id }}
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: 26
          cache: npm
      - run: npm ci
      - id: id
        run: echo "id=$(node scripts/disk-id.ts)" >> "$GITHUB_OUTPUT"
      - id: release
        env:
          GH_TOKEN: ${{ github.token }}
          ID: ${{ steps.id.outputs.id }}
        run: |
          if gh release view "disk-$ID" --repo "$GITHUB_REPOSITORY" > /dev/null 2>&1; then
            echo "exists=true" >> "$GITHUB_OUTPUT"
          else
            echo "exists=false" >> "$GITHUB_OUTPUT"
          fi
      - name: Build the disk (inside unkernel)
        if: steps.release.outputs.exists != 'true'
        run: node disk/build.ts
      - name: Publish the disk as a release
        if: steps.release.outputs.exists != 'true'
        env:
          GH_TOKEN: ${{ github.token }}
          ID: ${{ steps.id.outputs.id }}
        run: |
          built=$(node -e 'console.log(JSON.parse(require("fs").readFileSync("out/disk/disk.json", "utf8")).id)')
          test "$built" = "$ID"
          gh release create "disk-$ID" out/disk/seed.erofs out/disk/disk.json \
            --repo "$GITHUB_REPOSITORY" --title "Disk $ID" \
            --notes "The lab disk, built by run $GITHUB_RUN_ID from $GITHUB_SHA. disk.json gives its sha256."

  site:
    needs: disk
    runs-on: ubuntu-24.04
    timeout-minutes: 120
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: 26
          cache: npm
      - run: npm ci
      - name: Download the disk
        env:
          GH_TOKEN: ${{ github.token }}
          ID: ${{ needs.disk.outputs.id }}
        run: gh release download "disk-$ID" --repo "$GITHUB_REPOSITORY" --dir out/disk
      - uses: actions/cache@v4
        with:
          path: out/prebuilt
          key: prebuilt-${{ needs.disk.outputs.id }}-${{ github.sha }}
          restore-keys: prebuilt-${{ needs.disk.outputs.id }}-
      - name: Build the lab programs (in the guest)
        run: node scripts/build-labs.ts
      - name: VM tests
        env:
          WEBSEED_BUDGET_SLACK: "3"
        run: node --test --test-concurrency=1 test/vm/*.test.ts
      - name: Build the sites
        run: node site/build.ts && node site/build.ts --labs test/fixtures/labs --out out/site-fixture
      - name: Chrome tests
        env:
          WEBSEED_BUDGET_SLACK: "3"
        run: node --test --test-concurrency=1 test/web/*.test.ts
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: measurements
          path: out/measurements
          if-no-files-found: ignore
      - uses: actions/upload-pages-artifact@v4
        with:
          path: out/site

  deploy:
    needs: site
    runs-on: ubuntu-24.04
    permissions:
      pages: write
      id-token: write
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

- [ ] **Step 6: Check the workflows**

- Run `node -e 'for (const f of process.argv.slice(1)) { if (/\t/.test(require("fs").readFileSync(f, "utf8"))) throw new Error(f + " has tabs"); }' .github/workflows/ci.yml .github/workflows/deploy.yml`. Expected: no output.
- Read both files once more against these rules:
  - no `${{ … }}` expression inside a `run:` script except through `env:`;
  - `contents: write` only in the `disk` job;
  - `pages: write` and `id-token: write` only in the `deploy` job;
  - nothing from a pull request reaches `deploy.yml`.

- [ ] **Step 7: Update the docs**

In `README.md`, add a "Deploying" section covering:
- **Pushes to `main`** run `deploy.yml`. It builds the disk inside unkernel on the runner only when its inputs change (`node scripts/disk-id.ts` prints the id, and a release `disk-<id>` holds the disk). Then it runs the VM and Chrome tests and publishes `out/site` to GitHub Pages.
- **Every push and pull request** runs `ci.yml`: the type-check and host tests.
- **One-time setup:** the repository must be public, with Settings → Pages → Source set to "GitHub Actions".
- **A disk build** takes about 35 minutes locally and longer on a shared runner. A deploy that does not change `disk/` or the unkernel version reuses the release.
- **Measuring the deployed site:** `WEBSEED_URL=https://ORG.github.io node --test test/web/budgets.test.ts`, then `node scripts/update-measured.ts`.

In the spec:
- **Section 4:**
  - In the repository layout, change `├── .github/workflows/        disk.yml, deploy.yml` to `├── .github/workflows/        ci.yml, deploy.yml`.
  - Change `│   ├── sw.ts` to `│   ├── sw.js`.
  - Change the `client/` line to `│   ├── client/               boot.ts, terminals.ts, tasks.ts, export.ts and their helpers; browser.ts (web labs, Plan 3)`.
- **Section 5.2:** replace the paragraph that starts "`disk.yml` runs the build when…" with:

  ```markdown
  `deploy.yml`'s `disk` job computes the build's input id (`node scripts/disk-id.ts`). When no release `disk-<id>` exists, it runs `node disk/build.ts` and publishes `seed.erofs` and `disk.json` as that release. The `site` job downloads the release, runs the VM and Chrome tests, and copies the disk into the Pages artifact, named by its sha256. A maintainer can run `node disk/build.ts` locally but never needs to.
  ```

- **Section 15:** in the row "Packing the disk inside the guest is slow under emulation", replace "CI caches the provisioned data disk, keyed by `packages.txt`, `provision.sh` and the unkernel version, so repeated runs skip provisioning." with:

  ```markdown
  CI builds the disk only when its input id (`packages.txt`, `provision.sh`, `pack.sh`, `disk/rootfs` and the unkernel version) has no release yet.
  ```

- [ ] **Step 8: Run the checks**

```bash
node --test test/*.test.ts
./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/tsc --noEmit -p site/client && echo TSC-OK
```

Expected: all pass. The workflows run for the first time in Task 12.

- [ ] **Step 9: Commit**

```bash
git add disk/id.ts disk/build.ts scripts/disk-id.ts test/disk-id.test.ts .github/workflows/ci.yml .github/workflows/deploy.yml README.md docs/superpowers/specs/2026-12-17-webseed-design.md
git commit -m "ci: type-check and host tests on every push; build the disk, test and deploy from main

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 12: First deployment (the user's steps first)

This task is outward-facing. The controller runs it, not a subagent, and asks the user before each outward step. Pushing the branch, creating releases and deploying publish this repository.

**Files:**
- Modify: `README.md`, `docs/superpowers/specs/2026-12-17-webseed-design.md` (replace `ORG`; S1 results), `site/measured.json`

- [ ] **Step 1: Ask the user for the organisation and repository**

Ask in one question:
- the organisation's name (suggest `webseed-labs`);
- confirmation that they created it;
- confirmation that they created the empty public repository `ORG/ORG.github.io`;
- confirmation that they set Settings → Pages → Source to "GitHub Actions".

Wait for the answer.

- [ ] **Step 2: Audit what would be published**

```bash
git ls-files | grep -E '^(solutions|\.superpowers|out|node_modules)/' || echo "CLEAN: no private or built files tracked"
git log --all --name-only --format= | grep -E '^(solutions|\.superpowers)/' | sort -u | grep . || echo "CLEAN: none in history"
git log --all -p | grep -nE 'BEGIN [A-Z ]*PRIVATE KEY|ghp_[A-Za-z0-9]{20,}|github_pat_|AKIA[0-9A-Z]{16}' || echo "CLEAN: no key-shaped strings"
```

Expected: the three CLEAN lines. Also read the public docs (README, spec, plans, `labs/*/tasks`) for exploit details that give away a task: offsets, keys, payloads. If anything is found, stop and tell the user.

- [ ] **Step 3: Replace `ORG`**

Replace `ORG` with the organisation's name in `README.md` and the spec, but only where it stands for the organisation (`ORG.github.io`, `ORG/webseed-solutions`). Commit:

```bash
git add README.md docs/superpowers/specs/2026-12-17-webseed-design.md
git commit -m "docs: name the GitHub organisation

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 4: Ask, then push**

Ask the user: "Push `main` to `https://github.com/ORG/ORG.github.io`? This publishes the repository and starts the first deployment, including a disk build of an hour or more." After a yes, run outside the sandbox, because git needs the user's credentials:

```bash
git remote add origin git@github.com:ORG/ORG.github.io.git
git push -u origin main
```

If the push fails for credentials, ask the user to run it themselves with `! git push -u origin main`.

- [ ] **Step 5: Watch the deployment**

The GitHub CLI is blocked locally. Poll the public API with WebFetch about every 10 minutes:

```
https://api.github.com/repos/ORG/ORG.github.io/actions/runs?branch=main&per_page=5
```

Follow the "Deploy" run's `status` and `conclusion`. If a job fails, fetch `https://api.github.com/repos/ORG/ORG.github.io/actions/runs/RUN_ID/jobs` for the failing step. Fix it locally, run the matching suite, commit, and ask before pushing again.

Expected: CI and Deploy succeed. The site is at `https://ORG.github.io/` and the release `disk-<id>` exists.

- [ ] **Step 6: Measure the deployed site (S1)**

Run outside the sandbox:

```bash
WEBSEED_URL=https://ORG.github.io node --test --test-concurrency=1 test/web/budgets.test.ts
node scripts/update-measured.ts
```

The page fetches only from `ORG.github.io`, which is the point of R5. Then, in spec section 14:
- Add an "S1 Disk (browser half, GitHub Pages)" bullet like Task 10's, from `out/measurements/browser-remote.json`, with the date, the Chrome version and the connection used.
- Mark S1 as passed or failed against its condition ("boots in Chrome from a test Pages deployment in worker mode … A crypto lab meets the fetch and prompt budgets").

Commit `site/measured.json` and the spec:

```bash
git add site/measured.json docs/superpowers/specs/2026-12-17-webseed-design.md
git commit -m "docs: spike S1 on GitHub Pages; measured download sizes for the home page

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Ask before pushing this commit.

---

### Task 13: Link from the personal site (the user approves the push)

The personal site is a separate repository: `/Users/lyk/Documents/projects/research/fundings/thepatrickstar.github.io`. Its rule is no third-party requests; a link is not a request. The controller runs this task and asks before pushing.

**Files (in the personal site):**
- Modify: `app/lib/types.ts`, `app/content/profile.ts`, `app/routes/teaching.tsx`

- [ ] **Step 1: Add the type and the list**

In `app/lib/types.ts`, after `interface LinkItem`, add:

```ts
export interface TeachingTool {
  name: string;
  href: string;
  description: string;
}
```

In `app/content/profile.ts`:
- add `TeachingTool` to the type import from `../lib/types.ts`;
- add this after `educationOutputs`:

```ts
/** Teaching tools I built. Each is its own site; this site only links to them. */
export const teachingTools: TeachingTool[] = [
  {
    name: "WebSeed",
    href: "https://ORG.github.io/",
    description:
      "SEED Security Labs in the web browser. Each lab runs a small Linux machine in the page, so students practise without installing anything.",
  },
];
```

Use the real organisation name from Task 12.

- [ ] **Step 2: Add the section**

In `app/routes/teaching.tsx`:
- change the import to `import { courses, educationOutputs, supervision, teachingTools } from "../content/profile.ts";`;
- add this section between the Courses `</section>` and `<section className="section" aria-labelledby="education-research">`:

```tsx
      <section className="section" aria-labelledby="teaching-tools">
        <h2 id="teaching-tools">Teaching tools</h2>
        <div className="prose">
          <ul className="plain-list">
            {teachingTools.map((tool) => (
              <li key={tool.href}>
                <a href={tool.href}>{tool.name}</a>: {tool.description}
              </li>
            ))}
          </ul>
        </div>
      </section>
```

- [ ] **Step 3: Check the personal site**

In the personal site's directory, run outside the sandbox if a step needs it:

```bash
./node_modules/.bin/react-router typegen && ./node_modules/.bin/tsc --noEmit
node --test "test/**/*.test.ts"
./node_modules/.bin/react-router build && node scripts/postbuild.ts
node scripts/check-build.ts
```

Expected: all pass. Read the built Teaching page's HTML for the new section, check that it is the only change, and check that the page makes no new requests.

- [ ] **Step 4: Commit, then ask before pushing**

```bash
git -C /Users/lyk/Documents/projects/research/fundings/thepatrickstar.github.io add app/lib/types.ts app/content/profile.ts app/routes/teaching.tsx
git -C /Users/lyk/Documents/projects/research/fundings/thepatrickstar.github.io commit -m "Link WebSeed from the Teaching page

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Ask the user before pushing the personal site.
