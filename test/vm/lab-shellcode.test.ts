import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { sh, run } from "../../src/vm/boot.ts";
import { startLab, runCheck, type LabVm } from "../../src/vm/lab.ts";

const FILES = ["Makefile", "another_sh64.s", "convert.py", "hello.s", "mysh64.s"];
// Source for programs that are not the answer: zero-free (the instruction words have no zero byte), but wrong.
const SPIN = ".section .text\n.global _start\n_start:\nspin:\n    nop\n    b spin\n";
const EXIT_QUICK = ".section .text\n.global _start\n_start:\n    mov x8, 93\n    svc 0x1337\n";
// The same program in .data, with a nop left in .text: ld --omagic makes .data executable, but the Checks want everything in .text.
const IN_DATA = ".section .text\n    nop\n.section .data\n.global _start\n_start:\n    mov x8, 93\n    svc 0x1337\n";

describe("Shellcode Development lab", { timeout: 900_000 }, () => {
  let m: LabVm;
  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "shellcode")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  const asSeed = (script: string, timeoutMs = 120_000) => run(m.vm, script, { user: "seed", cwd: "/home/seed/lab", timeoutMs });
  const put = (path: string, text: string) =>
    sh(m.vm, `cat > ${path}`, { user: "seed", cwd: "/home/seed/lab", input: new TextEncoder().encode(text) });
  // Puts a ~/lab file back as SEED ships it, and removes what a test made.
  const restore = () =>
    sh(
      m.vm,
      "cd /home/seed/lab && rm -rf work hello hello.o myenv64.s mysh64.o another_sh64.o x.s && cp /opt/seed/lab/files/mysh64.s /opt/seed/lab/files/another_sh64.s /opt/seed/lab/files/hello.s . && chown seed:seed *.s",
      { user: "root" },
    );
  const noTemp = async () => assert.equal((await sh(m.vm, "ls -d /tmp/seed-check.* 2>/dev/null; true")).trim(), "");

  test("SEED's five arm64 files are in ~/lab, and convert.py is executable", async () => {
    assert.equal((await sh(m.vm, "cd ~/lab && ls", { user: "seed" })).trim().split("\n").join(" "), [...FILES].sort().join(" "));
    assert.equal((await sh(m.vm, "test -x ~/lab/convert.py && echo x", { user: "seed" })).trim(), "x");
    assert.equal(m.lab.manifest.tasks.length, 3);
  });

  test("SEED's Makefile builds the three programs; hello prints; both shells run; the RWX warning is only a warning", async () => {
    try {
      await sh(m.vm, "mkdir -p ~/lab/work && cp ~/lab/*.s ~/lab/Makefile ~/lab/work/", { user: "seed" });
      const r = await run(m.vm, "cd ~/lab/work && make 2>&1", { user: "seed", timeoutMs: 120_000 });
      assert.equal(r.exitCode, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /ld: warning: mysh64 has a LOAD segment with RWX permissions/);
      assert.doesNotMatch(r.stdout, /error/i);
      assert.equal(await sh(m.vm, "cd ~/lab/work && ./hello </dev/null; true", { user: "seed" }), "Hello, World!\n");
      // mysh64 (PC approach) and another_sh64 (stack approach) both give a shell: $0 shows which.
      for (const p of ["mysh64", "another_sh64"]) {
        const out = await sh(m.vm, `cd ~/lab/work && echo 'echo $0' | timeout 10 ./${p}`, { user: "seed" });
        assert.match(out.trim(), /^\/bin\/+sh$/, p);
      }
      // The machine code can be read with objdump -d and xxd, as Task 1 says.
      const dis = await sh(m.vm, "cd ~/lab/work && objdump -d hello.o && xxd -p -c 20 hello.o", { user: "seed" });
      assert.match(dis, /d4000001\s+svc\s+#0x0/);
      assert.match(dis, /200080d2/);
      // gdb works on the -g build, and the handout's commands run.
      await sh(m.vm, "cd ~/lab/work && as -g -o mysh64.o mysh64.s && ld --omagic -o mysh64 mysh64.o 2>/dev/null", { user: "seed" });
      const t0 = Date.now();
      const g = await run(m.vm, "cd ~/lab/work && gdb -batch -ex 'break one' -ex run -ex stepi -ex stepi -ex stepi -ex 'print $x19' -ex 'x/5gx $sp' ./mysh64 </dev/null 2>&1", {
        user: "seed",
        timeoutMs: 120_000,
      });
      console.log(`gdb -batch on mysh64: ${Date.now() - t0} ms`);
      assert.equal(g.exitCode, 0, g.stdout + g.stderr);
      assert.match(g.stdout, /Breakpoint 1, one \(\) at mysh64\.s:7/);
      assert.match(g.stdout, /\$1 = \d+/);
    } finally {
      await restore();
    }
  });

  test("convert.py runs and prints the Python array", async () => {
    const out = await sh(m.vm, "cd ~/lab && ./convert.py", { user: "seed" });
    assert.match(out, /^Length of the shellcode: \d+\nshellcode= \(\n/);
    assert.match(out, /\)\.encode\('latin-1'\)\n$/);
    // With a dummy machine code between the quotes it prints the \x form.
    const dummy = await sh(
      m.vm,
      `cd ~/lab && sed 's/^copy and paste machie code here$/0102030405060708/' convert.py > /tmp/conv.py && python3 /tmp/conv.py; rm -f /tmp/conv.py`,
      { user: "seed" },
    );
    assert.match(dummy, /Length of the shellcode: 8\n/);
    assert.match(dummy, /"\\x01\\x02\\x03\\x04\\x05\\x06\\x07\\x08"/);
  });

  test("on a fresh lab every Check fails and says what is missing, and leaves no temporary files", async () => {
    for (const id of ["01", "02", "03"]) {
      const r = await runCheck(m, id);
      assert.equal(r.passed, false, id);
      console.log(`fresh check ${id}: ${Math.round(r.ms)} ms`);
      assert.ok(r.ms < 10_000, `${id} took ${r.ms} ms`);
    }
    assert.match((await runCheck(m, "01")).hint, /hello does not exist/);
    assert.match((await runCheck(m, "03")).hint, /another_sh64\.s has no zero byte, but when it runs/);
    await noTemp();
  });

  test("Check 01 rejects a script, a different greeting, a missing greeting and a program that never ends", async () => {
    try {
      await put("hello", "#!/bin/sh\necho 'Hello, World!'\n");
      await sh(m.vm, "chmod +x ~/lab/hello", { user: "seed" });
      let r = await runCheck(m, "01");
      assert.equal(r.passed, false);
      assert.match(r.hint, /not an ELF/);

      await put("x.s", `.section .text\n.global _start\n_start:\n    mov x0, 1\n    adr x1, msg\n    mov x2, 3\n    mov x8, 64\n    svc 0x1337\n    mov x8, 93\n    svc 0x1337\n.data\nmsg: .ascii "Hi\\n"\n`);
      await sh(m.vm, "cd ~/lab && as -o x.o x.s && ld -o hello x.o && rm x.o", { user: "seed" });
      r = await runCheck(m, "01");
      assert.equal(r.passed, false);
      assert.match(r.hint, /does not print the greeting/);

      await put("x.s", EXIT_QUICK);
      await sh(m.vm, "cd ~/lab && as -o x.o x.s && ld -o hello x.o && rm x.o", { user: "seed" });
      assert.equal((await runCheck(m, "01")).passed, false);

      await put("x.s", SPIN);
      await sh(m.vm, "cd ~/lab && as -o x.o x.s && ld -o hello x.o && rm x.o", { user: "seed" });
      r = await runCheck(m, "01");
      assert.equal(r.passed, false);
      assert.ok(r.ms < 15_000, `took ${r.ms} ms`);
      assert.equal((await sh(m.vm, "pgrep -x hello; true")).trim(), "", "the program was killed");
    } finally {
      await restore();
    }
  });

  test("Check 02 rejects SEED's mysh64.s (zeros, and it runs a shell), and a missing or broken myenv64.s", async () => {
    try {
      let r = await runCheck(m, "02");
      assert.equal(r.passed, false);
      assert.match(r.hint, /mysh64\.s still has \d+ zero byte/);
      assert.match(r.hint, /myenv64\.s is missing/);
      // A myenv64.s that does not assemble.
      await put("myenv64.s", "this is not assembly\n");
      r = await runCheck(m, "02");
      assert.equal(r.passed, false);
      assert.match(r.hint, /as cannot assemble myenv64\.s/);
      // A zero-free myenv64.s and a zero-free mysh64.s that do nothing useful.
      await put("myenv64.s", EXIT_QUICK);
      await put("mysh64.s", EXIT_QUICK);
      r = await runCheck(m, "02");
      assert.equal(r.passed, false);
      assert.match(r.hint, /mysh64\.s has no zero byte, but when it runs/);
      assert.match(r.hint, /myenv64\.s has no zero byte, but when it runs/);
      // A program placed outside .text, with a nop left in .text, is rejected before it is run.
      await put("mysh64.s", IN_DATA);
      await put("myenv64.s", IN_DATA);
      r = await runCheck(m, "02");
      assert.equal(r.passed, false);
      assert.match(r.hint, /mysh64\.s puts something in a section other than \.text \(\.data\)/);
      assert.match(r.hint, /myenv64\.s puts something in a section other than \.text/);
      await noTemp();
    } finally {
      await restore();
    }
  });

  test("Check 03 rejects SEED's another_sh64.s (it runs a shell, not the command) and a program that never ends, within the time limit", async () => {
    try {
      let r = await runCheck(m, "03");
      assert.equal(r.passed, false);
      assert.match(r.hint, /another_sh64\.s has no zero byte, but when it runs/);
      await put("another_sh64.s", SPIN);
      r = await runCheck(m, "03");
      assert.equal(r.passed, false);
      assert.match(r.hint, /has no zero byte, but when it runs/);
      console.log(`check 03 on a program that never ends: ${Math.round(r.ms)} ms`);
      assert.ok(r.ms < 20_000, `took ${r.ms} ms`);
      assert.equal((await sh(m.vm, "pgrep -x another_sh64; true")).trim(), "", "the program was killed");
      await put("another_sh64.s", "this is not assembly\n");
      r = await runCheck(m, "03");
      assert.equal(r.passed, false);
      await put("another_sh64.s", IN_DATA);
      r = await runCheck(m, "03");
      assert.equal(r.passed, false);
      assert.match(r.hint, /another_sh64\.s puts something in a section other than \.text \(\.data\)/);
      await put("another_sh64.s", "this is not assembly\n");
      r = await runCheck(m, "03");
      assert.match(r.hint, /as cannot assemble/);
      await noTemp();
    } finally {
      await restore();
    }
  });

  test("the listing test needs the run's own file name: fixed fake lines fail, a real ls -la passes", async () => {
    const script = String.raw`. /opt/seed/lab/lib/shellcode-check.sh
# A program that prints fixed lines that look like a listing, with a made-up file name.
cat >"$d/fake" <<'EOS'
#!/bin/sh
echo hello
echo 'total 8'
echo 'drwxr-xr-x 2 seed seed 4096 Jan  1 00:00 .'
echo '-rw-r--r-- 1 seed seed 0 Jan  1 00:00 seedchk-0123456789abcdef'
EOS
printf '#!/bin/sh\necho hello\nls -la\n' >"$d/real"
chmod 755 "$d/fake" "$d/real"
chown seed:seed "$d/fake" "$d/real"
runout fake; if has_command_output; then echo FAKE-PASSED; else echo fake-rejected; fi
runout real; if has_command_output; then echo real-passed; else echo REAL-REJECTED; fi
`;
    const r = await run(m.vm, "bash -s", { user: "root", input: new TextEncoder().encode(script) });
    assert.match(r.stdout, /^fake-rejected$/m, r.stdout + r.stderr);
    assert.match(r.stdout, /^real-passed$/m, r.stdout + r.stderr);
  });

  test("Check 02 and 03 run the program as seed, not root", async () => {
    // A zero-free program that exits with the status of getuid() cannot be told apart by output, so ask the Check's own helper.
    const r = await run(m.vm, "bash -c '. /opt/seed/lab/lib/shellcode-check.sh; as_seed 5 id -u'", { user: "root" });
    assert.equal(r.stdout.trim(), (await sh(m.vm, "id -u", { user: "seed" })).trim());
  });
});
