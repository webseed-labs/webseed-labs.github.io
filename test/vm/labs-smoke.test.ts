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
