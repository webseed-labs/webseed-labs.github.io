import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { runCheck, startLab, type LabVm } from "../../src/vm/lab.ts";

describe("ARP Cache Poisoning Attack lab", { timeout: 1_200_000 }, () => {
  let m: LabVm;
  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "arp-cache-poisoning")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  const mac = async (host: string) => (await sh(m.vm, `ip -n ${host} -o link show eth0`)).match(/link\/ether ([0-9a-f:]{17})/)?.[1] ?? "";

  test("the student's files are in /home/seed/lab, and hostm sees them", async () => {
    const out = await sh(m.vm, "ls -l /home/seed/lab");
    for (const f of ["arp_attack.py", "mitm_sample.py"]) assert.match(out, new RegExp(`-rwxr-xr-x[^\\n]*${f}`), out);
    assert.match(await sh(m.vm, "ip netns exec hostm ls /home/seed/lab"), /arp_attack\.py/);
  });

  test("the hosts are on the LAN, the switch has no address, and M does not forward", async () => {
    const hosts = await sh(m.vm, "seedhosts");
    for (const re of [/hosta\s+10\.9\.0\.5/, /hostb\s+10\.9\.0\.6/, /hostm\s+10\.9\.0\.105/]) assert.match(hosts, re, hosts);
    assert.equal((await sh(m.vm, "ip -4 -o addr show dev seednet")).trim(), "", "seednet has no address");
    assert.equal((await sh(m.vm, "ip netns exec hostm cat /proc/sys/net/ipv4/ip_forward")).trim(), "0");
    assert.equal(await mac("hosta"), "02:42:0a:09:00:05");
    assert.equal(await mac("hostb"), "02:42:0a:09:00:06");
    const names = await sh(m.vm, "getent hosts 10.9.0.5 10.9.0.6 10.9.0.105");
    for (const n of ["hosta", "hostb", "hostm"]) assert.match(names, new RegExp(n), names);
  });

  test("A and B ping each other and learn each other's real MACs, and tcpdump on seednet sees the ARP", async () => {
    await sh(m.vm, "rm -f /tmp/watch.out; (timeout 10 tcpdump -i seednet -n -l arp > /tmp/watch.out 2>&1 &)");
    await sh(m.vm, "sleep 2");
    await sh(m.vm, "ip netns exec hosta ping -n -c 2 -W 3 10.9.0.6 && ip netns exec hostb ping -n -c 2 -W 3 10.9.0.5");
    await sh(m.vm, "sleep 1");
    assert.match(await sh(m.vm, "cat /tmp/watch.out"), /ARP, Request who-has 10\.9\.0\.6 tell 10\.9\.0\.5/);
    const a = await sh(m.vm, "ip -n hosta neigh show 10.9.0.6");
    assert.ok(a.includes(`lladdr ${await mac("hostb")}`), a);
    const b = await sh(m.vm, "ip -n hostb neigh show 10.9.0.5");
    assert.ok(b.includes(`lladdr ${await mac("hosta")}`), b);
    assert.notEqual(await mac("hostm"), await mac("hostb"));
    assert.equal(await mac("hostm"), "02:42:0a:09:00:69");
  });

  test("telnet from A to B logs in as seed", async () => {
    // Driven by the prompts, not by fixed sleeps, so a slow machine (CI) cannot send the password early.
    const script = String.raw`
import os, select, subprocess, sys, time
p = subprocess.Popen(["telnet", "10.9.0.6"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
seen = b""
def expect(pattern, timeout=60):
    global seen
    end = time.time() + timeout
    while time.time() < end:
        ready, _, _ = select.select([p.stdout], [], [], 0.5)
        if ready:
            chunk = os.read(p.stdout.fileno(), 4096)
            if not chunk:
                break
            seen += chunk
            if pattern in seen:
                return
    sys.stdout.write(seen.decode(errors="replace"))
    sys.exit("timed out waiting for %r" % pattern)
def send(text):
    p.stdin.write(text.encode() + b"\r\n")
    p.stdin.flush()
expect(b"login: ")
send("seed")
expect(b"Password:")
send("dees")
expect(b"$ ")
send("echo LOGIN-OK-$((6*7))")
expect(b"LOGIN-OK-42")
send("exit")
p.wait(timeout=30)
sys.stdout.write(seen.decode(errors="replace"))
`;
    const r = await run(m.vm, `ip netns exec hosta python3 - <<'PY'\n${script}\nPY`, { timeoutMs: 180_000 });
    assert.equal(r.exitCode, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /seed@hostb:~\$ /, r.stdout);
  });

  test("nc works between A and B as Task 3 says, and M's forwarding can be switched with sysctl", async () => {
    await sh(m.vm, "(ip netns exec hostb timeout 15 nc -lp 9090 > /tmp/nc.out 2>&1 &)");
    await sh(m.vm, "sleep 1; echo hello-from-a | ip netns exec hosta nc -w 2 10.9.0.6 9090; sleep 1");
    assert.match(await sh(m.vm, "cat /tmp/nc.out"), /hello-from-a/);
    await sh(m.vm, "ip netns exec hostm sysctl -w net.ipv4.ip_forward=1");
    assert.equal((await sh(m.vm, "ip netns exec hostm cat /proc/sys/net/ipv4/ip_forward")).trim(), "1");
    await sh(m.vm, "ip netns exec hostm sysctl -w net.ipv4.ip_forward=0");
  });

  test("Scapy in hostm sends an ARP packet that the skeleton's fields describe", async () => {
    // Not an attack: a request M sends about itself, which neither victim caches as B.
    const out = await sh(
      m.vm,
      `ip netns exec hostm python3 -c "from scapy.all import *; ls(ARP); sendp(Ether()/ARP(op=1, pdst='10.9.0.105'), iface='eth0', verbose=0)"`,
      { timeoutMs: 120_000 },
    );
    assert.match(out, /hwsrc\s+:/, out);
  });

  test("checks 01 and 02 fail on a fresh lab", async () => {
    // A fresh lab: no entries yet (the earlier tests made the real ones, which are not hostm's).
    for (const id of ["01", "02"]) {
      const r = await runCheck(m, id);
      assert.equal(r.passed, false, r.hint);
    }
  });

  test("checks 01 and 02 reject an entry set by hand, however it is written", async () => {
    // The victims' shells are root, so a person can write M's MAC into a cache. That is not poisoning.
    const mm = await mac("hostm");
    try {
      for (const how of [
        (ns: string, ip: string) => `ip -n ${ns} neigh replace ${ip} dev eth0 lladdr ${mm}`,
        (ns: string, ip: string) => `ip netns exec ${ns} arp -s ${ip} ${mm}`,
        (ns: string, ip: string) => `ip -n ${ns} neigh replace ${ip} dev eth0 lladdr ${mm} nud noarp`,
      ]) {
        await sh(m.vm, `${how("hosta", "10.9.0.6")}; ${how("hostb", "10.9.0.5")}`);
        const e = await sh(m.vm, "ip -n hosta neigh show 10.9.0.6 nud all");
        assert.ok(e.includes(mm) && /PERMANENT|NOARP/.test(e), e);
        for (const id of ["01", "02"]) {
          const r = await runCheck(m, id);
          assert.equal(r.passed, false, `${id}: ${r.hint}`);
          assert.match(r.hint, /by hand/, r.hint);
        }
        await sh(m.vm, "ip -n hosta neigh del 10.9.0.6 dev eth0 || true; ip -n hostb neigh del 10.9.0.5 dev eth0 || true");
      }
    } finally {
      await sh(m.vm, "ip -n hosta neigh del 10.9.0.6 dev eth0 || true; ip -n hostb neigh del 10.9.0.5 dev eth0 || true");
    }
  });

  test("checks 01 and 02 reject other wrong outcomes", async () => {
    // A's entry for B has B's real MAC, so nothing is poisoned.
    await sh(m.vm, "ip netns exec hosta ping -n -c 1 -W 3 10.9.0.6; ip netns exec hostb ping -n -c 1 -W 3 10.9.0.5");
    assert.equal((await runCheck(m, "01")).passed, false);
    // The wrong victim: M's MAC for the address of M's own... an entry for an address that is not B's does not count.
    const mm = await mac("hostm");
    try {
      await sh(m.vm, `ip -n hosta neigh replace 10.9.0.105 dev eth0 lladdr ${mm}; ip -n hosta neigh flush 10.9.0.6`);
      assert.equal((await runCheck(m, "01")).passed, false);
    } finally {
      await sh(m.vm, "ip -n hosta neigh del 10.9.0.105 dev eth0 || true");
    }
  });
});
