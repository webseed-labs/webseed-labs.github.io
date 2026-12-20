import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { startLab, runCheck, type LabVm } from "../../src/vm/lab.ts";

const enc = (s: string) => new TextEncoder().encode(s);

describe("RSA lab", { timeout: 900_000 }, () => {
  let m: LabVm;
  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "rsa")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  test("the student's files are there, and bn_sample builds with the Makefile and runs", async () => {
    assert.equal(await sh(m.vm, "cd ~/lab && ls", { user: "seed" }), "Makefile\nbn_sample.c\n");
    await sh(m.vm, "cd ~/lab && make 2>&1", { user: "seed", timeoutMs: 120_000 });
    const out = await sh(m.vm, "cd ~/lab && ./bn_sample", { user: "seed", timeoutMs: 120_000 });
    assert.match(out, /^a \* b = {2}[0-9A-F]+\na\^c mod n = {2}[0-9A-F]+\n$/);
  });

  test("www.example.org gives two certificates, and the chain verifies against the root", async () => {
    assert.match(await sh(m.vm, "getent hosts www.example.org", { user: "seed" }), /^10\.9\.0\.80\s+www\.example\.org/);
    const out = await sh(m.vm, "openssl s_client -connect www.example.org:443 -showcerts </dev/null 2>&1", { user: "seed", timeoutMs: 60_000 });
    assert.equal((out.match(/-----BEGIN CERTIFICATE-----/g) ?? []).length, 2, "the server certificate and the intermediate");
    assert.match(out, / 0 s:.*CN\s*=\s*www\.example\.org/);
    assert.match(out, /Verification: OK|Verify return code: 0 \(ok\)/);
    const files = "cd /tmp && openssl s_client -connect www.example.org:443 -showcerts </dev/null 2>/dev/null";
    await sh(m.vm, [
      files + " | awk '/BEGIN CERT/{n++} n==1{print > \"c0.pem\"} n==2{print > \"c1.pem\"}'",
      "openssl verify -CAfile /opt/seed/run/rsa/root.crt -untrusted c1.pem c0.pem | grep -F 'c0.pem: OK'",
      "openssl x509 -in c0.pem -noout -text | grep -F 'Signature Algorithm: sha256WithRSAEncryption'",
      "openssl x509 -in c1.pem -noout -text | grep -F 'Public-Key: (2048 bit)'",
      "openssl x509 -in c0.pem -noout -text | grep -F 'Public-Key: (2048 bit)'",
      "openssl x509 -in c0.pem -noout -checkend $((3600*24*3600)) | grep -F 'Certificate will not expire'",
      "openssl asn1parse -i -in c0.pem -strparse 4 -out c0_body.bin -noout && sha256sum c0_body.bin",
    ].join(" && "), { user: "seed" });
  });

  test("only the server key is kept, and it is private", async () => {
    const out = await sh(m.vm, "ls /opt/seed/run/rsa; stat -c '%a' /opt/seed/run/rsa/server.key", { user: "seed" });
    assert.equal(out.trim().split("\n").at(-1), "600");
    assert.doesNotMatch(out, /root\.key|inter\.key/);
  });

  test("setup.sh again keeps one server", async () => {
    const r = await run(m.vm, "bash /opt/seed/lab/setup.sh && pgrep -fc 'openssl s_server'", { timeoutMs: 60_000 });
    assert.equal(r.stdout.trim(), "1", r.stdout + r.stderr);
  });

  test("Checks 01 to 04 reject a missing file, an empty file, a wrong value and a wrong format", async () => {
    for (const [id, n] of [["01", 1], ["02", 2], ["03", 3], ["04", 4]] as const) {
      const f = `~/lab/task${n}.txt`;
      const cases: Record<string, string | null> = {
        "no file": null,
        "an empty file": "",
        "a wrong hex value": "1234567890abcdef1234567890abcdef\n",
        "a wrong text": "A top secret!\n",
        "the wrong format": "not a number, nor the answer\n",
        "a huge file": "ab".repeat(4000),
      };
      for (const [name, content] of Object.entries(cases)) {
        await sh(m.vm, `rm -f ${f}`, { user: "seed" });
        if (content !== null) await sh(m.vm, `cat > ${f}`, { user: "seed", input: enc(content) });
        const r = await runCheck(m, id);
        assert.equal(r.passed, false, `check ${id} with ${name}: ${r.hint}`);
        assert.ok(r.hint.length > 0 && r.hint.split("\n").length <= 20, `check ${id} hint with ${name}`);
      }
      await sh(m.vm, `rm -f ${f}`, { user: "seed" });
    }
  });

  test("Check 03 says so when the file holds a number instead of text", async () => {
    await sh(m.vm, "cat > ~/lab/task3.txt", { user: "seed", input: enc("4120746f702073656372657421\n") });
    const r = await runCheck(m, "03");
    assert.equal(r.passed, false);
    assert.match(r.hint, /as text/);
  });
});
