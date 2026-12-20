import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { startLab, runCheck, type LabVm } from "../../src/vm/lab.ts";

describe("Shellshock Attack lab", { timeout: 900_000 }, () => {
  let m: LabVm;
  const ALL = ["03", "04", "05"];
  const rejects = async (ids: string[], why: string) => {
    for (const id of ids) {
      const r = await runCheck(m, id);
      assert.equal(r.passed, false, `check ${id} ${why}: ${r.hint}`);
      assert.ok(r.hint.length > 0 && r.hint.split("\n").length <= 20, `check ${id} hint ${why}`);
    }
  };

  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "shellshock")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  test("SEED's CGI programs are in ~/lab and in /usr/lib/cgi-bin, and the addresses and name exist", async () => {
    assert.equal(await sh(m.vm, "cd ~/lab && ls", { user: "seed" }), "getenv.cgi\nserver_name.conf\nvul.cgi\n");
    assert.equal((await sh(m.vm, "stat -c '%a %U' /usr/lib/cgi-bin/vul.cgi /usr/lib/cgi-bin/getenv.cgi")).trim(), "755 root\n755 root");
    assert.equal((await sh(m.vm, "head -n 1 /usr/lib/cgi-bin/vul.cgi /usr/lib/cgi-bin/getenv.cgi | grep -c '^#!/bin/bash_shellshock$'")).trim(), "2");
    assert.equal((await sh(m.vm, "cmp /usr/lib/cgi-bin/vul.cgi /home/seed/lab/vul.cgi && cmp /usr/lib/cgi-bin/getenv.cgi /home/seed/lab/getenv.cgi && echo same")).trim(), "same");
    assert.match(await sh(m.vm, "getent hosts www.seed-server.com", { user: "seed" }), /^10\.9\.0\.5\s+www\.seed-server\.com/);
    const addrs = await sh(m.vm, "ip -4 addr show seed0");
    assert.match(addrs, /inet 10\.9\.0\.5\/24/);
    assert.match(addrs, /inet 10\.9\.0\.1\/24/);
    assert.match(await sh(m.vm, "/bin/bash_shellshock --version | head -n 1", { user: "seed" }), /version 4\.3\.0\(1\)/);
  });

  test("vul.cgi prints Hello World, and getenv.cgi shows the user agent", async () => {
    const hello = await sh(m.vm, "curl -s -m 20 http://www.seed-server.com/cgi-bin/vul.cgi", { user: "seed" });
    assert.match(hello, /^\s*Hello World\s*$/);
    const env = await sh(m.vm, "curl -s -m 20 -A 'my data' -e 'my ref' -H 'AAAAAA: BBBBBB' 'http://www.seed-server.com/cgi-bin/getenv.cgi?AAAAA'", { user: "seed" });
    assert.match(env, /^\*{6} Environment Variables \*{6}$/m);
    assert.match(env, /^HTTP_USER_AGENT=my data$/m);
    assert.match(env, /^HTTP_REFERER=my ref$/m);
    assert.match(env, /^HTTP_AAAAAA=BBBBBB$/m);
    assert.match(env, /^QUERY_STRING=AAAAA$/m);
  });

  test("every Check fails on a fresh lab, with a hint", async () => {
    await rejects(ALL, "on a fresh lab");
  });

  test("Check 03 ignores a file that is not owned by www-data, and the files Check 05 makes", async () => {
    try {
      await sh(m.vm, "touch /tmp/mine; install -o www-data -g www-data -m 644 /dev/null /tmp/seed-check-1234-5");
      await rejects(["03"], "with no file of www-data's own");
    } finally {
      await sh(m.vm, "rm -f /tmp/mine /tmp/seed-check-1234-5");
    }
  });

  test("Check 04 ignores a connection to port 9090 that is not www-data's", async () => {
    // A listener on 10.9.0.1:9090, and a connection to it from a process of seed's.
    await sh(m.vm, "(nc -nl 10.9.0.1 9090 >/dev/null 2>&1 </dev/null &); sleep 1; (sleep 20 | nc -n 10.9.0.1 9090 >/dev/null 2>&1 &); sleep 1", { user: "seed" });
    const seen = await sh(m.vm, "ss -Htn state established dst 10.9.0.1:9090 | wc -l");
    assert.equal(seen.trim(), "1");
    await rejects(["04"], "with a connection from a process of seed's");
    await sh(m.vm, "pkill -x nc || true");
  });

  test("Check 05 fails while a CGI program still starts with bash_shellshock, and does not leave files behind", async () => {
    await sh(m.vm, "sed -i '1s|.*|#!/bin/bash_shellshock -|' /usr/lib/cgi-bin/vul.cgi");
    await rejects(["05"], "with another first line");
    assert.equal((await sh(m.vm, "ls /tmp | grep -c '^seed-check-' || true")).trim(), "0");
    await sh(m.vm, "cp /home/seed/lab/vul.cgi /usr/lib/cgi-bin/vul.cgi");
  });

  test("Apache stays small", async () => {
    const kib = Number((await sh(m.vm, "ps -C apache2 -o rss= | awk '{s+=$1} END{print s}'")).trim());
    console.log(`apache2 resident: ${kib} KiB in ${(await sh(m.vm, "pgrep -c apache2")).trim()} processes (cgid used)`);
    assert.ok(kib < 100_000, `apache2 uses ${kib} KiB`);
  });

  test("setup.sh again keeps Apache running and keeps the student's edit to a CGI program", async () => {
    await sh(m.vm, "echo '# edited' >> /usr/lib/cgi-bin/getenv.cgi");
    const before = (await sh(m.vm, "cat /run/seed/apache2.pid")).trim();
    const r = await run(m.vm, "bash /opt/seed/lab/setup.sh && grep -c '^# edited' /usr/lib/cgi-bin/getenv.cgi && cat /run/seed/apache2.pid && pgrep -c apache2", { timeoutMs: 60_000 });
    assert.equal(r.exitCode, 0, r.stdout + r.stderr);
    assert.match(r.stdout, new RegExp(`^1\\n${before}\\n[1-9]`));
    assert.match(await sh(m.vm, "curl -s -m 20 http://www.seed-server.com/cgi-bin/vul.cgi", { user: "seed" }), /Hello World/);
  });
});
