import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { startLab, runCheck, type LabVm } from "../../src/vm/lab.ts";

const SITES = [
  ["www.example.com", "10.8.0.11"],
  ["www.example.org", "10.8.0.12"],
  ["www.example.net", "10.8.0.13"],
];

describe("TLS lab", { timeout: 900_000 }, () => {
  let m: LabVm;
  const ALL = ["01", "02", "03"];
  const checks = async (ids: string[], why: string) => {
    for (const id of ids) {
      const r = await runCheck(m, id);
      assert.equal(r.passed, false, `check ${id} ${why}: ${r.hint}`);
      assert.ok(r.hint.length > 0 && r.hint.split("\n").length <= 20, `check ${id} hint ${why}`);
    }
  };
  /** Runs handshake.py in `client`, answering its two prompts. */
  const handshake = (name: string, extra = "") =>
    run(m.vm, `cd /home/seed/lab/volumes && printf '\\n\\n' | ip netns exec client timeout 60 python3 handshake.py ${name} ${extra}`, { timeoutMs: 90_000 });

  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "tls")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  test("the student's files are there, and the machines and sites have their addresses", async () => {
    const files = await sh(m.vm, "cd ~/lab && find . -type f | sort", { user: "seed" });
    assert.equal(files, "./volumes/README.txt\n./volumes/client-certs/README.md\n./volumes/handshake.py\n./volumes/server-certs/README.md\n./volumes/server.py\n");
    for (const [host, addr] of [["client", "10.9.0.5"], ["server", "10.9.0.43"], ["proxy", "10.9.0.143"]]) {
      assert.match(await sh(m.vm, `ip netns exec ${host} ip -4 -o addr show eth0`), new RegExp(`inet ${addr.replace(/\./g, "\\.")}/24`));
      assert.match(await sh(m.vm, `ip netns exec ${host} ip route show default`), /via 10\.9\.0\.1/);
    }
    for (const [name, addr] of SITES) {
      assert.match(await sh(m.vm, `getent hosts ${name}`, { user: "seed" }), new RegExp(`^${addr.replace(/\./g, "\\.")}\\s+${name}`));
    }
  });

  test("server.py is the handout's listing (port 443, server.crt)", async () => {
    const src = await sh(m.vm, "cat ~/lab/volumes/server.py", { user: "seed" });
    assert.match(src, /sock\.bind\(\('0\.0\.0\.0', 443\)\)/);
    assert.match(src, /server-certs\/server\.crt/);
    assert.match(src, /server-certs\/server\.key/);
    assert.match(src, /WebSeed:/);
  });

  test("/etc/ssl/certs holds both roots, and the stand-in sites verify against it", async () => {
    assert.match(await sh(m.vm, "ls /etc/ssl/certs"), /example-root-one\.pem[\s\S]*example-root-two\.pem/);
    for (const [name, addr] of SITES) {
      const out = await sh(m.vm, `openssl s_client -connect ${addr}:443 -servername ${name} -CApath /etc/ssl/certs -verify_hostname ${name} -verify_return_error </dev/null 2>&1`, { timeoutMs: 60_000 });
      assert.match(out, /Verification: OK|Verify return code: 0 \(ok\)/, name);
    }
    const a = await sh(m.vm, "openssl s_client -connect 10.8.0.11:443 </dev/null 2>/dev/null | openssl x509 -noout -issuer", { timeoutMs: 60_000 });
    const b = await sh(m.vm, "openssl s_client -connect 10.8.0.12:443 </dev/null 2>/dev/null | openssl x509 -noout -issuer", { timeoutMs: 60_000 });
    assert.notEqual(a, b, "the sites must have different issuers");
  });

  test("handshake.py completes from client against both sites, and the hostname check holds", async () => {
    for (const [name] of SITES.slice(0, 2)) {
      const r = await handshake(name);
      assert.equal(r.exitCode, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /Cipher used/);
      assert.match(r.stdout, new RegExp(`'subjectAltName': .*${name}`));
    }
    await sh(m.vm, "echo '10.8.0.11   www.example2020.com' >> /etc/hosts");
    const bad = await handshake("www.example2020.com");
    assert.notEqual(bad.exitCode, 0);
    assert.match(bad.stdout + bad.stderr, /Hostname mismatch|CERTIFICATE_VERIFY_FAILED/);
    await sh(m.vm, "grep -v www.example2020.com /etc/hosts > /tmp/h; cat /tmp/h > /etc/hosts");
  });

  test("Task 1.d: the sites answer an HTTP request, and www.example.net has a login form", async () => {
    const png = await sh(m.vm, "curl -s --max-time 20 https://www.example.com/logo.png | head -c 4 | od -An -tx1", { user: "seed", timeoutMs: 60_000 });
    assert.match(png, /89 50 4e 47/);
    const form = await sh(m.vm, "curl -s --max-time 20 https://www.example.net/", { user: "seed", timeoutMs: 60_000 });
    assert.match(form, /name="username"[\s\S]*name="password"/);
    const login = await sh(m.vm, "curl -s --max-time 20 --data 'username=dummy&password=dummy' https://www.example.net/login", { user: "seed", timeoutMs: 60_000 });
    assert.match(login, /Welcome, dummy/);
  });

  test("the proxy has its own name table and reaches the real sites", async () => {
    const edit = (from: string, to: string) => sh(m.vm, `sed 's/^${from} www.example.com/${to} www.example.com/' /etc/hosts > /tmp/h && cat /tmp/h > /etc/hosts`);
    // A shell in the proxy that was open before the edit keeps its own table, and sed -i cannot replace /etc/hosts.
    const early = run(m.vm, "ip netns exec proxy bash -c 'sleep 6; getent hosts www.example.com'");
    const rename = await run(m.vm, "sed -i 's/^10.8.0.11/10.7.7.7/' /etc/hosts");
    assert.notEqual(rename.exitCode, 0);
    assert.match(rename.stderr, /busy/i);
    await edit("10.8.0.11", "10.9.0.143");
    try {
      assert.match(await sh(m.vm, "getent hosts www.example.com"), /^10\.9\.0\.143\s/);
      assert.match(await sh(m.vm, "ip netns exec proxy getent hosts www.example.com"), /^10\.8\.0\.11\s/);
      assert.match(await sh(m.vm, "ip netns exec client getent hosts www.example.com"), /^10\.9\.0\.143\s/);
    } finally {
      await edit("10.9.0.143", "10.8.0.11");
    }
    assert.match((await early).stdout, /^10\.8\.0\.11\s/);
    const out = await sh(m.vm, "ip netns exec proxy curl -s --max-time 20 https://www.example.org/", { timeoutMs: 60_000 });
    assert.match(out, /Example Domain \(org\)/);
  });

  test("every Check fails on a fresh lab, with a hint", async () => {
    await checks(ALL, "on a fresh lab");
  });

  test("check 01 rejects a client-certs folder with only one of the two roots", async () => {
    await sh(m.vm, "cd ~/lab/volumes/client-certs && cp /etc/ssl/certs/example-root-one.pem one.crt && ln -s one.crt $(openssl x509 -noout -subject_hash -in one.crt).0", { user: "seed" });
    try {
      const r = await runCheck(m, "01");
      assert.equal(r.passed, false);
      assert.match(r.hint, /www\.example\.org/);
    } finally {
      await sh(m.vm, "cd ~/lab/volumes/client-certs && rm -f *.0 one.crt", { user: "seed" });
    }
  });

  test("checks 02 and 03 ignore the stand-in sites' CAs, and a server with the wrong certificate fails 02", async () => {
    // A copy of a stand-in root under ~/lab is not "your own CA"; a server on the server host with a stand-in certificate does not verify against a CA of the student's.
    await sh(m.vm, "cp /etc/ssl/certs/example-root-one.pem ~seed/lab/volumes/client-certs/one.crt; chown seed:seed ~seed/lab/volumes/client-certs/one.crt");
    try {
      assert.equal((await runCheck(m, "02")).passed, false);
      assert.equal((await runCheck(m, "03")).passed, false);
      await sh(m.vm, "cd /tmp && openssl req -x509 -newkey rsa:2048 -nodes -keyout dummy-ca.key -out ~seed/lab/dummy-ca.crt -subj /CN=Dummy -days 5 2>/dev/null; chown seed:seed ~seed/lab/dummy-ca.crt");
      await sh(m.vm, `cd /tmp && (ip netns exec server setsid openssl s_server -accept 443 -cert /srv/tls-sites/com.crt -key /srv/tls-sites/com.key -www >/dev/null 2>&1 &) ; sleep 2`);
      const r = await runCheck(m, "02");
      assert.equal(r.passed, false, r.hint);
    } finally {
      await sh(m.vm, "pkill -f '[o]penssl s_server -accept 443' || true; rm -f ~seed/lab/dummy-ca.crt ~seed/lab/volumes/client-certs/one.crt");
    }
  });

  test("checks 02 and 03 fail within their time when the CA folder holds copies of the system's roots", async () => {
    await sh(m.vm, "cp -L /etc/ssl/certs/*.pem ~seed/lab/volumes/client-certs/ 2>/dev/null; chown -R seed:seed ~seed/lab/volumes/client-certs");
    try {
      for (const id of ["02", "03"]) {
        const t0 = Date.now();
        const r = await runCheck(m, id);
        assert.equal(r.passed, false, r.hint);
        assert.match(r.hint, /no CA certificate of your own/, `check ${id}: ${r.hint}`);
        assert.ok(Date.now() - t0 < 30_000, `check ${id} took ${Date.now() - t0} ms`);
      }
    } finally {
      await sh(m.vm, "cd ~seed/lab/volumes/client-certs && find . -name '*.pem' -delete");
    }
  });

  test("memory and processes with every host and site up", async () => {
    const free = await sh(m.vm, "free -m | sed -n 2p");
    const rss = await sh(m.vm, "ps -C python3 -o rss=,args=");
    console.log(`free -m (total used free shared buff/cache available): ${free.trim()}\npython3: ${rss.trim()}`);
    const avail = Number(free.trim().split(/\s+/)[6]);
    assert.ok(avail > 150, `only ${avail} MiB available`);
  });

  test("setup.sh again keeps the sites running and the student's edits", async () => {
    await sh(m.vm, "echo '10.8.0.11   www.example2020.com' >> /etc/hosts; echo '# mine' >> /etc/netns/proxy/hosts");
    const before = (await sh(m.vm, "pgrep -f sites.py")).trim();
    const r = await run(m.vm, "bash /opt/seed/lab/setup.sh", { timeoutMs: 60_000 });
    assert.equal(r.exitCode, 0, r.stdout + r.stderr);
    assert.equal((await sh(m.vm, "pgrep -f sites.py")).trim(), before);
    assert.equal((await sh(m.vm, "grep -c 'www.example2020.com' /etc/hosts; grep -c '# mine' /etc/netns/proxy/hosts; grep -c 'www.example.com' /etc/hosts")).trim(), "1\n1\n1");
  });
});
