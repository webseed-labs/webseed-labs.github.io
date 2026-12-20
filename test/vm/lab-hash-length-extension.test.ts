import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { startLab, runCheck, type LabVm } from "../../src/vm/lab.ts";

const enc = (s: string) => new TextEncoder().encode(s);
const sha256 = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");
const APP = "/home/seed/lab/image_flask/app";

describe("Hash Length Extension lab", { timeout: 900_000 }, () => {
  let m: LabVm;
  let uid = "";
  let key = "";
  /** The page the server returns for a raw path and query, fetched with curl. */
  const get = (pathAndQuery: string) =>
    sh(m.vm, `curl -s --max-time 20 'http://www.seedlab-hashlen.com${pathAndQuery}'`, { user: "seed", timeoutMs: 60_000 });

  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "hash-length-extension")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
    [uid, key] = (await sh(m.vm, `head -n1 ${APP}/LabHome/key.txt`, { user: "seed" })).trim().split(":");
  });
  after(async () => {
    await m?.close();
  });

  test("the student's files are there, and the server's name is in /etc/hosts", async () => {
    const out = await sh(m.vm, `cd ${APP} && find . -type f | sort`, { user: "seed" });
    assert.equal(out, "./LabHome/key.txt\n./LabHome/secret.txt\n./www/__init__.py\n./www/config.py\n./www/lab.py\n./www/templates/index.html\n");
    assert.match(await sh(m.vm, "getent hosts www.seedlab-hashlen.com", { user: "seed" }), /^10\.9\.0\.80\s+www\.seedlab-hashlen\.com/);
    assert.match(await sh(m.vm, `ls -l ${APP}/www/lab.py`, { user: "seed" }), /seed seed/);
  });

  test("the server answers Task 1's request with a correct MAC, and refuses a wrong one", async () => {
    const msg = `myname=Tester&uid=${uid}&lstcmd=1`;
    const ok = await get(`/?${msg}&mac=${sha256(`${key}:${msg}`)}`);
    assert.match(ok, /Yes, your MAC is valid/);
    assert.match(ok, /<li>key\.txt<\/li>/);
    const bad = await get(`/?${msg}&mac=${sha256(`${key}x:${msg}`)}`);
    assert.match(bad, /Sorry, your MAC is not valid/);
    const dl = `${msg}&download=secret.txt`;
    const got = await get(`/?${dl}&mac=${sha256(`${key}:${dl}`)}`);
    assert.match(got, /Yes, your MAC is valid/);
    assert.match(got, /File Content/);
  });

  test("the server takes raw %80 and %00 bytes in the query, and logs them", async () => {
    // Not a length extension: a MAC the key holder makes over the bytes 80 00 00 00.
    const msg = `myname=Tester&uid=${uid}&lstcmd=1`;
    const raw = Buffer.from([0x80, 0, 0, 0]);
    const percent = "%80%00%00%00";
    // The server's own view of the message: lstcmd's value is the unquoted bytes.
    const mac = sha256(Buffer.concat([Buffer.from(`${key}:${msg}`), raw, Buffer.from("&download=none")]));
    const out = await get(`/?${msg}${percent}&download=none&mac=${mac}`);
    assert.match(out, /Yes, your MAC is valid/);
    const log = await sh(m.vm, "tail -n1 /var/log/seed/hashlen-requests.log");
    assert.match(log, /^200\t0\t.*%80%00%00/);
  });

  test("length_ext.c from the task page builds with OpenSSL 3.5 and gives the MAC of the padded message plus the extra text", async () => {
    const task = m.lab.files.find((f) => f.path === "tasks/03-length-extension.md");
    assert.ok(task);
    const code = /```c\n([\s\S]*?)```/.exec(new TextDecoder().decode(task.data))?.[1];
    assert.ok(code, "the C program is on the task page");
    await sh(m.vm, "cat > /tmp/length_ext.c", { user: "seed", input: enc(code) });
    await sh(m.vm, "cd /tmp && gcc length_ext.c -o length_ext -lcrypto 2>&1", { user: "seed", timeoutMs: 120_000 });
    const out = (await sh(m.vm, "/tmp/length_ext", { user: "seed" })).trim();
    // The handout's example: "This is a test message", padded, then "Extra message".
    const padded = Buffer.concat([Buffer.from("This is a test message"), Buffer.from([0x80]), Buffer.alloc(33), Buffer.from([0, 0, 0, 0, 0, 0, 0, 0xb0]), Buffer.from("Extra message")]);
    assert.equal(out, sha256(padded));
  });

  test("Check 03 fails after benign requests, and after padding with a wrong MAC", async () => {
    const msg = `myname=Tester&uid=${uid}&lstcmd=1&download=secret.txt`;
    assert.match(await get(`/?${msg}&mac=${sha256(`${key}:${msg}`)}`), /Yes, your MAC is valid/);
    let r = await runCheck(m, "03");
    assert.equal(r.passed, false, r.hint);
    assert.ok(r.hint.length > 0 && r.hint.split("\n").length <= 20);
    // Padding and download=secret.txt, but a wrong MAC: the secret is not returned.
    const bad = await get(`/?myname=Tester&uid=${uid}&lstcmd=1%80%00%00%00&download=secret.txt&mac=${"0".repeat(64)}`);
    assert.match(bad, /not valid/);
    r = await runCheck(m, "03");
    assert.equal(r.passed, false, r.hint);
    assert.match(r.hint, /did not send secret\.txt back/);
    // The server echoes a uid it does not know, so a uid holding the secret's text puts it in the reply.
    // With a wrong MAC that must not count as secret.txt having been sent.
    const q = (await sh(m.vm, `python3 -c 'import sys,urllib.parse as u;print(u.quote(open(sys.argv[1]).read().strip()))' ${APP}/LabHome/secret.txt`, { user: "seed" })).trim();
    const echo = await get(`/?myname=Tester&uid=${q}%80&lstcmd=1%80%00%00%00&download=secret.txt&mac=${"0".repeat(64)}`);
    assert.match(echo, /No key found for this user/);
    r = await runCheck(m, "03");
    assert.equal(r.passed, false, r.hint);
  });

  test("students cannot write to the request log", async () => {
    const r = await run(m.vm, "echo '200\t1\tdownload=secret.txt&x=%80' >> /var/log/seed/hashlen-requests.log", { user: "seed" });
    assert.notEqual(r.exitCode, 0);
    const r2 = await run(m.vm, "cat /var/log/seed/hashlen-requests.log", { user: "seed" });
    assert.notEqual(r2.exitCode, 0);
    assert.equal((await runCheck(m, "03")).passed, false);
  });

  test("Check 04 fails with the unchanged lab.py", async () => {
    const r = await runCheck(m, "04");
    assert.equal(r.passed, false);
    assert.match(r.hint, /still accepts/);
    assert.ok(r.hint.split("\n").length <= 20);
  });

  test("restart-server runs the edited lab.py, and keeps one server", async () => {
    assert.match(await get("/ping"), /Not Found/);
    await sh(m.vm, `printf '\\n@bp.route("/ping")\\ndef ping():\\n    return "pong"\\n' >> ${APP}/www/lab.py`, { user: "seed" });
    const t = Date.now();
    const out = await sh(m.vm, "sudo restart-server", { user: "seed", timeoutMs: 60_000 });
    const ms = Date.now() - t;
    assert.match(out, /The server is running/);
    assert.ok(ms < 5000, `restart-server took ${ms} ms`);
    assert.equal((await get("/ping")).trim(), "pong");
    assert.equal((await run(m.vm, "pgrep -fc hashlen-server.py")).stdout.trim(), "1");
    const again = await run(m.vm, "bash /opt/seed/lab/setup.sh && pgrep -fc hashlen-server.py", { timeoutMs: 60_000 });
    assert.equal(again.stdout.trim(), "1", again.stdout + again.stderr);
    // Still the same request log, and Check 04 still fails on the weak MAC.
    assert.equal((await runCheck(m, "04")).passed, false);
  });

  test("restart-server shows the error when lab.py is broken, and recovers when it is fixed", async () => {
    await sh(m.vm, `cp ${APP}/www/lab.py /tmp/lab.py.good && printf '\\ndef broken(:\\n' >> ${APP}/www/lab.py`, { user: "seed" });
    const r = await run(m.vm, "sudo restart-server", { user: "seed", timeoutMs: 60_000 });
    assert.notEqual(r.exitCode, 0);
    assert.match(r.stderr, /SyntaxError/);
    await sh(m.vm, `cp /tmp/lab.py.good ${APP}/www/lab.py`, { user: "seed" });
    await sh(m.vm, "sudo restart-server", { user: "seed", timeoutMs: 60_000 });
    assert.equal((await get("/ping")).trim(), "pong");
  });

  test("restart-server also starts a server that was killed", async () => {
    await sh(m.vm, "pkill -9 -f hashlen-server.py");
    await sh(m.vm, "sudo restart-server", { user: "seed", timeoutMs: 60_000 });
    assert.match(await get("/hello"), /Hello, World!/);
  });
});
