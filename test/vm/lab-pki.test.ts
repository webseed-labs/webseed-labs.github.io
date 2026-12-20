import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { startLab, runCheck, type LabVm } from "../../src/vm/lab.ts";

/** Starts Apache the way a student does, in a terminal, and types the passphrase. */
const START = (pass: string) => `(sleep 3; echo '${pass}') | script -qec 'service apache2 start' /dev/null`;
const MODEL = "/certs/modelCA.crt";

describe("PKI lab", { timeout: 900_000 }, () => {
  let m: LabVm;
  const checks = async (ids: string[], why: string) => {
    for (const id of ids) {
      const r = await runCheck(m, id);
      assert.equal(r.passed, false, `check ${id} ${why}: ${r.hint}`);
      assert.ok(r.hint.length > 0 && r.hint.split("\n").length <= 20, `check ${id} hint ${why}`);
    }
  };
  const ALL = ["01", "02", "03", "04", "06"];

  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "pki")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  test("the student's files are there, and the server's name is in /etc/hosts", async () => {
    assert.equal(await sh(m.vm, "cd ~/lab && find . -type f | sort", { user: "seed" }), "./volumes/README.md\n./volumes/bank32_apache_ssl.conf\n");
    assert.match(await sh(m.vm, "getent hosts www.bank32.com", { user: "seed" }), /^10\.9\.0\.80\s+www\.bank32\.com/);
    assert.match(await sh(m.vm, "ip -4 addr show seed0"), /inet 10\.9\.0\.80\/24/);
    assert.match(await sh(m.vm, "ls -l ~/lab/volumes/bank32_apache_ssl.conf", { user: "seed" }), /seed seed/);
  });

  test("Apache is installed as SEED's Dockerfile does, and is not running yet", async () => {
    assert.equal((await sh(m.vm, "stat -c '%a %U' /certs/bank32.key /certs/bank32.crt /var/www/bank32/index.html")).trim(), "400 root\n644 root\n644 root");
    assert.match(await sh(m.vm, "ls /etc/apache2/sites-enabled /etc/apache2/mods-enabled"), /ssl\.load[\s\S]*bank32_apache_ssl\.conf/);
    assert.equal((await sh(m.vm, "cmp /etc/apache2/sites-available/bank32_apache_ssl.conf /home/seed/lab/volumes/bank32_apache_ssl.conf && echo same")).trim(), "same");
    const r = await run(m.vm, "pgrep -c apache2");
    assert.equal(r.stdout.trim(), "0");
  });

  test("every Check fails on a fresh lab, with a hint", async () => {
    await checks(ALL, "on a fresh lab");
  });

  test("a wrong passphrase stops Apache, and the right one starts it", async () => {
    const bad = await run(m.vm, START("wrong"), { timeoutMs: 60_000 });
    assert.match(bad.stdout, /Enter passphrase/);
    assert.equal((await run(m.vm, "pgrep -c apache2")).stdout.trim(), "0");
    await sh(m.vm, START("dees"), { timeoutMs: 60_000 });
    assert.ok(Number((await run(m.vm, "pgrep -c apache2")).stdout.trim()) >= 1);
  });

  test("ModelCA's certificate gets the green page from https://www.bank32.com, and port 80 gives the red one", async () => {
    const page = await sh(m.vm, `curl -s --max-time 20 --cacert ${MODEL} https://www.bank32.com`, { user: "seed" });
    assert.match(page, /background-color: green/);
    assert.match(await sh(m.vm, "curl -s --max-time 20 http://www.bank32.com", { user: "seed" }), /background-color: red/);
    const noCa = await run(m.vm, "curl -s --max-time 20 https://www.bank32.com", { user: "seed" });
    assert.notEqual(noCa.exitCode, 0, "curl without ModelCA must refuse the certificate");
    for (const alias of ["www.bank32A.com", "www.bank32B.com"]) {
      const out = await sh(m.vm, `openssl s_client -connect 10.9.0.80:443 -servername ${alias} -CAfile ${MODEL} -verify_hostname ${alias} -verify_return_error </dev/null 2>&1`, { user: "seed", timeoutMs: 60_000 });
      assert.match(out, /Verification: OK|Verify return code: 0 \(ok\)/);
    }
  });

  test("Apache stays small", async () => {
    const kib = Number((await sh(m.vm, "ps -C apache2 -o rss= | awk '{s+=$1} END{print s}'")).trim());
    console.log(`apache2 resident: ${kib} KiB in ${(await sh(m.vm, "pgrep -c apache2")).trim()} processes`);
    assert.ok(kib < 100_000, `apache2 uses ${kib} KiB`);
  });

  test("setup.sh again keeps Apache running and keeps the student's edits to the site file", async () => {
    await sh(m.vm, "echo '# edited' >> /etc/apache2/sites-available/bank32_apache_ssl.conf");
    const r = await run(m.vm, "bash /opt/seed/lab/setup.sh && grep -c '^# edited' /etc/apache2/sites-available/bank32_apache_ssl.conf && pgrep -c apache2", { timeoutMs: 60_000 });
    assert.equal(r.exitCode, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /^1\n[1-9]/);
    await sh(m.vm, "sed -i '/^# edited/d' /etc/apache2/sites-available/bank32_apache_ssl.conf");
  });

  test("the Checks reject files that are not the student's own", async () => {
    const u = { user: "seed" } as const;
    await sh(m.vm, "mkdir -p ~/lab/work && cd ~/lab/work && rm -f *", u);
    // ModelCA's certificate as ca.crt, and its bank32 certificate as server.crt.
    await sh(m.vm, `cd ~/lab/work && cp ${MODEL} ca.crt && cp /certs/bank32.crt server.crt`, u);
    await checks(ALL, "with ModelCA's files");
    // Not self-signed, not a CA, not a certificate.
    await sh(m.vm, "cd ~/lab/work && cp /certs/bank32.crt ca.crt", u);
    await checks(["01", "03", "04", "06"], "with a certificate signed by another CA as ca.crt");
    await sh(m.vm, "cd ~/lab/work && echo 'not a certificate' > ca.crt && echo 'not a request' > server.csr", u);
    await checks(["01", "02", "03", "04", "06"], "with text files");
    // A self-signed certificate that is not a CA's.
    await sh(m.vm, "cd ~/lab/work && openssl req -x509 -newkey rsa:2048 -nodes -keyout /dev/null -out ca.crt -subj /CN=notaca -addext basicConstraints=CA:FALSE 2>/dev/null", u);
    await checks(["01", "03", "04", "06"], "with a self-signed certificate that is not a CA");
    // A request with two names.
    await sh(m.vm, "cd ~/lab/work && openssl req -newkey rsa:2048 -nodes -keyout /dev/null -out server.csr -subj /CN=a.example -addext 'subjectAltName=DNS:a.example,DNS:b.example' 2>/dev/null", u);
    await checks(["02"], "with a request that has two names");
    await sh(m.vm, "rm -rf ~/lab/work", u);
  });

  test("with a CA of the student's own, ModelCA's bank32 certificate still fails Checks 03, 04 and 06", async () => {
    const u = { user: "seed" } as const;
    await sh(m.vm, "mkdir -p ~/lab/work && cd ~/lab/work && rm -f *", u);
    // A throwaway CA, so ca.crt is not ModelCA's; the served and the filed server certificate are ModelCA's.
    await sh(m.vm, "cd ~/lab/work && openssl req -x509 -newkey rsa:2048 -nodes -keyout other.key -out ca.crt -subj /CN=other 2>/dev/null && cp /certs/bank32.crt server.crt", u);
    await checks(["03", "04", "06"], "with a certificate signed by ModelCA instead of the student's CA");
    await sh(m.vm, "rm -rf ~/lab/work", u);
  });

  test("a stopped Apache fails Checks 04 and 06 with a hint that says so", async () => {
    await sh(m.vm, "service apache2 stop");
    const u = { user: "seed" } as const;
    await sh(m.vm, "mkdir -p ~/lab/work && cd ~/lab/work && openssl req -x509 -newkey rsa:2048 -nodes -keyout other.key -out ca.crt -subj /CN=other 2>/dev/null && cp /certs/bank32.crt server.crt", u);
    for (const id of ["04", "06"]) {
      const r = await runCheck(m, id);
      assert.equal(r.passed, false);
      assert.match(r.hint, /Apache/);
    }
    await sh(m.vm, "rm -rf ~/lab/work", u);
  });
});
