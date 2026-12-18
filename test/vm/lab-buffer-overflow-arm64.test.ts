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
