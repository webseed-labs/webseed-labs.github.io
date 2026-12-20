import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { sh } from "../../src/vm/boot.ts";
import { startLab, runCheck, type LabVm } from "../../src/vm/lab.ts";

// The C program of Task 3 in SEED's handout (Crypto_MD5_Collision.tex), with an array of 0x41 bytes.
const TASK3_C = `#include <stdio.h>

unsigned char xyz[200] = {
${Array.from({ length: 20 }, () => "  " + Array.from({ length: 10 }, () => "0x41").join(", ") + ",").join("\n")}
};

int main()
{
  int i;
  for (i=0; i<200; i++){
    printf("%x", xyz[i]);
  }
  printf("\\n");
}
`;

describe("MD5 Collision lab", { timeout: 1_200_000 }, () => {
  let m: LabVm;
  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "md5-collision")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  test("~/lab starts empty and the tools are installed", async () => {
    assert.equal(await sh(m.vm, "ls -A ~/lab | wc -l", { user: "seed" }), "0\n");
    await sh(m.vm, "command -v md5collgen hexedit xxd gcc md5sum head tail cat diff", { user: "seed" });
  });

  test("the handout's C program for Task 3 compiles with GCC 14 and runs", async () => {
    await sh(m.vm, `mkdir -p /tmp/t3 && cat > /tmp/t3/task3.c <<'EOF'\n${TASK3_C}EOF`, { user: "seed" });
    await sh(m.vm, "cd /tmp/t3 && gcc -Wall -o a.out task3.c", { user: "seed" });
    const out = await sh(m.vm, "cd /tmp/t3 && ./a.out", { user: "seed" });
    assert.equal(out, "41".repeat(200) + "\n");
    // The handout's trick: 200 A's can be found in the binary.
    assert.equal(await sh(m.vm, "cd /tmp/t3 && grep -c -a -F \"$(head -c 200 /dev/zero | tr '\\0' A)\" a.out", { user: "seed" }), "1\n");
  });

  test("md5collgen makes a collision for a 64-byte prefix, and Checks 01 and 03 look only in ~/lab", async () => {
    const t0 = Date.now();
    await sh(m.vm, "cd /tmp && head -c 64 /dev/zero | tr '\\0' A > prefix.txt && md5collgen -p prefix.txt -o c1.bin c2.bin", { user: "seed", timeoutMs: 900_000 });
    console.log(`md5collgen: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    const sums = (await sh(m.vm, "cd /tmp && md5sum c1.bin c2.bin | cut -d' ' -f1 && cmp -s c1.bin c2.bin; echo cmp=$?", { user: "seed" })).trim().split("\n");
    assert.equal(sums[0], sums[1]);
    assert.equal(sums[2], "cmp=1", "the two outputs must differ");
    assert.equal(await sh(m.vm, "stat -c %s /tmp/c1.bin", { user: "seed" }), "192\n");
    for (const id of ["01", "03"]) {
      const r = await runCheck(m, id);
      assert.equal(r.passed, false, `check ${id} with the pair in /tmp: ${r.hint}`);
    }
    // Two colliding files that are not executables do not satisfy Check 03.
    await sh(m.vm, "cp /tmp/c1.bin ~/lab/x1.bin && cp /tmp/c2.bin ~/lab/x2.bin", { user: "seed" });
    try {
      const r = await runCheck(m, "03");
      assert.equal(r.passed, false, `check 03 with two non-ELF files: ${r.hint}`);
      assert.match(r.hint, /ELF|executable/i);
    } finally {
      await sh(m.vm, "rm -f ~/lab/x1.bin ~/lab/x2.bin", { user: "seed" });
    }
  });

  test("Check 01 fails for identical files and for files with different hashes", async () => {
    const cases: Record<string, string> = {
      "an empty folder": "true",
      "two identical files": "echo same > ~/lab/a.txt && cp ~/lab/a.txt ~/lab/b.txt",
      "two files with different hashes": "echo one > ~/lab/a.txt && echo two > ~/lab/b.txt",
      "a file and a link to it": "echo one > ~/lab/a.txt && ln -s a.txt ~/lab/b.txt",
      "a colliding pair too deep": "mkdir -p ~/lab/d1/d2/d3/d4 && cp /tmp/c1.bin ~/lab/d1/d2/d3/d4/a.bin && cp /tmp/c2.bin ~/lab/d1/d2/d3/d4/b.bin",
    };
    for (const [name, make] of Object.entries(cases)) {
      try {
        await sh(m.vm, make, { user: "seed" });
        const r = await runCheck(m, "01");
        assert.equal(r.passed, false, `${name}: ${r.hint}`);
        assert.match(r.hint, /no two different files/i);
      } finally {
        await sh(m.vm, "rm -rf ~/lab/* ", { user: "seed" });
      }
    }
  });

  test("Check 03 fails for the same program twice and for programs with different hashes", async () => {
    const cases: Record<string, string> = {
      "the same program twice": "cp /tmp/t3/a.out ~/lab/p1 && cp /tmp/t3/a.out ~/lab/p2",
      "two programs with different hashes": "cd /tmp/t3 && sed 's/0x41/0x42/' task3.c > t3b.c && gcc -o b.out t3b.c && cp a.out ~/lab/p1 && cp b.out ~/lab/p2",
    };
    for (const [name, make] of Object.entries(cases)) {
      try {
        await sh(m.vm, make, { user: "seed" });
        const r = await runCheck(m, "03");
        assert.equal(r.passed, false, `${name}: ${r.hint}`);
      } finally {
        await sh(m.vm, "rm -rf ~/lab/* ", { user: "seed" });
      }
    }
  });
});
