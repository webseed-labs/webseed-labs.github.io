import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { sh, run } from "../../src/vm/boot.ts";
import { startLab, runCheck, type LabVm } from "../../src/vm/lab.ts";

const ORIG = "/var/lib/seed/passwd.orig";
// The line SEED's Task 1 adds by hand; its hash is the handout's "magic" empty-password value.
const TEST_LINE = "test:U6aMy0wojraho:0:0:test:/root:/bin/bash";

describe("Race Condition Vulnerability lab", { timeout: 900_000 }, () => {
  let m: LabVm;
  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "race-condition")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  const restorePasswd = () => sh(m.vm, `cp ${ORIG} /etc/passwd`);
  const addLine = (line: string) => sh(m.vm, `printf '%s\\n' '${line}' >> /etc/passwd`);

  test("SEED's two files are in ~/lab, and the script is executable", async () => {
    assert.equal(await sh(m.vm, "cd ~/lab && ls", { user: "seed" }), "target_process.sh\nvulp.c\n");
    assert.equal((await sh(m.vm, "test -x ~/lab/target_process.sh && echo x", { user: "seed" })).trim(), "x");
  });

  test("vulp.c compiles with GCC 14, runs Set-UID root in ~/lab, and appends to a file seed can write", async () => {
    try {
      await sh(m.vm, "install -d -o seed -g seed ~seed/lab/work");
      const out = await run(m.vm, "cd ~/lab/work && gcc -Wall -o vulp ../vulp.c", { user: "seed", timeoutMs: 120_000 });
      assert.equal(out.exitCode, 0, out.stderr);
      assert.doesNotMatch(out.stderr, /error|implicit/i);
      await sh(m.vm, "chown root ~seed/lab/work/vulp && chmod 4755 ~seed/lab/work/vulp");
      assert.match(await sh(m.vm, "ls -l ~seed/lab/work/vulp"), /^-rwsr-xr-x 1 root /);
      // A Set-UID program in ~/lab gets its owner's privilege.
      await sh(m.vm, "cd ~/lab/work && printf '#include <stdio.h>\\n#include <unistd.h>\\nint main(){printf(\"%%d %%d\\\\n\",getuid(),geteuid());return 0;}\\n' > id.c && gcc -o idsu id.c", { user: "seed" });
      await sh(m.vm, "chown root ~seed/lab/work/idsu && chmod 4755 ~seed/lab/work/idsu");
      const [uid] = (await sh(m.vm, "id -u", { user: "seed" })).trim().split("\n");
      assert.equal((await sh(m.vm, "~/lab/work/idsu", { user: "seed" })).trim(), `${uid} 0`);
      // vulp appends a newline and the input to /tmp/XYZ when seed may write it, and refuses when seed may not.
      await sh(m.vm, "rm -f /tmp/XYZ; echo first > /tmp/XYZ; chown seed:seed /tmp/XYZ");
      await sh(m.vm, "echo hello-vulp | ~/lab/work/vulp", { user: "seed" });
      assert.equal(await sh(m.vm, "cat /tmp/XYZ"), "first\n\nhello-vulp");
      await sh(m.vm, "chown root:root /tmp/XYZ && chmod 600 /tmp/XYZ");
      assert.match(await sh(m.vm, "echo again | ~/lab/work/vulp", { user: "seed" }), /No permission/);
      assert.equal(await sh(m.vm, "cat /tmp/XYZ"), "first\n\nhello-vulp");
    } finally {
      await sh(m.vm, "rm -rf /tmp/XYZ ~seed/lab/work");
    }
  });

  test("the sysctls are 0 after setup, setup sets them again, and passwd.orig is the original /etc/passwd", async () => {
    const read = async () => (await sh(m.vm, "sysctl -n fs.protected_symlinks fs.protected_regular")).trim().split("\n");
    assert.deepEqual(await read(), ["0", "0"]);
    try {
      await sh(m.vm, "sysctl -q -w fs.protected_symlinks=1 fs.protected_regular=2");
      assert.deepEqual(await read(), ["1", "2"]);
      const before = (await sh(m.vm, `stat -c '%Y %s' ${ORIG}; sha256sum < ${ORIG}`));
      const r = await run(m.vm, "bash /opt/seed/lab/setup.sh", { timeoutMs: 60_000 });
      assert.equal(r.exitCode, 0, r.stdout + r.stderr);
      assert.deepEqual(await read(), ["0", "0"]);
      assert.equal(await sh(m.vm, `stat -c '%Y %s' ${ORIG}; sha256sum < ${ORIG}`), before);
    } finally {
      await sh(m.vm, "sysctl -q -w fs.protected_symlinks=0 fs.protected_regular=0");
    }
    assert.equal(await sh(m.vm, `cmp /etc/passwd ${ORIG} && echo same`), "same\n");
    assert.equal((await sh(m.vm, `stat -c '%U %a' ${ORIG}`)).trim(), "root 644");
  });

  test("su accepts the handout's test line with the empty password, and gives uid 0 (Task 1)", async () => {
    try {
      await addLine(TEST_LINE);
      const pty = await m.vm.spawn(undefined, [], { user: "seed", cwd: "/home/seed", cols: 100, rows: 30, term: "xterm-256color" });
      let text = "";
      const dec = new TextDecoder();
      const reader = pty.output.getReader();
      const pump = (async () => {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) return;
          text += dec.decode(value, { stream: true });
        }
      })();
      const waitFor = async (re: RegExp) => {
        for (let i = 0; i < 100 && !re.test(text); i++) await new Promise((r) => setTimeout(r, 200));
        assert.match(text, re);
      };
      await waitFor(/\$ $/);
      await pty.write("su test\n");
      await waitFor(/Password: /);
      await pty.write("\n");
      await waitFor(/root@VM:/);
      await pty.write("echo euid=$(id -u)\n");
      await waitFor(/euid=0\r?\n/);
      await pty.write("exit\nexit\n");
      await pump;
    } finally {
      await restorePasswd();
    }
  });

  test("Check 02 rejects a fresh lab and lines that are not new root accounts", async () => {
    try {
      const fresh = await runCheck(m, "02");
      assert.equal(fresh.passed, false);
      assert.match(fresh.hint, /no new line with user id 0/i);
      assert.ok(fresh.ms < 5000, `the check took ${Math.round(fresh.ms)} ms`);
      // A new account whose user id is not 0, a name that merely contains 0, and a short line.
      await addLine("newuser:x:1234:1234::/home/newuser:/bin/bash");
      await addLine("zero0:x:100:0:zero:/root:/bin/bash");
      await addLine("x0:x:10:10::/:/bin/sh");
      await addLine("broken");
      await addLine("");
      assert.equal((await runCheck(m, "02")).passed, false);
      // Trailing text after a uid of 0 does not count as 0.
      await addLine("odd:x:0x0:0:odd:/root:/bin/bash");
      await addLine("odd2:x:00a:0:odd:/root:/bin/bash");
      assert.equal((await runCheck(m, "02")).passed, false);
      await restorePasswd();
      // The original copy missing: the check cannot compare, and fails with a hint.
      await sh(m.vm, `mv ${ORIG} ${ORIG}.gone`);
      const gone = await runCheck(m, "02");
      assert.equal(gone.passed, false);
      assert.match(gone.hint, /copy of the original/i);
    } finally {
      await sh(m.vm, `[ -e ${ORIG}.gone ] && mv ${ORIG}.gone ${ORIG}; true`);
      await restorePasswd();
    }
  });

  test("setup.sh leaves the original copy alone when /etc/passwd has changed", async () => {
    try {
      const sum = (await sh(m.vm, `sha256sum < ${ORIG}`)).trim();
      await addLine("changed:x:4321:4321::/home/changed:/bin/bash");
      const r = await run(m.vm, "bash /opt/seed/lab/setup.sh", { timeoutMs: 60_000 });
      assert.equal(r.exitCode, 0, r.stdout + r.stderr);
      assert.equal((await sh(m.vm, `sha256sum < ${ORIG}`)).trim(), sum);
    } finally {
      await restorePasswd();
    }
  });
});
