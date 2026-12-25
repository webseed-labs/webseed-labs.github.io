import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LABS_DIR, loadLab, type Lab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { answerSteps } from "../../site/help.ts";
import { runCheck, startLab, type LabVm } from "../../src/vm/lab.ts";

// Runs each task's answer the way a student would: Save to the lab writes the
// answer's file blocks to ~/lab/answers, then the answer's command blocks run
// as seed. For tasks 2 to 5 the answer also offers a reverse shell (a second
// terminal running `nc -nv -l 9090`, then an interactive root shell); those
// steps need a person and two terminals, so the test runs only each level's
// command exploit (the `exploit-lN.py` command), which makes the same Check
// pass. Task 6 has no Check: the test runs the answer verbatim, then confirms
// the outcome it describes (addresses change under ASLR, and the answer leaves
// ASLR off). Everything else runs verbatim.

const hello = (n: number) =>
  `echo hello | nc -N -w 10 10.9.0.${n + 4} 9090 > /dev/null; ` +
  `for i in $(seq 100); do grep -q 'Returned Properly' /var/log/seed/bof-server-${n}.log && break; sleep 0.1; done; ` +
  `cat /var/log/seed/bof-server-${n}.log`;
const lastBuffer = (log: string) => [...log.matchAll(/Buffer's address inside bof\(\): +(0x[0-9a-f]{16})/g)].at(-1)?.[1];

describe("Buffer Overflow (ARM64) help answers", { timeout: 1_800_000 }, () => {
  let lab: Lab;
  let dir: string;
  let m: LabVm;

  before(async () => {
    dir = await mkdtemp(join(tmpdir(), "webseed-help-bof-"));
    lab = await loadLab(join(LABS_DIR, "buffer-overflow-arm64"));
    m = await startLab(lab, { dataDisk: join(dir, "data.img") });
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
    assert.equal((await sh(m.vm, "sysctl -n kernel.randomize_va_space")).trim(), "0");
    await sh(m.vm, "mkdir -p /home/seed/lab/answers", { user: "seed" });
  });
  after(async () => {
    await m.close();
    await rm(dir, { recursive: true, force: true });
  });

  /** Writes the answer's file blocks to ~/lab/answers as seed, as Save to the lab does. */
  const saveFiles = async (task: string) => {
    const steps = answerSteps(lab, task);
    for (const f of steps.files) await run(m.vm, `cat > /home/seed/lab/answers/${f.name}`, { user: "seed", input: f.text });
    return steps;
  };

  /** Polls a task's Check until it passes, for up to ~20 s (the shellcode's output reaches the log a moment after the payload is sent). */
  const waitCheck = async (task: string) => {
    for (let i = 0; i < 20; i++) {
      if ((await runCheck(m, task)).passed) return true;
      await new Promise((r) => setTimeout(r, 1000));
    }
    return false;
  };

  /** Saves an exploit level's files, runs its command exploit, and asserts its Check passes. */
  const exploit = async (task: string, scriptName: string) => {
    const { commands } = await saveFiles(task);
    const cmd = commands.find((c) => c.includes(scriptName));
    assert.ok(cmd, `task ${task}: no command runs ${scriptName}`);
    await sh(m.vm, cmd, { user: "seed", timeoutMs: 120_000 });
    assert.ok(await waitCheck(task), `task ${task}: the Check did not pass after running ${scriptName}`);
  };

  test("Task 1: the changed shellcode deletes a file", async () => {
    const { commands } = await saveFiles("01");
    await run(m.vm, commands.join("\n"), { user: "seed", timeoutMs: 180_000 });
    const gone = await run(m.vm, "test -e /home/seed/lab/shellcode/deleteme", { user: "seed" });
    assert.notEqual(gone.exitCode, 0, "the shellcode should have deleted ~/lab/shellcode/deleteme");
  });

  test("Task 2 (Level 1): the exploit runs the shellcode and the Check passes", async () => {
    await exploit("02", "exploit-l1.py");
  });

  test("Task 3 (Level 2): one payload works for the unknown buffer size", async () => {
    await exploit("03", "exploit-l2.py");
  });

  test("Task 4 (Level 3): the strcpy() server runs the shellcode", async () => {
    await exploit("04", "exploit-l3.py");
  });

  test("Task 5 (Level 4): returning into main's copy runs the shellcode", async () => {
    await exploit("05", "exploit-l4.py");
  });

  test("Task 6: ASLR changes the addresses, and the answer leaves it off", async () => {
    const { commands } = answerSteps(lab, "06");
    // Run the answer verbatim (turns ASLR on, sends hellos, turns it off).
    await run(m.vm, commands.join("\n"), { user: "seed", timeoutMs: 120_000 });
    assert.equal((await sh(m.vm, "sysctl -n kernel.randomize_va_space")).trim(), "0", "the answer's last step must turn ASLR off again");
    // Confirm the outcome: with ASLR on (the answer's own sudo step) the buffer address changes between runs.
    await sh(m.vm, commands[0], { user: "seed" });
    assert.equal((await sh(m.vm, "sysctl -n kernel.randomize_va_space")).trim(), "2");
    const a = lastBuffer(await sh(m.vm, hello(1), { timeoutMs: 60_000 }));
    const b = lastBuffer(await sh(m.vm, hello(1), { timeoutMs: 60_000 }));
    await sh(m.vm, commands[commands.length - 1], { user: "seed" });
    assert.equal((await sh(m.vm, "sysctl -n kernel.randomize_va_space")).trim(), "0");
    assert.ok(a && b && a !== b, `the buffer address should change under ASLR: ${a} then ${b}`);
  });

  test("Task 7: StackGuard aborts the overflow, and a non-executable stack refuses the shellcode", async () => {
    const { commands } = answerSteps(lab, "07");
    const split = commands.findIndex((c) => c.startsWith("cd ~/lab/shellcode"));
    assert.ok(split > 0, "task 7's answer should have a 7.a block then a 7.b block");
    // 7.a: with -fstack-protector-strong, an over-long input trips the canary and aborts.
    const guarded = await run(m.vm, commands.slice(0, split).join("\n"), { user: "seed", timeoutMs: 300_000 });
    assert.match(guarded.stderr, /stack smashing detected/, guarded.stdout + guarded.stderr);
    // bash may exec its last command, so the abort shows as signal 6 or as exit status 134.
    assert.ok(guarded.signal === 6 || guarded.exitCode === 134, `Task 7.a: expected SIGABRT, got exit ${guarded.exitCode}, signal ${guarded.signal}`);
    // 7.b: built without -z execstack, running the shellcode on the stack crashes.
    const noexec = await run(m.vm, commands.slice(split).join("\n"), { user: "seed", timeoutMs: 300_000 });
    // likewise, a crash shows as signal 11 or as exit status 139.
    assert.ok(noexec.signal === 11 || noexec.exitCode === 139, `Task 7.b: expected SIGSEGV, got exit ${noexec.exitCode}, signal ${noexec.signal}`);
  });
});
