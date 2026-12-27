import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { SnapshotCommitError, decodeSnapshot, encodeSnapshot, type KernelSnapshot, type Pty } from "unkernel/node";
import { bundleToTree, makeBundle } from "../../src/lab/bundle.ts";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { saveAndStop } from "../../src/lab/pause.ts";
import { bootVm, sh } from "../../src/vm/boot.ts";
import { prebuiltFiles, startFirefox, startLab } from "../../src/vm/lab.ts";

// Spec 8.7's Pause, as the page does it (site/client/pause.ts, site/client/terminals.ts): the
// terminal is a detachable session; a web lab's Firefox is stopped; the machine is saved with
// snapshot({ commit }) (gzipped, as the page stores it) and resumed on the same data disk, where
// the terminal is attached again. Its shell must be the same one: same directory, variables and
// job, its recent output replayed; a web lab's site must still answer, and Firefox start again.
describe("a paused lab goes on where it was", { timeout: 900_000 }, () => {
  let dir: string;
  before(async () => {
    dir = await mkdtemp(join(tmpdir(), "webseed-pause-"));
  });
  after(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  const reader = (pty: Pty) => {
    let seen = "";
    const dec = new TextDecoder();
    void pty.output.pipeTo(new WritableStream({ write: (b) => void (seen += dec.decode(b, { stream: true })) })).catch(() => {});
    return {
      seen: () => seen,
      until: async (s: string, ms = 20_000) => {
        for (const t = Date.now(); !seen.includes(s) && Date.now() - t < ms; ) await new Promise((r) => setTimeout(r, 100));
        return seen.includes(s);
      },
    };
  };

  for (const id of ["secret-key-encryption", "xss"]) {
    test(`${id}: the terminal's shell, its job and the lab's services survive a Pause`, async () => {
      const lab = await loadLab(join(LABS_DIR, id));
      const { cpus, memoryMiB, browser } = lab.manifest.vm;
      const data = join(dir, `${id}.img`);
      const m = await startLab(lab, { dataDisk: data });
      let stored: Buffer | null = null;
      let snap: KernelSnapshot;
      let sessionId: string | undefined;
      try {
        assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
        const pty = await m.vm.spawn(undefined, [], { user: "seed", cwd: "/home/seed", cols: 100, rows: 30, term: "xterm-256color", detachable: true });
        sessionId = pty.sessionId;
        assert.ok(sessionId, "the guest gave no session id: it cannot detach sessions");
        const out = reader(pty);
        await pty.write("cd /tmp; export PAUSED=42; sleep 900 & echo ready-$PAUSED\n");
        assert.ok(await out.until("ready-42"), out.seen());
        if (browser) await sh(m.vm, "seed-browser stop");
        snap = await saveAndStop(
          m.vm,
          (s: KernelSnapshot) => {
            stored = gzipSync(encodeSnapshot(s), { level: 6 });
          },
          { isCommitError: (e) => e instanceof SnapshotCommitError, onRetry: (e) => console.log(`${id}: snapshot tried again after: ${(e as Error).message}`) },
        );
      } catch (e) {
        await m.close().catch(() => {});
        throw e;
      }
      assert.ok(stored, "the commit stored nothing");
      assert.deepEqual(snap.ttys?.map((s) => s.id), [sessionId]);

      const again = await bootVm({
        cpus,
        memoryMiB,
        dataDisk: data,
        mounts: { "/opt/seed/lab": { fs: bundleToTree(makeBundle(lab, prebuiltFiles(lab))), readOnly: true } },
        restore: decodeSnapshot(new Uint8Array(gunzipSync(stored!))),
      });
      try {
        const pty = await again.vm.attach(sessionId!, { cols: 120, rows: 30 });
        const out = reader(pty);
        assert.ok(await out.until("ready-42"), `the attach replayed no recent output: ${JSON.stringify(out.seen())}`);
        await pty.write("echo after-$PAUSED-$(pwd)-$(jobs | grep -c sleep)-$(tput cols)\n");
        assert.ok(await out.until("after-42-/tmp-1-120"), JSON.stringify(out.seen().slice(-300)));
        if (browser) {
          const code = await sh(again.vm, "curl -s -o /dev/null -w '%{http_code}' http://www.seed-server.com/");
          assert.equal(code.trim(), "200", "the lab's site does not answer after the resume");
          await startFirefox(again);
        }
      } finally {
        await again.stop();
        await m.stop().catch(() => {});
      }
    });
  }
});
