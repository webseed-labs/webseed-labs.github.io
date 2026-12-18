import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { startLab, runCheck, type LabVm } from "../../src/vm/lab.ts";

const K = "-K 00112233445566778889aabbccddeeff -iv 0102030405060708";

describe("Secret-Key Encryption lab", { timeout: 900_000 }, () => {
  let m: LabVm;
  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "secret-key-encryption")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  test("the student's files are there, and SEED's programs run", async () => {
    assert.equal(await sh(m.vm, "cd ~/lab && ls", { user: "seed" }), "ciphertext.txt\nfreq.py\npic_original.bmp\npic_shapes.bmp\nsample_code.py\nwords.txt\n");
    assert.match(await sh(m.vm, "cd ~/lab && ./freq.py", { user: "seed", timeoutMs: 120_000 }), /1-gram \(top 20\):/);
    assert.match(await sh(m.vm, "cd ~/lab && ./sample_code.py", { user: "seed" }), /^[0-9a-f]+\n/);
  });

  test("seedview shows both pictures", async () => {
    assert.match(await sh(m.vm, "seedview ~/lab/pic_original.bmp 80 | head -n 2", { user: "seed" }), /\x1b\[38;2;\d+;\d+;\d+m\x1b\[48;2;\d+;\d+;\d+m▀/);
    await sh(m.vm, "seedview ~/lab/pic_shapes.bmp 64 > /dev/null", { user: "seed" });
  });

  test("openssl has the ciphers the tasks use, and Blowfish needs the legacy provider", async () => {
    await sh(m.vm, [
      "cd /tmp && echo 'some plain text for the tasks' > plain.txt",
      `for c in aes-128-ecb aes-128-cbc aes-128-cfb aes-128-ofb; do openssl enc -$c -e -in plain.txt -out $c.bin ${K}; done`,
      `openssl enc -aes-128-cbc -d -nopad -in aes-128-cbc.bin -out nopad.txt ${K}`,
      `openssl enc -bf-cbc -provider legacy -provider default -e -in plain.txt -out bf.bin ${K}`,
    ].join(" && "), { user: "seed" });
    const noLegacy = await run(m.vm, `cd /tmp && openssl enc -bf-cbc -e -in plain.txt -out bf2.bin ${K}`, { user: "seed" });
    assert.notEqual(noLegacy.exitCode, 0, "Task 2's note says -bf-cbc needs the legacy provider");
  });

  test("the encryption oracle answers at 10.9.0.80:3000", async () => {
    const r = await run(m.vm, "printf '11223344aabbccdd\\n' | timeout 10 nc -w 3 10.9.0.80 3000 | head -n 20", { user: "seed", timeoutMs: 60_000 });
    assert.match(r.stdout, /Bob's secret message is either "Yes" or "No"/);
    assert.match(r.stdout, /Your ciphertext: [0-9a-f]{32}/);
  });

  test("Task 3's check fails when no picture was encrypted", async () => {
    const O = "$HOME/lab/pic_original.bmp";
    const cases: Record<string, string> = {
      "two copies of the original with a byte appended": `for n in a b; do { cat ${O}; printf x; } > ~/lab/$n.bmp; done`,
      "two files of the header plus random bytes": `for n in a b; do { head -c 54 ${O}; head -c $(($(stat -c %s ${O}) - 54)) /dev/urandom; } > ~/lab/$n.bmp; done`,
      "a copy with a few bytes changed": `{ head -c 1000 ${O}; printf '\\001\\002\\003'; tail -c +1004 ${O}; } > ~/lab/a.bmp`,
    };
    for (const [name, make] of Object.entries(cases)) {
      try {
        await sh(m.vm, make, { user: "seed" });
        const r = await runCheck(m, "03");
        assert.equal(r.passed, false, `${name}: ${r.hint}`);
      } finally {
        await sh(m.vm, "rm -f ~/lab/a.bmp ~/lab/b.bmp", { user: "seed" });
      }
    }
  });
});
