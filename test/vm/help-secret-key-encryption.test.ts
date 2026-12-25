import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab, type Lab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { answerSteps } from "../../site/help.ts";
import { startLab, runCheck, type LabVm } from "../../src/vm/lab.ts";

// Every task runs its answer's commands verbatim, as answerSteps gives them, as seed from
// /home/seed (each answer that needs ~/lab cd's there itself). The only steps that are not a
// plain shell command — Task 6.3's talk with the encryption oracle, and Task 7's program — are
// run through the answer's own saved files (task6-3.py, task7.c, flipbit.py), which run
// non-interactively, so nothing here is driven by hand.

describe("Secret-Key Encryption help", { timeout: 1_200_000 }, () => {
  let m: LabVm;
  let lab: Lab;

  before(async () => {
    lab = await loadLab(join(LABS_DIR, "secret-key-encryption"));
    m = await startLab(lab);
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  // Save a task's answer files to ~/lab/answers as the page does, then return its commands as one
  // bash script.
  async function answer(task: string): Promise<string> {
    const { files, commands } = answerSteps(lab, task);
    if (files.length) await sh(m.vm, "mkdir -p /home/seed/lab/answers", { user: "seed" });
    for (const f of files) {
      await run(m.vm, `cat > /home/seed/lab/answers/${f.name}`, { user: "seed", input: f.text });
    }
    return commands.join("\n");
  }

  test("Task 1: the tr key decrypts the article", async () => {
    const r = await run(m.vm, await answer("01"), { user: "seed", timeoutMs: 180_000 });
    assert.equal(r.exitCode, 0, r.stderr);
    assert.match(r.stdout, /the oscars turn\s+on sunday which seems about right/);
    assert.match(r.stdout, /harvey weinstein/);
  });

  test("Task 2: three ciphers encrypt and decrypt back to the plaintext", async () => {
    const r = await run(m.vm, await answer("02"), { user: "seed" });
    assert.equal(r.exitCode, 0, r.stderr);
    const times = r.stdout.split("Secret-key encryption lab, task 2.").length - 1;
    assert.ok(times >= 3, `plaintext came back ${times} times, expected 3 (CBC, CFB, Blowfish)`);
    await sh(m.vm, "test -s ~/lab/cbc.bin && test -s ~/lab/cfb.bin && test -s ~/lab/bf.bin", { user: "seed" });
  });

  test("Task 3: ECB and CBC pictures make the Check pass", async () => {
    const r = await run(m.vm, await answer("03"), { user: "seed", timeoutMs: 120_000 });
    assert.equal(r.exitCode, 0, r.stderr);
    const c = await runCheck(m, "03");
    assert.equal(c.passed, true, c.hint);
  });

  test("Task 4: block modes pad, stream modes do not", async () => {
    const r = await run(m.vm, await answer("04"), { user: "seed" });
    assert.equal(r.exitCode, 0, r.stderr);
    const size = async (f: string) => Number((await sh(m.vm, `stat -c %s ~/lab/${f}`, { user: "seed" })).trim());
    // 10-byte input: ECB/CBC round up to a block, CFB/OFB stay 10 bytes.
    assert.equal(await size("m_ecb.bin"), 16);
    assert.equal(await size("m_cbc.bin"), 16);
    assert.equal(await size("m_cfb.bin"), 10);
    assert.equal(await size("m_ofb.bin"), 10);
    // CBC of 5, 10 and 16 bytes: 16, 16, 32 (a 16-byte input gains a whole padding block).
    assert.equal(await size("f1.bin"), 16);
    assert.equal(await size("f2.bin"), 16);
    assert.equal(await size("f3.bin"), 32);
  });

  test("Task 5: a corrupted byte spreads by mode as the answer predicts", async () => {
    const r = await run(m.vm, await answer("05"), { user: "seed", timeoutMs: 120_000 });
    assert.equal(r.exitCode, 0, r.stderr);
    const diff = (mode: string) => {
      const mt = new RegExp(`${mode}: (\\d+) bytes differ`).exec(r.stdout);
      assert.ok(mt, `no count for ${mode} in:\n${r.stdout}`);
      return Number(mt[1]);
    };
    // OFB flips exactly one byte; ECB loses one block; CBC and CFB lose a block plus one byte.
    assert.equal(diff("ofb"), 1);
    assert.ok(diff("ecb") >= 14 && diff("ecb") <= 16, `ecb ${diff("ecb")}`);
    assert.ok(diff("cbc") >= 15 && diff("cbc") <= 17, `cbc ${diff("cbc")}`);
    assert.ok(diff("cfb") >= 15 && diff("cfb") <= 17, `cfb ${diff("cfb")}`);
  });

  test("Task 6: IV reuse, OFB known-plaintext, and the predictable-IV oracle", async () => {
    const r = await run(m.vm, await answer("06"), { user: "seed", timeoutMs: 120_000 });
    // Task 6.1: same IV and key give identical ciphertext.
    assert.match(r.stdout, /same IV, same key: identical ciphertext/);
    // Task 6.2: the reused-IV OFB attack recovers P2.
    assert.match(r.stdout, /Order: Launch a missile!/);
    // Task 6.3: the oracle attack reads Bob's message.
    assert.match(r.stdout, /Bob's message is: (Yes|No)/, r.stdout + r.stderr);
  });

  test("Task 7: the C program finds the key and the Check passes", async () => {
    const r = await run(m.vm, await answer("07"), { user: "seed", timeoutMs: 120_000 });
    assert.equal(r.exitCode, 0, r.stderr);
    assert.match(await sh(m.vm, "cat ~/lab/task7-key.txt", { user: "seed" }), /^Syracuse$/m);
    const c = await runCheck(m, "07");
    assert.equal(c.passed, true, c.hint);
  });
});
