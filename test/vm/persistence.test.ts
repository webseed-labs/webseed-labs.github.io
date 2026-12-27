import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { cpSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bundleToTree, makeBundle } from "../../src/lab/bundle.ts";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { saveDataDisk } from "../../src/lab/persist.ts";
import { bootVm, newDataDisk, sh } from "../../src/vm/boot.ts";
import { PREBUILT_DIR, runCheck, runSetup, startLab } from "../../src/vm/lab.ts";

// Spec 8.7: the student's latest work survives a hidden or closed tab. The page saves
// (site/client/boot.ts) and the harness closes a lab (src/vm/lab.ts) with a sync and then
// stops the machine; the next boot must find every file whole.
//
// vm.sync() alone did not do it: after a lab had run for a while, a stop right after it left
// the files the guest had written (ext4 delays allocation) at zero length. The case that shows
// it is the DNS in a Box lab with the guest syncs removed from its setup.sh (a copy of the lab in
// a temporary directory, so the lab itself is untouched): its setup copies config files, the
// Checks 04 to 06 run (named, rndc), then the machine is saved and stopped.
describe("the data disk keeps what the guest wrote before the save", { timeout: 900_000 }, () => {
  let dir: string;
  before(async () => {
    dir = await mkdtemp(join(tmpdir(), "webseed-persist-"));
  });
  after(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  const LIST = "find /etc/netns /home/seed -type f -printf '%s %p\\n' | sort -k2";
  const sizes = (out: string) => new Map(out.trim().split("\n").map((l) => [l.slice(l.indexOf(" ") + 1), Number(l.slice(0, l.indexOf(" ")))]));

  test("a stop right after the save loses nothing the guest had written", async () => {
    // The lab, without the syncs its setup.sh now runs itself (lines that are just "sync").
    const labDir = join(dir, "labs", "dns-in-a-box");
    cpSync(join(LABS_DIR, "dns-in-a-box"), labDir, { recursive: true });
    const setup = readFileSync(join(labDir, "setup.sh"), "utf8");
    const bare = setup.replace(/^\s*sync\s*$/gm, "");
    assert.notEqual(bare, setup, "setup.sh no longer has a bare sync line: update this test");
    writeFileSync(join(labDir, "setup.sh"), bare);
    const lab = await loadLab(labDir);

    const data = join(dir, "data.img");
    await newDataDisk(data);
    const m = await startLab(lab, { dataDisk: data });
    try {
      assert.equal(m.setup.exitCode, 0);
      for (const id of ["01", "02", "04", "05", "06"]) await runCheck(m, id);
      assert.equal(await saveDataDisk(m.vm), true);
    } finally {
      await m.stop();
    }

    // Without the lab's mount or setup: just the disk as the stop left it. What setup copied is the bundle's files.
    const want = new Map<string, number>();
    const built = join(PREBUILT_DIR, "dns-in-a-box");
    for (const h of readdirSync(built).filter((n) => !n.startsWith("."))) {
      for (const f of readdirSync(join(built, h))) want.set(`/etc/netns/${h}/bind/${f}`, statSync(join(built, h, f)).size);
    }
    assert.ok(want.size > 20);
    const again = await bootVm({ dataDisk: data });
    try {
      const after = sizes(await sh(again.vm, LIST));
      const lost = [...want].filter(([p, n]) => after.get(p) !== n).map(([p, n]) => `${p}: ${n} -> ${after.get(p) ?? "missing"}`);
      assert.deepEqual(lost, []);
    } finally {
      await again.stop();
    }
  });

  // A tab closed (or killed) right after setup gets no save in time. What setup wrote must already
  // be on the disk: seed_lab_files copies the lab's files into ~/lab once, so files lost there stay
  // lost (Hash Length Extension's server then had no app on the next visit).
  test("a stop right after startLab, with no save, loses nothing setup wrote", async () => {
    const lab = await loadLab(join(LABS_DIR, "hash-length-extension"));
    const data = join(dir, "setup.img");
    await newDataDisk(data);
    const m = await startLab(lab, { dataDisk: data });
    try {
      assert.equal(m.setup.exitCode, 0);
    } finally {
      await m.stop();
    }
    const want = new Map<string, number>();
    const walk = (d: string, rel: string) => {
      for (const n of readdirSync(d)) {
        const p = join(d, n);
        if (statSync(p).isDirectory()) walk(p, `${rel}/${n}`);
        else want.set(`/home/seed/lab${rel}/${n}`, statSync(p).size);
      }
    };
    walk(join(LABS_DIR, "hash-length-extension", "files"), "");
    assert.ok(want.size > 3);
    const again = await bootVm({ dataDisk: data });
    try {
      const after = sizes(await sh(again.vm, LIST));
      const lost = [...want].filter(([p, n]) => after.get(p) !== n).map(([p, n]) => `${p}: ${n} -> ${after.get(p) ?? "missing"}`);
      assert.deepEqual(lost, []);
    } finally {
      await again.stop();
    }
  });

  // A tab that dies while setup still runs (a crash, a killed browser) gets no save at all. What setup
  // makes only once must be whole on the disk before its name, or its marker, says that it is there.
  const once: { lab: string; from: string; to: string }[] = [
    { lab: "hash-length-extension", from: "files", to: "/home/seed/lab" },
    { lab: "sql-injection", from: "lib/Code", to: "/var/www/SQL_Injection" },
    { lab: "xss", from: "lib/csp", to: "/var/www/csp" },
    { lab: "csrf", from: "lib/defense", to: "/var/www/defense" },
  ];
  for (const { lab: id, from, to } of once) {
    test(`a stop as soon as ${id}'s ${to} is there, with setup still running, loses none of it`, async () => {
      const lab = await loadLab(join(LABS_DIR, id));
      const data = join(dir, `${id}-mid.img`);
      await newDataDisk(data);
      const boot = () => bootVm({ memoryMiB: lab.manifest.vm.memoryMiB, cpus: lab.manifest.vm.cpus, dataDisk: data, mounts: { "/opt/seed/lab": { fs: bundleToTree(makeBundle(lab)), readOnly: true } } });
      const m = await boot();
      try {
        runSetup(m).catch(() => {}); // the stop cuts it short
        // Another program's fsync (MariaDB's, in a web lab) commits the file system's journal, and with it the
        // new names, but not the contents still waiting to be written.
        await sh(m.vm, `until [ -e ${to} ]; do sleep 0.02; done; dd if=/dev/zero of=/var/tmp/other bs=1 count=1 conv=fsync status=none`, { timeoutMs: 120_000 });
      } finally {
        await m.stop();
      }
      const again = await boot();
      try {
        // Every file of the bundle's folder is there with its bytes (nobody has edited one).
        const compare = `diff -rq /opt/seed/lab/${from} ${to} && echo same || true`;
        assert.equal(await sh(again.vm, compare), "same\n");
        const setup = await runSetup(again);
        assert.equal(setup.exitCode, 0, `the next visit's setup: ${setup.stdout}${setup.stderr}`);
        assert.equal(await sh(again.vm, compare), "same\n");
      } finally {
        await again.stop();
      }
      await rm(data, { force: true });
    });
  }
});
