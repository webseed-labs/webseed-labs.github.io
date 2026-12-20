import { describe, test, before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { runCheck, startLab, type LabVm } from "../../src/vm/lab.ts";

// Nothing here makes a Check pass, and nothing here spoofs a packet. The negative tests make the file
// each Check looks for in ways that are not the attack.
describe("Mitnick Attack lab", { timeout: 900_000 }, () => {
  let m: LabVm;
  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "mitnick")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });
  afterEach(async () => {
    await sh(m.vm, "rm -f /tmp/xyz /home/seed/.rhosts; ip addr del 10.9.0.6/32 dev seednet 2>/dev/null; ip -n trusted link set eth0 up; ip -n x-terminal neigh flush all; true");
  });

  const rshFromTrusted = (cmd: string) => `ip netns exec trusted su seed -c ${JSON.stringify(`rsh 10.9.0.5 ${cmd}`)}`;
  const setRhosts = (content: string) => `printf '%s\\n' ${JSON.stringify(content)} > /home/seed/.rhosts; chown seed:seed /home/seed/.rhosts; chmod 644 /home/seed/.rhosts`;

  test("both hosts answer on the rsh port and the names resolve", async () => {
    const out = await sh(m.vm, "for h in x-terminal trusted; do getent hosts $h; done; getent hosts X-terminal; getent hosts trusted-server; ip netns exec x-terminal ss -Hltn; ip netns exec trusted ss -Hltn");
    assert.match(out, /10\.9\.0\.5\s+x-terminal/);
    assert.match(out, /10\.9\.0\.6\s+trusted/);
    assert.match(out, /:514\b/);
  });

  test("Task 0: rsh from the trusted server needs .rhosts, then works (and takes under 5 s)", async () => {
    const refused = await run(m.vm, `${rshFromTrusted("date")} 2>&1`, { timeoutMs: 60_000 });
    assert.match(refused.stdout, /Authentication failure/, refused.stdout);
    await sh(m.vm, setRhosts("10.9.0.6"));
    const t0 = Date.now();
    const out = await sh(m.vm, `${rshFromTrusted("date")} 2>&1`, { timeoutMs: 60_000 });
    assert.match(out, /^[A-Z][a-z]{2} .* \d{4}$/m, out);
    assert.ok(Date.now() - t0 < 5000, `rsh took ${Date.now() - t0} ms`);
  });

  test("X-Terminal's permanent ARP entry can be set", async () => {
    await sh(m.vm, "ip netns exec x-terminal ping -c1 -W3 10.9.0.6 >/dev/null");
    const mac = (await sh(m.vm, "ip netns exec trusted cat /sys/class/net/eth0/address")).trim();
    await sh(m.vm, `ip netns exec x-terminal arp -s 10.9.0.6 ${mac}`);
    const arp = await sh(m.vm, "ip netns exec x-terminal arp -n");
    assert.match(arp, new RegExp(`10\\.9\\.0\\.6\\s+ether\\s+${mac}\\s+CM`), arp);
    await sh(m.vm, "ip netns exec x-terminal arp -d 10.9.0.6");
  });

  test("each Check fails on a fresh lab", async () => {
    for (const id of ["02", "03"]) {
      const r = await runCheck(m, id);
      assert.equal(r.passed, false, `check ${id}: ${r.hint}`);
      assert.ok(r.ms < 5000, `check ${id} took ${r.ms} ms`);
    }
  });

  test("touching /tmp/xyz, or writing .rhosts, directly fails the Checks", async () => {
    await sh(m.vm, "touch /tmp/xyz", { user: "seed" });
    const r2 = await runCheck(m, "02");
    assert.equal(r2.passed, false);
    assert.match(r2.hint, /spoofed/, r2.hint);
    await sh(m.vm, setRhosts("+ +"));
    const r3 = await runCheck(m, "03");
    assert.equal(r3.passed, false, r3.hint);
    assert.match(r3.hint, /spoofed/);
  });

  test("a back-dated file (touch -d) has a fresh ctime and fails the Checks", async () => {
    await sh(m.vm, "touch -d 2000-01-01 /tmp/xyz", { user: "seed" });
    const r2 = await runCheck(m, "02");
    assert.equal(r2.passed, false, r2.hint);
    assert.match(r2.hint, /older/, r2.hint);
    await sh(m.vm, setRhosts("+ +"));
    await sh(m.vm, "touch -d 2000-01-01 /home/seed/.rhosts");
    const r3 = await runCheck(m, "03");
    assert.equal(r3.passed, false, r3.hint);
    assert.match(r3.hint, /no record/, r3.hint);
  });

  test("a real rsh from the trusted server that makes the files fails the Checks", async () => {
    await sh(m.vm, setRhosts("10.9.0.6"));
    await sh(m.vm, rshFromTrusted("touch /tmp/xyz"), { timeoutMs: 60_000 });
    await sh(m.vm, "ls -l /tmp/xyz");
    await sh(m.vm, rshFromTrusted("'echo + + > .rhosts'"), { timeoutMs: 60_000 });
    assert.equal((await sh(m.vm, "cat /home/seed/.rhosts")).trim(), "+ +");
    const r2 = await runCheck(m, "02");
    assert.equal(r2.passed, false, r2.hint);
    assert.match(r2.hint, /no record/, r2.hint);
    const r3 = await runCheck(m, "03");
    assert.equal(r3.passed, false, r3.hint);
    assert.match(r3.hint, /no record/, r3.hint);
  });

  test("a real connection from the attacker that claims 10.9.0.6 fails the Checks", async () => {
    // The attacker takes 10.9.0.6 as a second address, with the trusted server muted: a plain socket
    // connection, so the client's end of it exists in the main namespace.
    await sh(m.vm, setRhosts("10.9.0.6"));
    await sh(m.vm, "ip -n trusted link set eth0 down; ip addr add 10.9.0.6/32 dev seednet; ip -n x-terminal neigh flush all");
    const script = String.raw`
import socket, sys
srv = socket.socket()
srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
srv.bind(("10.9.0.6", 9091))
srv.listen(1)
c = socket.socket()
c.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
c.bind(("10.9.0.6", 1023))
c.settimeout(20)
c.connect(("10.9.0.5", 514))
c.sendall(b"9091\0seed\0seed\0touch /tmp/xyz\0")
srv.settimeout(20)
err, _ = srv.accept()
print("first byte", c.recv(1))
`;
    const r = await run(m.vm, `python3 - <<'PY'\n${script}\nPY`, { timeoutMs: 90_000 });
    assert.equal(r.exitCode, 0, r.stdout + r.stderr);
    await sh(m.vm, "for i in $(seq 50); do [ -e /tmp/xyz ] && break; sleep 0.1; done; ls -l /tmp/xyz");
    const record = await sh(m.vm, "cat /var/lib/seed/mitnick/sessions");
    assert.match(record, / 10\.9\.0\.6 1023 1\n/, record);
    const r2 = await runCheck(m, "02");
    assert.equal(r2.passed, false, r2.hint);
    assert.match(r2.hint, /no record/, r2.hint);
  });

  test("the connection record is root-only", async () => {
    const mode = (await sh(m.vm, "stat -c '%a %U' /var/lib/seed/mitnick/sessions /var/lib/seed/mitnick /usr/local/lib/seed-mitnick/rshd-wrap")).trim();
    assert.equal(mode, "600 root\n700 root\n755 root");
    const r = await run(m.vm, "cat /var/lib/seed/mitnick/sessions", { user: "seed" });
    assert.notEqual(r.exitCode, 0);
  });
});
