import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LABS_DIR, loadLab, type Lab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { runCheck, startLab } from "../../src/vm/lab.ts";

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
      assert.equal((await sh(m.vm, "sysctl -n kernel.randomize_va_space")).trim(), "0");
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
      assert.equal((await sh(m.vm, "sysctl -n kernel.randomize_va_space")).trim(), "0");
      assert.equal(lastBuffer(await sh(m.vm, hello(1), { timeoutMs: 60_000 })), first);
    } finally {
      await m.close();
    }
  });

  test("check-server.sh fails on a fresh server and passes by log line or by a child process", async () => {
    const m = await startLab(lab, { dataDisk: join(dir, "data.img") });
    const log = "/var/log/seed/bof-server-1.log";
    const pidFile = "/run/seed/bof-server-1.pid";
    try {
      assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
      const fresh = await runCheck(m, "02");
      assert.equal(fresh.passed, false, fresh.hint);
      assert.match(fresh.hint, /If you used a reverse shell, keep it open while you press Check\./);

      // Log path: a line of the kind the shellcode's "id" would leave.
      const size = Number((await sh(m.vm, `stat -c %s ${log}`)).trim());
      try {
        await sh(m.vm, `echo 'uid=0(root) gid=0(root) groups=0(root)' >> ${log}`);
        const viaLog = await runCheck(m, "02");
        assert.equal(viaLog.passed, true, viaLog.hint);
      } finally {
        await sh(m.vm, `truncate -s ${size} ${log}`);
      }
      assert.equal((await runCheck(m, "02")).passed, false);

      // Child-process path: point the pid file at a bash that has a "sleep" child.
      await sh(m.vm, `cp ${pidFile} /tmp/pid.saved`);
      try {
        await sh(m.vm, `bash -c 'sleep 60 & wait' >/dev/null 2>&1 & echo $! > ${pidFile}; sleep 1`);
        const viaChild = await runCheck(m, "02");
        assert.equal(viaChild.passed, true, viaChild.hint);
      } finally {
        await sh(m.vm, `pkill -P $(cat ${pidFile}); kill $(cat ${pidFile}); cp /tmp/pid.saved ${pidFile}; true`);
      }
      assert.equal((await runCheck(m, "02")).passed, false);
    } finally {
      await m.close();
    }
  });

  test("Task 7.a: with -fstack-protector-strong, an over-long input aborts with stack smashing detected", async () => {
    const m = await startLab(lab, { dataDisk: join(dir, "data.img") });
    try {
      assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
      // Level 1's flags (see the lab's Makefile), once with the page's -fstack-protector-strong and once with the servers' -fno-stack-protector.
      const build = (flag: string, out: string) =>
        `gcc -DBUF_SIZE=100 -DSHOW_FP -z execstack ${flag} -static -o ${out} /opt/seed/lab/files/server-code/stack.c`;
      const setup = `cd $(mktemp -d) && head -c 517 /dev/zero | tr '\\0' A > in && ${build("-fstack-protector-strong", "guarded")} && ${build("-fno-stack-protector", "plain")}`;
      const guarded = await run(m.vm, `${setup} && ./guarded < in`, { user: "seed", timeoutMs: 300_000 });
      assert.match(guarded.stderr, /stack smashing detected/, guarded.stdout + guarded.stderr);
      // bash may exec its last command, so the abort shows as signal 6 or as exit status 134.
      assert.ok(guarded.signal === 6 || guarded.exitCode === 134, `expected SIGABRT, got exit ${guarded.exitCode}, signal ${guarded.signal}`);
      const plain = await run(m.vm, `${setup} && ./plain < in`, { user: "seed", timeoutMs: 300_000 });
      assert.doesNotMatch(plain.stdout + plain.stderr, /stack smashing detected/);
    } finally {
      await m.close();
    }
  });
});
