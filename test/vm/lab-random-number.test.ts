import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { startLab, runCheck, type LabVm } from "../../src/vm/lab.ts";

const enc = (s: string) => new TextEncoder().encode(s);

describe("Pseudo Random Number Generation lab", { timeout: 900_000 }, () => {
  let m: LabVm;
  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "random-number")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  test("the student's files are there, and both listings build without warnings", async () => {
    assert.equal(await sh(m.vm, "cd ~/lab && ls", { user: "seed" }), "Makefile\nkeygen.c\nurandom.c\n");
    const out = await sh(m.vm, "cd ~/lab && make 2>&1", { user: "seed", timeoutMs: 120_000 });
    assert.doesNotMatch(out, /warning|error/);
    const a = (await sh(m.vm, "cd ~/lab && ./keygen", { user: "seed" })).trim().split("\n");
    assert.match(a[0], /^\d{10}$/);
    assert.match(a[1], /^[0-9a-f]{32}$/);
    // The key follows from the second: the program run again in the same second gives the same key.
    const b = (await sh(m.vm, "cd ~/lab && s=$(date +%s); ./keygen; ./keygen; echo $s", { user: "seed" })).trim().split("\n");
    if (b[0] === b[2]) assert.equal(b[1], b[3]);
    assert.equal(await sh(m.vm, "cd ~/lab && ./urandom; echo $?", { user: "seed" }), "0\n");
  });

  test("the machine's zone is New York, with no TZ variable to override it", async () => {
    assert.equal((await sh(m.vm, "readlink /etc/localtime; cat /etc/timezone")).trim(), "/usr/share/zoneinfo/America/New_York\nAmerica/New_York");
    const out = await sh(m.vm, 'bash -lc \'echo "TZ=[$TZ]"; date -d "2018-04-15 15:00:00" +%s\'', { user: "seed" });
    assert.equal(out, "TZ=[]\n1523818800\n");
  });

  test("a terminal's login shell prints the handout's number", async () => {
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
    await pty.write('echo "TZ=[$TZ]"; date -d "2018-04-15 15:00:00" +%s\n');
    await waitFor(/\n1523818800\r?\n/);
    assert.match(text, /TZ=\[\]/);
    await pty.write("exit\n");
    await pump;
  });

  test("the zone stays after setup.sh runs again", async () => {
    const r = await run(m.vm, "bash /opt/seed/lab/setup.sh && date -d '2018-04-15 15:00:00' +%s", { timeoutMs: 60_000 });
    assert.equal(r.stdout.trim(), "1523818800", r.stdout + r.stderr);
  });

  test("/dev/urandom gives data that ent rates as random, and /dev/random does not block", async () => {
    const out = await sh(m.vm, "cd /tmp && head -c 1M /dev/urandom > output.bin && ent output.bin", { user: "seed", timeoutMs: 120_000 });
    const bits = Number(/Entropy = ([0-9.]+) bits per byte/.exec(out)?.[1]);
    assert.ok(bits > 7.99, out);
    assert.equal((await sh(m.vm, "head -c 4096 /dev/random | wc -c", { user: "seed" })).trim(), "4096");
    assert.equal((await sh(m.vm, "cat /proc/sys/kernel/random/entropy_avail", { user: "seed" })).trim(), "256");
  });

  test("Check 02 rejects a missing file, an empty file, wrong keys and a huge file", async () => {
    const f = "~/lab/key.txt";
    const cases: Record<string, string | null> = {
      "no file": null,
      "an empty file": "",
      "a wrong key": "00112233445566778899aabbccddeeff\n",
      "a key from a different second": "eeb944e465b5102f0f2d3f158f2c4de3\n",
      "not hex": "not a key\n",
      "a huge file": "ab".repeat(4000),
    };
    for (const [name, content] of Object.entries(cases)) {
      await sh(m.vm, `rm -f ${f}`, { user: "seed" });
      if (content !== null) await sh(m.vm, `cat > ${f}`, { user: "seed", input: enc(content) });
      const r = await runCheck(m, "02");
      assert.equal(r.passed, false, `check 02 with ${name}: ${r.hint}`);
      assert.ok(r.hint.length > 0 && r.hint.split("\n").length <= 20, `check 02 hint with ${name}`);
    }
    await sh(m.vm, `rm -f ${f}; ln -s /etc/hostname ${f}`, { user: "seed" });
    const link = await runCheck(m, "02");
    assert.equal(link.passed, false);
    assert.match(link.hint, /symbolic link/);
    await sh(m.vm, `rm -f ${f}`, { user: "seed" });
  });
});
