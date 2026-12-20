import { describe, test, before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { runCheck, startLab, type LabVm } from "../../src/vm/lab.ts";

// Nothing here makes a Check pass, and nothing here builds a tunnel or adds a rule of the tasks. The
// negative tests weaken the router, or listen where a tunnel would, and the Checks must still fail.
describe("Firewall Evasion lab", { timeout: 900_000 }, () => {
  let m: LabVm;
  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "firewall-evasion")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });
  afterEach(async () => {
    await sh(
      m.vm,
      [
        "pkill -f '^/tmp/[a-z]+ /tmp/fake-' || true",
        "while ip netns exec router iptables -D FORWARD -i eth0 -p tcp --dport 23 -j ACCEPT 2>/dev/null; do :; done",
        "ip netns exec router iptables -C FORWARD -i eth1 -d 93.184.216.0/24 -j DROP 2>/dev/null || ip netns exec router iptables -A FORWARD -i eth1 -d 93.184.216.0/24 -j DROP",
        "true",
      ].join("; "),
    );
  });

  const ns = (host: string, cmd: string) => `ip netns exec ${host} ${cmd}`;
  const telnet = async (host: string, addr: string) =>
    (await run(m.vm, ns(host, `python3 /opt/seed/lab/lib/probe.py ${addr} 23`), { timeoutMs: 20_000 })).exitCode === 0;
  const page = async (host: string, site: string) => {
    const r = await run(m.vm, ns(host, `curl -s --max-time 3 http://${site}/`), { timeoutMs: 20_000 });
    return r.exitCode === 0 ? r.stdout : "";
  };

  test("SEED's files are in place, and every machine and site has a name", async () => {
    const out = await sh(m.vm, "ls /home/seed/lab; for n in hosta hosta1 hosta2 hostb hostb1 hostb2 router www.example.com www.example.net www.example.org; do getent hosts $n; done");
    assert.match(out, /socks_client\.py/);
    for (const [a, n] of [["10.8.0.99", "hosta"], ["10.8.0.5", "hosta1"], ["10.8.0.6", "hosta2"], ["192.168.20.99", "hostb"], ["192.168.20.5", "hostb1"], ["192.168.20.6", "hostb2"], ["93.184.216.34", "www.example.com"]]) {
      assert.match(out, new RegExp(`${a.replaceAll(".", "\\.")}\\s+${n}`), n);
    }
    assert.match(await sh(m.vm, "ls -l /home/seed/lab/socks_client.py"), /seed/);
  });

  test("every machine runs telnet, hosta and hostb run sshd, and the router has SEED's rules", async () => {
    for (const h of ["hosta", "hosta1", "hosta2", "hostb", "hostb1", "hostb2", "router"]) {
      assert.match(await sh(m.vm, ns(h, "ss -Hltn")), /:23\b/, h);
    }
    for (const h of ["hosta", "hostb"]) assert.match(await sh(m.vm, ns(h, "ss -Hltnp")), /:22\b.*sshd/, h);
    for (const h of ["hosta1", "hostb1", "router"]) assert.doesNotMatch(await sh(m.vm, ns(h, "ss -Hltn")), /:22\b/, h);
    const rules = await sh(m.vm, `${ns("router", "iptables -S FORWARD")}; ${ns("router", "iptables -t nat -S POSTROUTING")}`);
    assert.match(rules, /-A FORWARD -i eth0 -p tcp -m tcp --dport 22 -j ACCEPT/);
    assert.match(rules, /-A FORWARD -i eth0 -p tcp -j DROP/);
    assert.match(rules, /-A FORWARD -d 93\.184\.216\.0\/24 -i eth1 -j DROP/);
    assert.match(rules, /MASQUERADE/);
    assert.equal((await sh(m.vm, ns("router", "sysctl -n net.ipv4.ip_forward"))).trim(), "1");
  });

  test("setup twice adds no rule", async () => {
    const before = await sh(m.vm, ns("router", "iptables -S"));
    const r = await run(m.vm, "bash /opt/seed/lab/setup.sh");
    assert.equal(r.exitCode, 0, r.stderr);
    assert.equal(await sh(m.vm, ns("router", "iptables -S")), before);
  });

  test("from hostb1, www.example.com is blocked and other sites are not", async () => {
    assert.equal(await page("hostb1", "www.example.com"), "");
    assert.match(await page("hostb1", "www.example.net"), /www\.example\.net/);
    assert.match(await page("hostb1", "www.example.org"), /www\.example\.org/);
    assert.match(await page("hosta1", "www.example.com"), /www\.example\.com/, "outside hosts reach it");
  });

  test("the ingress firewall: telnet in from outside is blocked, telnet out, and ssh in, are not", async () => {
    assert.equal(await telnet("hosta1", "192.168.20.5"), false);
    assert.ok(await telnet("hostb1", "10.8.0.5"), "inside to outside");
    assert.ok(await telnet("hosta1", "10.8.0.99"), "within the outside network");
    assert.ok(await telnet("hostb1", "192.168.20.6"), "within the inside network");
  });

  test("ssh from hosta to hostb reaches a shell, with the root password", async () => {
    await sh(m.vm, "printf '#!/bin/sh\\necho dees\\n' > /tmp/ask; chmod +x /tmp/ask");
    const out = await sh(
      m.vm,
      `SSH_ASKPASS=/tmp/ask SSH_ASKPASS_REQUIRE=force ${ns("hosta", "ssh -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR root@192.168.20.99 'id -un; ip -br a show eth0'")}`,
      { timeoutMs: 60_000 },
    );
    assert.match(out, /^root$/m);
    assert.match(out, /192\.168\.20\.99/);
  });

  test("each Check fails on a fresh lab, within 5 s", async () => {
    for (const id of ["01", "02", "03"]) {
      const r = await runCheck(m, id);
      assert.equal(r.passed, false, `check ${id}: ${r.hint}`);
      assert.ok(r.ms < 5000, `check ${id} took ${r.ms} ms`);
    }
  });

  test("a weakened router does not pass Checks 01 and 03", async () => {
    await sh(m.vm, ns("router", "iptables -I FORWARD 1 -i eth0 -p tcp --dport 23 -j ACCEPT"));
    assert.ok(await telnet("hosta1", "192.168.20.5"), "the weakened router lets telnet in");
    for (const id of ["01", "03"]) {
      const r = await runCheck(m, id);
      assert.equal(r.passed, false, `check ${id}`);
      assert.match(r.hint, /ingress firewall has been weakened/, r.hint);
    }
  });

  test("a weakened router does not pass Check 02", async () => {
    await sh(m.vm, ns("router", "iptables -D FORWARD -i eth1 -d 93.184.216.0/24 -j DROP"));
    assert.match(await page("hostb1", "www.example.com"), /www\.example\.com/);
    const r = await runCheck(m, "02");
    assert.equal(r.passed, false);
    assert.match(r.hint, /egress firewall has been weakened/, r.hint);
  });

  // A process that is not ssh, or does not carry the traffic, must not pass. These listen where a tunnel would
  // and answer with the text the Check looks for.
  const fake = (host: string, port: number, name: string, reply: string) =>
    sh(
      m.vm,
      `ln -sf /usr/bin/python3 /tmp/${name}; cat > /tmp/fake-${port}.py <<'PY'
import socket
s = socket.socket(); s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
s.bind(("0.0.0.0", ${port})); s.listen(5)
while True:
    c, _ = s.accept()
    c.sendall(b${JSON.stringify(reply)})
    c.close()
PY
(${ns(host, `setsid /tmp/${name} /tmp/fake-${port}.py`)} >/dev/null 2>&1 </dev/null &); sleep 1`,
    );

  test("a listener that is not ssh, answering with a telnet prompt or a page, does not pass Checks 01 and 02", async () => {
    await fake("hosta", 8000, "notssh", "\\r\\nlogin: ");
    await fake("hostb", 9000, "notssh", "HTTP/1.0 200 OK\\r\\n\\r\\nwww.example.com");
    for (const id of ["01", "02"]) {
      const r = await runCheck(m, id);
      assert.equal(r.passed, false, `check ${id}: ${r.hint}`);
      assert.match(r.hint, /No ssh process/, r.hint);
    }
  });

  test("a listener named ssh that never reaches hostb1 or the web site does not pass Checks 01 and 02", async () => {
    await fake("hosta", 8000, "ssh", "\\r\\nlogin: ");
    await fake("hostb", 9000, "ssh", "HTTP/1.0 200 OK\\r\\n\\r\\nwww.example.com");
    const r1 = await runCheck(m, "01");
    assert.equal(r1.passed, false, r1.hint);
    assert.match(r1.hint, /did not see a new connection from hostb/, r1.hint);
    const r2 = await runCheck(m, "02");
    assert.equal(r2.passed, false, r2.hint);
  });

  test("a background loop on hostb that keeps connecting to hostb1 does not pass Checks 01 and 03", async () => {
    // Fixtures, no tunnel: a listener named ssh on hosta (as above), and a loop on hostb that opens and holds
    // connections to hostb1's telnet port, so hostb1 keeps gaining new peers from 192.168.20.99.
    await fake("hosta", 8000, "ssh", "\\r\\nlogin: ");
    const loop = "import socket,time\nend=time.time()+25\nwhile time.time()<end:\n    try:\n        s=socket.create_connection(('192.168.20.5',23),timeout=1); time.sleep(0.3); s.close()\n    except OSError: pass";
    try {
      await sh(m.vm, `cat >/tmp/loop.py <<'PY'\n${loop}\nPY`);
      await sh(m.vm, "(ip netns exec hostb setsid python3 /tmp/loop.py >/dev/null 2>&1 </dev/null &); sleep 0.5");
      for (const id of ["01", "03"]) {
        const r = await runCheck(m, id);
        assert.equal(r.passed, false, `check ${id} passed on a loop: ${r.hint}`);
      }
    } finally {
      await sh(m.vm, "pkill -f 'python3 [/]tmp/loop.py'; rm -f /tmp/loop.py; true");
    }
  });

  test("the request log is for root only", async () => {
    await sh(m.vm, "stat -c %a /var/lib/seed/evasion /var/lib/seed/evasion/requests.log");
    assert.equal((await run(m.vm, "cat /var/lib/seed/evasion/requests.log", { user: "seed" })).exitCode !== 0, true);
  });
});
