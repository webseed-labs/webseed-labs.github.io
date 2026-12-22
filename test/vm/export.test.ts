import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadLab } from "../../src/lab/load.ts";
import { ROOT } from "../../src/paths.ts";
import { sh } from "../../src/vm/boot.ts";
import { buildPrebuilt, startLab, type LabVm } from "../../src/vm/lab.ts";
import { ExportTooLarge, buildArchive, type GuestExec, type PageFile } from "../../site/client/archive.ts";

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
    assert.ok(!existsSync(join(out, "skipped.txt")), "nothing was left out");
    assert.equal(await sh(m.vm, "ls -d /tmp/webseed-export* 2>/dev/null | wc -l"), "0\n", "nothing is left in /tmp");
  });

  test("names in skipped.txt what it leaves out of ~/lab because seed may not read it", async () => {
    // As root: a file, a folder and an oddly named file that only root may read; and, as seed, a link to one.
    await sh(m.vm, String.raw`cd /home/seed/lab && install -m 600 /dev/null root-only.txt && install -d -m 700 root-dir && touch root-dir/inside && install -m 600 /dev/null $'odd\nname.txt'`);
    await sh(m.vm, "ln -s root-only.txt ~/lab/link.txt", { user: "seed" });
    try {
      const tgz = join(dir, "skipped.tar.gz");
      writeFileSync(tgz, await buildArchive(m.vm, FILES, SCRIPT));
      const out = join(dir, "skipped");
      mkdirSync(out);
      execFileSync("tar", ["-xzf", tgz, "-C", out]);
      assert.equal(readFileSync(join(out, "lab", "hello.txt"), "utf8"), "Hello from the fixture lab.\n");
      for (const f of ["root-only.txt", "root-dir", "odd\nname.txt"]) assert.ok(!existsSync(join(out, "lab", f)), f);
      assert.ok(lstatSync(join(out, "lab", "link.txt")).isSymbolicLink(), "seed's link is kept, as a link");
      const lines = readFileSync(join(out, "skipped.txt"), "utf8").split("\n");
      assert.equal(lines[0], "Left out of this archive: files in ~/lab that seed may not read.");
      assert.deepEqual(lines.slice(1).filter(Boolean).sort(), ["~/lab/odd?name.txt", "~/lab/root-dir", "~/lab/root-only.txt"]);
    } finally {
      await sh(m.vm, String.raw`cd /home/seed/lab && rm -rf root-only.txt root-dir $'odd\nname.txt' link.txt`);
    }
  });

  test("a link or a hard link in seed's home to a file only root may read adds nothing to the archive", async () => {
    const secret = randomBytes(16).toString("hex");
    const SECRET = "/var/tmp/webseed-secret";
    await sh(m.vm, `install -m 600 /dev/null ${SECRET} && echo ${secret} > ${SECRET}`);
    console.log(`guest: ${(await sh(m.vm, "sysctl fs.protected_hardlinks fs.protected_symlinks")).trim().replace(/\n/g, ", ")}`);
    // seed's history a link to the file; in ~/lab, a hard link to it, if Linux lets seed make one.
    await sh(m.vm, `mv ~/.bash_history ~/.bash_history.away 2>/dev/null; ln -s ${SECRET} ~/.bash_history`, { user: "seed" });
    const hard = (await sh(m.vm, `ln ${SECRET} ~/lab/secret.txt 2>/dev/null && echo made || echo refused`, { user: "seed" })).trim();
    console.log(`a hard link in ~/lab to root's file: ${hard}`);
    try {
      const tgz = join(dir, "links.tar.gz");
      writeFileSync(tgz, await buildArchive(m.vm, FILES, SCRIPT));
      const out = join(dir, "links");
      mkdirSync(out);
      execFileSync("tar", ["-xzf", tgz, "-C", out]);
      assert.equal(readFileSync(join(out, "lab", "hello.txt"), "utf8"), "Hello from the fixture lab.\n");
      for (const f of FILES) assert.equal(readFileSync(join(out, f.path), "utf8"), f.data);
      assert.ok(!existsSync(join(out, "history", "seed.bash_history")), "seed's history, a link to root's file, is left out");
      assert.ok(!existsSync(join(out, "lab", "secret.txt")), "the hard link to root's file is left out");
      const holding = readdirSync(out, { recursive: true, encoding: "utf8" }).filter(
        (f) => lstatSync(join(out, f)).isFile() && readFileSync(join(out, f), "utf8").includes(secret),
      );
      assert.deepEqual(holding, [], "no file in the archive holds the secret");
    } finally {
      await sh(m.vm, "rm -f ~/.bash_history ~/lab/secret.txt; mv ~/.bash_history.away ~/.bash_history 2>/dev/null; true", { user: "seed" });
      await sh(m.vm, `rm -f ${SECRET}`);
    }
  });

  test("seed cannot make root stage the page's files elsewhere: a link planted before each of Export's commands is never followed", async () => {
    // A directory only root may write, where seed would like root to write the page's files.
    await sh(m.vm, "rm -rf /root/webseed-race && install -d -m 700 /root/webseed-race");
    // Before each command Export runs, seed puts a link to it at the fixed staging path Export used to
    // remove and make again (it wins the race every time), and at the start of mktemp's names.
    const plant = () => sh(m.vm, "for p in /tmp/webseed-export /tmp/webseed-export.; do ln -sT /root/webseed-race $p 2>/dev/null; done; true", { user: "seed" });
    const racing: GuestExec = {
      exec: async (file, args, opts) => {
        await plant();
        return m.vm.exec(file, args, opts);
      },
    };
    try {
      const archive = await buildArchive(racing, FILES, SCRIPT).catch((e: Error) => e);
      assert.equal(await sh(m.vm, "find /root/webseed-race -mindepth 1 | wc -l"), "0\n", "root wrote through seed's link");
      assert.ok(archive instanceof Uint8Array, String(archive));
      const tgz = join(dir, "race.tar.gz");
      writeFileSync(tgz, archive);
      const out = join(dir, "race");
      mkdirSync(out);
      execFileSync("tar", ["-xzf", tgz, "-C", out]);
      for (const f of FILES) assert.equal(readFileSync(join(out, f.path), "utf8"), f.data);
    } finally {
      await sh(m.vm, "rm -rf /root/webseed-race /tmp/webseed-export /tmp/webseed-export.");
    }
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

  test("refuses an archive over 50 MB and names the largest files, of those seed may read", async () => {
    await sh(m.vm, "head -c 60M /dev/urandom > ~/lab/big.bin", { user: "seed", timeoutMs: 180_000 });
    // A larger file in a folder that only root may read: tar (as seed) leaves it out, and so does the list.
    await sh(m.vm, "install -d -m 700 /home/seed/lab/root-folder && truncate -s 70M /home/seed/lab/root-folder/hidden.bin");
    try {
      await assert.rejects(buildArchive(m.vm, FILES, SCRIPT), (e: unknown) => {
        assert.ok(e instanceof ExportTooLarge);
        assert.match(e.detail, /over the 50 MB limit/);
        assert.match(e.detail, /uncompressed/);
        assert.match(e.detail, /~\/lab\/big\.bin \(60\.0 MB\)/);
        assert.doesNotMatch(e.detail, /hidden/);
        return true;
      });
      assert.equal(await sh(m.vm, "ls -d /tmp/webseed-export* 2>/dev/null | wc -l"), "0\n", "no stage or archive is left in /tmp");
    } finally {
      await sh(m.vm, "rm -rf /home/seed/lab/big.bin /home/seed/lab/root-folder");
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
