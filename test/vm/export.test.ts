import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

  test("a file that keeps growing while it is read does not fail the export", async () => {
    // A background writer appends to a big file for the whole of tar's read.
    await sh(m.vm, "head -c 20M /dev/zero > ~/lab/grow.log", { user: "seed", timeoutMs: 120_000 });
    await sh(m.vm, "( while :; do echo line >> ~/lab/grow.log; done ) >/dev/null 2>&1 & echo $! > /tmp/grow.pid", { user: "seed" });
    try {
      const tgz = join(dir, "grow.tar.gz");
      writeFileSync(tgz, await buildArchive(m.vm, FILES, SCRIPT));
      const out = join(dir, "grow");
      mkdirSync(out);
      execFileSync("tar", ["-xzf", tgz, "-C", out]);
      assert.ok(existsSync(join(out, "lab", "grow.log")), "the growing file is in the archive");
      for (const f of FILES) assert.equal(readFileSync(join(out, f.path), "utf8"), f.data);
    } finally {
      await sh(m.vm, "kill $(cat /tmp/grow.pid) 2>/dev/null; rm -f /tmp/grow.pid ~/lab/grow.log", { user: "seed" });
    }
  });

  test("refuses an archive over 50 MB and names the largest files", async () => {
    await sh(m.vm, "head -c 60M /dev/urandom > ~/lab/big.bin", { user: "seed", timeoutMs: 180_000 });
    try {
      await assert.rejects(buildArchive(m.vm, FILES, SCRIPT), (e: unknown) => {
        assert.ok(e instanceof ExportTooLarge);
        assert.match(e.detail, /over the 50 MB limit/);
        assert.match(e.detail, /uncompressed/);
        assert.match(e.detail, /~\/lab\/big\.bin \(60\.0 MB\)/);
        return true;
      });
      assert.equal(await sh(m.vm, "ls -d /tmp/webseed-export* 2>/dev/null | wc -l"), "0\n", "no stage or archive is left in /tmp");
    } finally {
      await sh(m.vm, "rm -f ~/lab/big.bin", { user: "seed" });
    }
  });

  test("lists small files in KB and prints odd names safely", async () => {
    await sh(m.vm, String.raw`head -c 60M /dev/urandom > big.bin; head -c 5000 /dev/zero > ' pad .txt'; head -c 5000 /dev/zero > $'a\nb.txt'`, { user: "seed", cwd: "/home/seed/lab", timeoutMs: 180_000 });
    try {
      await assert.rejects(buildArchive(m.vm, FILES, SCRIPT), (e: unknown) => {
        assert.ok(e instanceof ExportTooLarge);
        assert.match(e.detail, /^ {2}~\/lab\/ pad \.txt \(5 KB\)$/m);
        assert.match(e.detail, /^ {2}~\/lab\/a\?b\.txt \(5 KB\)$/m);
        return true;
      });
    } finally {
      await sh(m.vm, String.raw`rm -f big.bin ' pad .txt' $'a\nb.txt'`, { user: "seed", cwd: "/home/seed/lab" });
    }
  });

  test("keeps files named with a space, a leading dash or a newline", async () => {
    await sh(m.vm, String.raw`echo one > 'with space.txt'; echo two > ./-dash.txt; echo three > $'new\nline.txt'`, { user: "seed", cwd: "/home/seed/lab" });
    try {
      const tgz = join(dir, "odd.tar.gz");
      writeFileSync(tgz, await buildArchive(m.vm, FILES, SCRIPT));
      const out = join(dir, "odd");
      mkdirSync(out);
      execFileSync("tar", ["-xzf", tgz, "-C", out]);
      assert.equal(readFileSync(join(out, "lab", "with space.txt"), "utf8"), "one\n");
      assert.equal(readFileSync(join(out, "lab", "-dash.txt"), "utf8"), "two\n");
      assert.equal(readFileSync(join(out, "lab", "new\nline.txt"), "utf8"), "three\n");
    } finally {
      await sh(m.vm, String.raw`rm -f 'with space.txt' ./-dash.txt $'new\nline.txt'`, { user: "seed", cwd: "/home/seed/lab" });
    }
  });

  test("works without ~/lab, and an empty stage argument is refused", async () => {
    await sh(m.vm, "mv ~/lab ~/lab.away", { user: "seed" });
    try {
      const tgz = join(dir, "nolab.tar.gz");
      writeFileSync(tgz, await buildArchive(m.vm, FILES, SCRIPT));
      const out = join(dir, "nolab");
      mkdirSync(out);
      execFileSync("tar", ["-xzf", tgz, "-C", out]);
      for (const f of FILES) assert.equal(readFileSync(join(out, f.path), "utf8"), f.data);
      assert.ok(existsSync(join(out, "history")));
      assert.ok(!existsSync(join(out, "lab")));
    } finally {
      await sh(m.vm, "mv ~/lab.away ~/lab", { user: "seed" });
    }
    const r = await m.vm.exec("bash", ["-c", SCRIPT, "export.sh", ""], { user: "root" });
    assert.equal(r.exitCode, 2);
    assert.match(r.stderr, /usage/);
  });

  test("refuses a path that could leave the staging directory", async () => {
    for (const path of ["../etc/passwd", "a/../../x", "/etc/x", ".hidden"]) {
      await assert.rejects(buildArchive(m.vm, [{ path, data: "x" }], SCRIPT), /bad export path/, path);
    }
  });
});
