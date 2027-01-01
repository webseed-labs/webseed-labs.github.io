import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { sh, run } from "../../src/vm/boot.ts";
import { startLab, runCheck, type LabVm } from "../../src/vm/lab.ts";

const enc = (s: string) => new TextEncoder().encode(s);

describe("Environment Variable and Set-UID Program lab", { timeout: 900_000 }, () => {
  let m: LabVm;
  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "environment-variable-setuid")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  // Puts C source in a work folder under ~/lab, as seed.
  const put = (name: string, src: string) => sh(m.vm, `cat > ~/lab/work/${name}`, { user: "seed", input: enc(src) });
  const setuid = (name: string, owner = "root") =>
    sh(m.vm, `chown ${owner} /home/seed/lab/work/${name} && chmod 4755 /home/seed/lab/work/${name}`);
  const cleanup = () => sh(m.vm, "rm -rf /home/seed/lab/work; ln -sf dash /bin/sh; true");

  test("SEED's four programs are in ~/lab and compile with GCC 14", async () => {
    assert.equal(await sh(m.vm, "cd ~/lab && ls", { user: "seed" }), "cap_leak.c\ncatall.c\nmyenv.c\nmyprintenv.c\n");
    const out = await sh(m.vm, "cd ~/lab && for f in *.c; do gcc -o /tmp/${f%.c} $f || exit 1; done; echo built", { user: "seed", timeoutMs: 120_000 });
    assert.match(out, /built\n$/);
    assert.doesNotMatch(out, /error/);
    // Task 2: the child's environment is the parent's. Task 3: execve() with NULL gives an empty environment.
    const env = await sh(m.vm, "FOO_MARK=1 /tmp/myprintenv | sleep 1; sleep 1; FOO_MARK=1 /tmp/myprintenv", { user: "seed" });
    assert.match(env, /FOO_MARK=1/);
    assert.equal(await sh(m.vm, "FOO_MARK=1 /tmp/myenv", { user: "seed" }), "");
  });

  test("seed has sudo, and su user1 with the password dees works in a terminal", async () => {
    assert.equal((await sh(m.vm, "sudo -n id -u", { user: "seed" })).trim(), "0");
    assert.match(await sh(m.vm, "grep '^user1:' /etc/passwd"), /^user1:x:\d+:\d+:.*:\/home\/user1:\/bin\/bash/);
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
    await pty.write("su user1\n");
    await waitFor(/Password: /);
    await pty.write("dees\n");
    await waitFor(/user1@VM:/);
    await pty.write("echo who=$(id -un)\n");
    await waitFor(/who=user1\r?\n/);
    await pty.write("exit\nexit\n");
    await pump;
  });

  test("a Set-UID root program keeps PATH and drops LD_LIBRARY_PATH (Task 5), but only outside /tmp", async () => {
    try {
      await sh(m.vm, "install -d -o seed -g seed /home/seed/lab/work");
      await put("foo.c", '#include <stdio.h>\nextern char **environ;\nint main(){ for (int i = 0; environ[i]; i++) printf("%s\\n", environ[i]); return 0; }\n');
      await sh(m.vm, "cd ~/lab/work && gcc -o foo foo.c", { user: "seed" });
      await setuid("foo");
      assert.match(await sh(m.vm, "ls -l /home/seed/lab/work/foo"), /^-rwsr-xr-x 1 root /);
      const out = await sh(m.vm, "export PATH=/home/seed/lab/work:$PATH LD_LIBRARY_PATH=/home/seed/lab ANY_NAME=hello; ~/lab/work/foo", { user: "seed" });
      assert.match(out, /^PATH=\/home\/seed\/lab\/work:/m);
      assert.match(out, /^ANY_NAME=hello$/m);
      assert.doesNotMatch(out, /LD_LIBRARY_PATH/);
      // The same program in /tmp is not Set-UID: the file system there is mounted nosuid.
      await put("id.c", '#include <stdio.h>\n#include <unistd.h>\nint main(){ printf("%d %d\\n", getuid(), geteuid()); return 0; }\n');
      await sh(m.vm, "cd ~/lab/work && gcc -o /tmp/idsu id.c && gcc -o idsu id.c", { user: "seed" });
      await sh(m.vm, "chown root /tmp/idsu ~seed/lab/work/idsu && chmod 4755 /tmp/idsu ~seed/lab/work/idsu");
      const [uid] = (await sh(m.vm, "id -u", { user: "seed" })).trim().split("\n");
      assert.equal((await sh(m.vm, "/tmp/idsu", { user: "seed" })).trim(), `${uid} ${uid}`);
      assert.equal((await sh(m.vm, "~/lab/work/idsu", { user: "seed" })).trim(), `${uid} 0`);
    } finally {
      await sh(m.vm, "rm -f /tmp/idsu");
      await cleanup();
    }
  });

  test("Check 06 rejects a fresh lab, and programs that cannot pass", async () => {
    try {
      const fresh = await runCheck(m, "06");
      assert.equal(fresh.passed, false);
      assert.match(fresh.hint, /no root-owned Set-UID program/i);
      assert.match(fresh.hint, /No Set-UID root program in ~\/lab runs a program from your PATH as root yet/);

      await sh(m.vm, "install -d -o seed -g seed /home/seed/lab/work");
      await put("sys.c", '#include <stdlib.h>\nint main(){ system("ls"); return 0; }\n');
      await put("nosys.c", "int main(){ return 0; }\n");
      await sh(m.vm, "cd ~/lab/work && gcc -o sys sys.c && gcc -o nosys nosys.c && echo '#!/bin/sh' > script.sh && chmod 755 script.sh", { user: "seed" });

      // A program that is not Set-UID, one that never starts a program, and a Set-UID script (the kernel ignores the bit).
      assert.equal((await runCheck(m, "06")).passed, false);
      await setuid("nosys");
      await setuid("script.sh");
      assert.equal((await runCheck(m, "06")).passed, false);

      // Not owned by root: the program runs as seed, never as root, even with zsh as /bin/sh.
      await sh(m.vm, "ln -sf /bin/zsh /bin/sh");
      await sh(m.vm, "chown seed /home/seed/lab/work/sys && chmod 4755 /home/seed/lab/work/sys");
      const notRoot = await runCheck(m, "06");
      assert.equal(notRoot.passed, false, notRoot.hint);

      // Root-owned, with dash as /bin/sh: dash drops the privilege (SEED's countermeasure).
      await sh(m.vm, "ln -sf dash /bin/sh");
      await setuid("sys");
      const dash = await runCheck(m, "06");
      assert.equal(dash.passed, false, dash.hint);
      assert.match(dash.hint, /ran a program from your PATH, but without root's user ID/);
      assert.deepEqual((await sh(m.vm, "ls -d /tmp/seed-check06.* 2>/dev/null; true")).trim(), "");
    } finally {
      await cleanup();
    }
  });

  test("Check 06 stays inside its time limit when programs hang, and leaves nothing behind", async () => {
    try {
      await sh(m.vm, "install -d -o seed -g seed /home/seed/lab/work");
      await put("hang.c", "#include <unistd.h>\nint main(){ sleep(1000); return 0; }\n");
      await put("spin.c", "int main(){ for (;;) ; }\n");
      await sh(m.vm, "cd ~/lab/work && gcc -o hang hang.c && gcc -o spin spin.c && for i in 1 2 3 4 5 6; do cp hang hang$i; done && for i in 1 2 3 4 5 6; do cp spin spin$i; done", { user: "seed" });
      await sh(m.vm, "chown root /home/seed/lab/work/hang* /home/seed/lab/work/spin* && chmod 4755 /home/seed/lab/work/hang* /home/seed/lab/work/spin*");
      const r = await runCheck(m, "06");
      assert.equal(r.passed, false);
      assert.match(r.hint, /No Set-UID root program in ~\/lab runs a program from your PATH as root yet/);
      console.log(`check 06 with 12 hanging programs: ${Math.round(r.ms)} ms`);
      assert.match(r.hint, /ran out of time before it could try every program/);
      assert.ok(r.ms < 28_000, `the check took ${Math.round(r.ms)} ms`);
      assert.equal((await sh(m.vm, "ls -d /tmp/seed-check06.* 2>/dev/null; pgrep -x 'hang.*|spin.*' || true")).trim(), "");
    } finally {
      await sh(m.vm, "pkill -9 -f 'work/(hang|spin)' || true");
      await cleanup();
    }
  });

  test("Check 06 tries more than eight root-owned Set-UID programs, and still fails when none runs a program", async () => {
    try {
      await sh(m.vm, "install -d -o seed -g seed /home/seed/lab/work");
      await put("nosys.c", "int main(){ return 0; }\n");
      await sh(m.vm, "cd ~/lab/work && gcc -o nosys nosys.c && for i in 1 2 3 4 5 6 7 8 9 10 11; do cp nosys nosys$i; done", { user: "seed" });
      await sh(m.vm, "chown root /home/seed/lab/work/nosys* && chmod 4755 /home/seed/lab/work/nosys*");
      const r = await runCheck(m, "06");
      assert.equal(r.passed, false, r.hint);
      assert.match(r.hint, /No Set-UID root program in ~\/lab runs a program from your PATH as root yet/);
      assert.doesNotMatch(r.hint, /ran out of time/);
    } finally {
      await cleanup();
    }
  });

  test("setup.sh leaves /bin/sh and user1 alone when it runs again", async () => {
    try {
      await sh(m.vm, "ln -sf /bin/zsh /bin/sh");
      const hash = (await sh(m.vm, "grep '^user1:' /etc/shadow")).trim();
      const r = await run(m.vm, "bash /opt/seed/lab/setup.sh", { timeoutMs: 60_000 });
      assert.equal(r.exitCode, 0, r.stdout + r.stderr);
      assert.equal((await sh(m.vm, "readlink -f /bin/sh")).trim(), "/usr/bin/zsh");
      assert.equal((await sh(m.vm, "grep '^user1:' /etc/shadow")).trim(), hash);
    } finally {
      await cleanup();
    }
  });
});
