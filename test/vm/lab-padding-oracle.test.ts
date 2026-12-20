import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { startLab, runCheck, type LabVm } from "../../src/vm/lab.ts";

const enc = (s: string) => new TextEncoder().encode(s);

// Talks to an oracle: reads its ciphertext line, sends the original, then the
// same with the last byte flipped (a dummy change, not an attack), each on its
// own connection when asked, and prints the replies.
const PROBE = `
import socket, sys
port = int(sys.argv[1]); n = int(sys.argv[2])
def connect():
    s = socket.create_connection(("10.9.0.80", port), timeout=20)
    f = s.makefile("rw", newline="\\n")
    return s, f, f.readline().strip()
s, f, ct = connect()
print("len", len(ct) // 2)
f.write(ct + "\\n"); f.flush()
print("orig", f.readline().strip())
s.close()
for _ in range(n):
    s, f, ct = connect()
    bad = ct[:-2] + "%02x" % (int(ct[-2:], 16) ^ 1)
    f.write(bad + "\\n"); f.flush()
    print("flip", f.readline().strip())
    s.close()
`;

describe("Padding Oracle lab", { timeout: 900_000 }, () => {
  let m: LabVm;
  const probe = async (port: number, n: number) => {
    const out = await sh(m.vm, `python3 /tmp/probe.py ${port} ${n}`, { user: "seed", timeoutMs: 120_000 });
    return out.trim().split("\n");
  };
  const writeAnswer = (text: string) => sh(m.vm, "cat > /home/seed/lab/level2.txt", { user: "seed", input: enc(text) });

  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "padding-oracle")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
    await sh(m.vm, "cat > /tmp/probe.py", { user: "seed", input: enc(PROBE) });
  });
  after(async () => {
    await m?.close();
  });

  test("the student's files are there", async () => {
    assert.equal(await sh(m.vm, "ls /home/seed/lab", { user: "seed" }), "manual_attack.py\n");
    assert.match(await sh(m.vm, "ls -l /home/seed/lab/manual_attack.py", { user: "seed" }), /^-rwxr-xr-x.* seed seed/);
  });

  test("Level 1 (port 5000) sends IV and two blocks, accepts the original, and rejects a changed last byte", async () => {
    const [len, orig, flip] = await probe(5000, 1);
    assert.equal(len, "len 48");
    assert.equal(orig, "orig Valid");
    assert.equal(flip, "flip Invalid");
  });

  test("Level 1 sends SEED's fixed IV first", async () => {
    const first = await sh(m.vm, "nc -w 2 10.9.0.80 5000 </dev/null | head -n1", { user: "seed" });
    assert.match(first.trim(), /^01020304050607080102030405060708[0-9a-f]{64}$/);
  });

  test("Level 2 (port 6000) sends a new key each time, accepts the original, and rejects changed last bytes", async () => {
    const lines = await probe(6000, 6);
    assert.match(lines[0], /^len (48|64|80|96)$/, "IV plus whole blocks, at least 32 bytes of plaintext");
    assert.equal(lines[1], "orig Valid");
    // The key is new on each connection, so a changed last byte makes valid padding about once in 256 tries.
    const flips = lines.slice(2);
    assert.equal(flips.length, 6);
    assert.ok(flips.filter((l) => l === "flip Invalid").length >= 5, flips.join(","));
    const a = await sh(m.vm, "nc -w 2 10.9.0.80 6000 </dev/null | head -n1", { user: "seed" });
    const b = await sh(m.vm, "nc -w 2 10.9.0.80 6000 </dev/null | head -n1", { user: "seed" });
    assert.notEqual(a, b);
  });

  test("students cannot read the Level 2 program or its folder", async () => {
    const r = await run(m.vm, "cat /opt/seed/run/oracle/padding_oracle_L2 >/dev/null", { user: "seed" });
    assert.notEqual(r.exitCode, 0);
  });

  test("Check 03 fails with no file, an empty file, a wrong sentence, a number, and a link", async () => {
    let r = await runCheck(m, "03");
    assert.equal(r.passed, false);
    assert.match(r.hint, /does not exist/);
    await writeAnswer("");
    r = await runCheck(m, "03");
    assert.equal(r.passed, false);
    assert.match(r.hint, /empty/);
    await writeAnswer("This is a top secret!\n");
    r = await runCheck(m, "03");
    assert.equal(r.passed, false);
    assert.ok(r.hint.length > 0 && r.hint.split("\n").length <= 20);
    await writeAnswer("0123456789abcdef0123456789abcdef");
    r = await runCheck(m, "03");
    assert.equal(r.passed, false);
    assert.match(r.hint, /hexadecimal/);
    await sh(m.vm, "rm -f /home/seed/lab/level2.txt && ln -s /etc/hostname /home/seed/lab/level2.txt", { user: "seed" });
    r = await runCheck(m, "03");
    assert.equal(r.passed, false);
    assert.match(r.hint, /symbolic link/);
  });

  test("setup.sh runs again, and one server stays", async () => {
    const again = await run(m.vm, "bash /opt/seed/lab/setup.sh && pgrep -fc '^./server'", { timeoutMs: 60_000 });
    assert.equal(again.stdout.trim(), "1", again.stdout + again.stderr);
    assert.equal((await probe(5000, 1))[1], "orig Valid");
  });
});
