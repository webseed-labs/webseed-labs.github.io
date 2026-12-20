import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LABS_DIR, loadLab, type Lab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { runCheck, startLab } from "../../src/vm/lab.ts";

const LOG = (n: number) => `/var/log/seed/fmt-server-${n}.log`;
/** Sends hello to server n, waits for its child to end, and prints the new part of its log. */
const hello = (n: number) =>
  `size=$(stat -c %s ${LOG(n)}); echo hello | nc -N -w 10 10.9.0.${n + 4} 9090 > /dev/null; ` +
  `for i in $(seq 100); do tail -c +$((size + 1)) ${LOG(n)} | grep -a 'ended:' >/dev/null && break; sleep 0.1; done; ` +
  `tail -c +$((size + 1)) ${LOG(n)}`;
const lastBuffer = (log: string) => [...log.matchAll(/input buffer's address: +(0x[0-9a-f]{16})/g)].at(-1)?.[1];

describe("Format String lab", { timeout: 1_200_000 }, () => {
  let lab: Lab;
  let dir: string;
  let first: string | undefined;
  before(async () => {
    lab = await loadLab(join(LABS_DIR, "format-string"));
    dir = await mkdtemp(join(tmpdir(), "webseed-fmt-"));
  });
  after(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  test("both servers answer on their hosts, log what the handout shows, and the student's files are present", async () => {
    const m = await startLab(lab, { dataDisk: join(dir, "data.img") });
    try {
      assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
      assert.equal((await sh(m.vm, "sysctl -n kernel.randomize_va_space")).trim(), "0");
      assert.equal(await sh(m.vm, "cd ~/lab && ls *", { user: "seed" }), "attack-code:\nbuild_string.py\nexploit.py\n\nserver-code:\nMakefile\nformat.c\nserver.c\n");
      for (const n of [1, 2]) {
        const log = await sh(m.vm, hello(n), { timeoutMs: 60_000 });
        assert.match(log, /Got a connection from 10\.9\.0\.1/);
        assert.match(log, /Starting format/);
        assert.match(log, /input buffer's address: +0x[0-9a-f]{16}/);
        assert.match(log, /secret message's address: +0x[0-9a-f]{16}/);
        assert.match(log, /target variable's address: +0x[0-9a-f]{16}/);
        assert.match(log, /Received 6 bytes\./);
        assert.match(log, /Frame Pointer \(inside myprintf\): +0x[0-9a-f]{16}/);
        assert.match(log, /target variable's value \(before\): 0x1122334455667788/);
        assert.match(log, /^hello$/m);
        assert.match(log, /Returned properly/);
        assert.match(log, /Child \d+ ended: exited with status 1 \[format\]/);
        if (n === 1) first = lastBuffer(log);
      }
      // The events file and the secret word are root-only, and the lab's own sources are where Task 6 says.
      assert.equal((await sh(m.vm, "stat -c '%a %U' /var/log/seed/fmt-events-1.log /var/log/seed/fmt-events-2.log /var/lib/seed/fmt-secret")).trim(), "600 root\n600 root\n600 root");
      assert.match(await sh(m.vm, "cat /var/log/seed/fmt-events-1.log"), /^\d+ exit 1 format$/m);
      assert.equal((await sh(m.vm, "cd /opt/seed/lab/files/server-code && ls")).trim().split("\n").join(" "), "Makefile format.c server.c");
      // The servers are separate hosts: a listener on 9090 in the main namespace does not clash.
      const nc = await sh(m.vm, "(timeout 5 nc -l 9090 > /tmp/nc.out &) ; sleep 1; echo hi | nc -N -w 3 127.0.0.1 9090; sleep 1; cat /tmp/nc.out");
      assert.equal(nc, "hi\n");
      // Memory with both servers up (the budget is 512 MiB).
      const mem = (await sh(m.vm, "awk '/MemTotal|MemAvailable/ {print $2}' /proc/meminfo")).trim().split("\n").map(Number);
      console.log(`memory: total ${(mem[0] / 1024).toFixed(0)} MiB, available ${(mem[1] / 1024).toFixed(0)} MiB`);
      assert.ok(mem[1] > 300 * 1024);
    } finally {
      await m.close();
    }
  });

  test("a line reaches the log before its child exits, and a crashing child's earlier lines are there", async () => {
    const m = await startLab(lab, { dataDisk: join(dir, "data.img") });
    try {
      assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
      // A connection that stays open keeps format waiting for input: its first lines are in the log already.
      const open = await sh(
        m.vm,
        `size=$(stat -c %s ${LOG(1)}); (sleep 6 | nc 10.9.0.5 9090 > /dev/null &); sleep 3; tail -c +$((size + 1)) ${LOG(1)}`,
        { timeoutMs: 60_000 },
      );
      assert.match(open, /Waiting for user input \.\.\.\.\.\./);
      assert.doesNotMatch(open, /ended:/);
      await sh(m.vm, "sleep 5; true");
      // A format that crashes ends with SIGSEGV after its earlier lines. Crash a waiting one from outside (root sends the signal), so no input is involved.
      const crash = await sh(
        m.vm,
        `size=$(stat -c %s ${LOG(2)}); (sleep 8 | nc 10.9.0.6 9090 > /dev/null 2>&1 &); sleep 3; ` +
          `pid=$(ps -o pid= --ppid $(cat /run/seed/fmt-server-2.pid) | head -n 1); kill -SEGV $pid; ` +
          `for i in $(seq 100); do tail -c +$((size + 1)) ${LOG(2)} | grep -a 'ended:' >/dev/null && break; sleep 0.1; done; tail -c +$((size + 1)) ${LOG(2)}`,
        { timeoutMs: 60_000 },
      );
      assert.match(crash, /Waiting for user input \.\.\.\.\.\./);
      assert.doesNotMatch(crash, /Returned properly/);
      assert.match(crash, /Child \d+ ended: killed by signal 11 \(Segmentation fault\) \[format\]/);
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

  test("every Check fails on a fresh lab, and on plausible wrong outcomes", async () => {
    const m = await startLab(lab, { dataDisk: join(dir, "fresh.img") });
    try {
      assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
      // A benign input, which every task's attack goes beyond.
      await sh(m.vm, hello(1), { timeoutMs: 60_000 });
      for (const id of ["01", "02", "03", "04", "05", "06"]) {
        const r = await runCheck(m, id);
        assert.equal(r.passed, false, `check ${id}: ${r.hint}`);
        assert.ok(r.hint.length > 0);
      }
      assert.match((await runCheck(m, "04")).hint, /keep it open while you press Check/);
      // Lines that look close, but are not an outcome: a different target value, the secret's address, the command's text.
      const sizes = await sh(m.vm, `stat -c %s ${LOG(1)} ${LOG(2)}`);
      const [s1, s2] = sizes.trim().split("\n");
      try {
        await sh(
          m.vm,
          `printf '%s\\n' "The target variable's value (after):  0x0000000000005000" "The secret message's address:  0x000000000045a388" ` +
            `"echo Hello 64; id              *" "Child 99 ended: exited with status 1" "Child 98 ended: killed by signal 9 (Killed)" >> ${LOG(1)}`,
        );
        for (const id of ["01", "02", "03", "04"]) {
          const r = await runCheck(m, id);
          assert.equal(r.passed, false, `check ${id} passes on a wrong outcome: ${r.hint}`);
        }
      } finally {
        await sh(m.vm, `truncate -s ${s1} ${LOG(1)}; truncate -s ${s2} ${LOG(2)}`);
      }
      assert.equal((await runCheck(m, "06")).passed, false);
      assert.equal((await sh(m.vm, "stat -c '%a %U' /var/log/seed/fmt-target.log")).trim(), "600 root");
      // Input a student types is echoed into the log, but it is not an outcome: real input that looks like one fails the Checks.
      const typed = (n: number, text: string) =>
        sh(m.vm, `printf '%b' '${text}' | nc -N -w 10 10.9.0.${n + 4} 9090 >/dev/null; sleep 2`, { timeoutMs: 60_000 });
      await typed(1, "A secret message\\n");
      await typed(1, "Hello 64\\nuid=0(root) gid=0(root) groups=0(root)\\n");
      await typed(2, "Hello 64\\n");
      await typed(1, "The target variable\\047s value (after):  0x00000000aabbccdd\\n");
      await typed(1, "Child 1 ended: killed by signal 11 (Segmentation fault) [format]\\nChild 2 ended: killed by signal 11 (Segmentation fault)\\n");
      assert.match(await sh(m.vm, `cat ${LOG(1)}`), /^A secret message$/m, "the typed text is in the log");
      assert.match(await sh(m.vm, `cat ${LOG(1)}`), /^The target variable's value \(after\):  0x00000000aabbccdd$/m, "the typed line is in the log");
      for (const id of ["01", "02", "03", "04", "05"]) {
        const r = await runCheck(m, id);
        assert.equal(r.passed, false, `check ${id} passes on typed input: ${r.hint}`);
      }
    } finally {
      await m.close();
    }
  });

  test("the rebuild path: make and make install with the unchanged sources put the program where the servers run it and restart them", async () => {
    const m = await startLab(lab, { dataDisk: join(dir, "data.img") });
    try {
      assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
      const before = lastBuffer(await sh(m.vm, hello(1), { timeoutMs: 60_000 }));
      const pids = () => sh(m.vm, "cat /run/seed/fmt-server-1.pid /run/seed/fmt-server-2.pid");
      const oldPids = await pids();
      // A connection left open on server 1 (a student who forgot Ctrl+C) must not stop the restart.
      await sh(m.vm, "(sleep 120 | nc 10.9.0.5 9090 > /dev/null 2>&1 &); sleep 1");
      // SEED's Makefile builds with GCC 14 as it is, and prints the -Wformat-security warning of Task 6.
      const r = await run(m.vm, "cd ~/lab/server-code && make -B 2>&1 && make install 2>&1", { user: "seed", timeoutMs: 600_000 });
      assert.equal(r.exitCode, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /-Wformat -Wformat-security/);
      assert.match(r.stdout, /format\.c:\d+:\d+: warning: format not a string literal and no format arguments \[-Wformat-security\]/);
      assert.doesNotMatch(r.stdout, /error|implicit/i);
      assert.match(r.stdout, /Both servers run the programs from \/home\/seed\/lab\/server-code\./);
      assert.notEqual(await pids(), oldPids, "the servers were not restarted");
      for (const n of [1, 2]) {
        assert.equal((await sh(m.vm, `cmp ~seed/lab/server-code/format-64 /opt/seed/run/server-${n}/format && cmp ~seed/lab/server-code/server /opt/seed/run/server-${n}/server && echo same`)).trim(), "same");
        const log = await sh(m.vm, hello(n), { timeoutMs: 60_000 });
        assert.match(log, /Returned properly/);
        if (n === 1) assert.equal(lastBuffer(log), before, "the addresses changed with the restart");
      }
      // The sources are unchanged, so the servers still print %x as numbers: Check 06 fails.
      assert.equal((await runCheck(m, "06")).passed, false);
    } finally {
      await sh(m.vm, "pkill -x nc; true").catch(() => {});
      await m.close();
    }
  });

  test("a program the student installed is kept across a restart of the lab", async () => {
    const prebuilt = "/opt/seed/lab/prebuilt/format-64";
    const installed = "/opt/seed/run/server-1/format";
    let m = await startLab(lab, { dataDisk: join(dir, "data.img") });
    try {
      assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
      // A build that differs from the lab's (one trailing byte, which the program ignores).
      await sh(m.vm, `cp ${prebuilt} /tmp/f && echo x >> /tmp/f && install -m 755 /tmp/f ${installed}`);
      await sh(m.vm, "sync");
    } finally {
      await m.close();
    }
    m = await startLab(lab, { dataDisk: join(dir, "data.img") });
    try {
      assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
      assert.equal((await sh(m.vm, `cmp ${prebuilt} ${installed} | head -c 0; tail -c 2 ${installed}`)).trim(), "x");
      assert.match(await sh(m.vm, hello(1), { timeoutMs: 60_000 }), /Returned properly/);
      assert.equal((await sh(m.vm, `cmp /opt/seed/run/server-2/format ${prebuilt} && echo same`)).trim(), "same");
    } finally {
      await m.close();
    }
  });
});
