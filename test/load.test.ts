import { after, test } from "node:test";
import assert from "node:assert/strict";
import { cp, mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "../src/paths.ts";
import { isGuided, loadLab, loadLabs } from "../src/lab/load.ts";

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

const temps: string[] = [];
after(() => Promise.all(temps.map((dir) => rm(dir, { recursive: true, force: true }))));

/** An empty directory, deleted after the tests. */
async function temp(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "webseed-load-"));
  temps.push(dir);
  return dir;
}

/** A copy of the fixture, changed, in a directory named `name`. */
async function variant(change: (dir: string) => Promise<void>, name = "hello"): Promise<string> {
  const dir = join(await temp(), name);
  await cp(FIXTURE, dir, { recursive: true });
  await change(dir);
  return dir;
}

const HELP = "### Hint 1\nA\n\n### Answer\nB\n";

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
  ["a figure that is not <name>.svg", async (d) => { await mkdir(join(d, "figures")); await writeFile(join(d, "figures", "Big Picture.png"), "x"); }, /figures\/Big Picture.png: figures\/ holds only <name>.svg files/],
  ["a guided lab with a task without a goal", (d) => writeFile(join(d, "learn.md"), "Concepts.\n"), /task 01 needs a goal: a guided lab \(one with learn.md\) has one for every task/],
  ["help for some tasks only", async (d) => { await mkdir(join(d, "help")); await writeFile(join(d, "help", "01.md"), HELP); }, /task 02 needs help\/02\.md: a lab has help for every task or for none/],
  ["help for no task", async (d) => { await mkdir(join(d, "help")); for (const id of ["01", "02", "09"]) await writeFile(join(d, "help", `${id}.md`), HELP); }, /help\/09\.md: help\/ holds NN\.md for the lab's tasks only/],
  ["a help file not named NN.md", async (d) => { await mkdir(join(d, "help")); for (const id of ["01", "02"]) await writeFile(join(d, "help", `${id}.md`), HELP); await writeFile(join(d, "help", "notes.txt"), "x"); }, /help\/notes\.txt: help\/ holds NN\.md for the lab's tasks only/],
  ["an invalid lab.json", (d) => writeFile(join(d, "lab.json"), "{}"), /lab.json:/],
  ["an id that differs from the directory", async () => {}, /id "hello" differs from the directory name/, "other"],
];

for (const [name, change, message, dirName] of broken) {
  test(`rejects ${name}`, async () => {
    const dir = await variant(change, dirName);
    await assert.rejects(loadLab(dir), message);
  });
}

test("a lab may have help for every task", async () => {
  const lab = await loadLab(join(ROOT, "test", "fixtures", "labs", "guided"));
  assert.deepEqual(lab.files.filter((f) => f.path.startsWith("help/")).map((f) => f.path), ["help/01.md", "help/02.md"]);
});

test("loadLabs loads each lab directory, sorted, and ignores files", async () => {
  const root = await temp();
  await cp(FIXTURE, join(root, "hello"), { recursive: true });
  await writeFile(join(root, "README.md"), "Labs.\n");
  const labs = await loadLabs(root);
  assert.deepEqual(labs.map((l) => l.manifest.id), ["hello"]);
  assert.deepEqual(await loadLabs(join(root, "missing")), []);
});
