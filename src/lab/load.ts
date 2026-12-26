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

const TOP_FILES = new Set(["lab.json", "intro.md", "learn.md", "setup.sh", "build.sh"]);
// zh/ is the lab's Chinese text (src/lab/locale.ts): the build holds it to the English files.
const TOP_DIRS = new Set(["checks", "lib", "files", "service", "tasks", "figures", "help", "zh"]);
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
  for (const f of files.filter((f) => f.path.startsWith("figures/"))) {
    if (!/^figures\/[a-z0-9-]+\.svg$/.test(f.path)) problems.push(`${f.path}: figures/ holds only <name>.svg files, <name> in lowercase letters, digits and hyphens`);
  }
  // Hints and answers (hints and answers spec 3.1): help/NN.md, for every task or for none.
  const help = files.filter((f) => f.path.startsWith("help/"));
  for (const f of help) {
    const m = /^help\/([0-9]{2})\.md$/.exec(f.path);
    if (!m || !manifest.tasks.some((t) => t.id === m[1])) problems.push(`${f.path}: help/ holds NN.md for the lab's tasks only`);
  }
  if (help.length > 0) {
    for (const t of manifest.tasks) if (!find(`help/${t.id}.md`)) problems.push(`task ${t.id} needs help/${t.id}.md: a lab has help for every task or for none`);
  }
  // A guided lab (guided instructions spec 3): learn.md is its Concepts step, and every task has a goal.
  if (find("learn.md")) {
    for (const t of manifest.tasks) if (t.goal === undefined) problems.push(`task ${t.id} needs a goal: a guided lab (one with learn.md) has one for every task`);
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

/** A guided lab has a Concepts step, learn.md (guided instructions spec 3). */
export function isGuided(lab: Lab): boolean {
  return lab.files.some((f) => f.path === "learn.md");
}
