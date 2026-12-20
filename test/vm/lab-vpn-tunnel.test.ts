import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { sh } from "../../src/vm/boot.ts";
import { runCheck, startLab, type LabVm } from "../../src/vm/lab.ts";

describe("VPN Tunneling lab", { timeout: 1_200_000 }, () => {
  let m: LabVm;
  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "vpn-tunnel")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  const ping = (host: string, dest: string) => sh(m.vm, `ip netns exec ${host} ping -n -c 1 -W 2 ${dest} >/dev/null 2>&1 && echo up || echo down`).then((s) => s.trim());
  const routes = (host: string) => sh(m.vm, `ip netns exec ${host} ip route show`);
  const rules = (host: string) => sh(m.vm, `ip netns exec ${host} iptables -S FORWARD`);

  test("tun.py is in /home/seed/lab/volumes, and visible from a host", async () => {
    const out = await sh(m.vm, "ls -l /home/seed/lab/volumes; ip netns exec client ls /home/seed/lab/volumes");
    assert.match(out, /-rwxr-xr-x[^\n]*seed[^\n]*tun\.py/, out);
    assert.match(out, /^tun\.py$/m, out);
  });

  test("the machines are as SEED's Compose files say", async () => {
    const hosts = await sh(m.vm, "seedhosts");
    for (const re of [
      /main\s+10\.9\.0\.1/,
      /client\s+10\.9\.0\.5/,
      /router\s+10\.9\.0\.11 192\.168\.60\.11/,
      /host1\s+192\.168\.60\.5/,
      /host2\s+192\.168\.60\.6/,
      /crouter\s+10\.9\.0\.12 192\.168\.50\.12/,
      /hosta\s+192\.168\.50\.5/,
      /hostb\s+192\.168\.50\.6/,
    ])
      assert.match(hosts, re, hosts);
    const fwd = (host: string) => sh(m.vm, `ip netns exec ${host} sysctl -n net.ipv4.ip_forward`).then((s) => s.trim());
    assert.equal(await fwd("router"), "1");
    assert.equal(await fwd("crouter"), "1");
    for (const h of ["client", "host1", "host2", "hosta", "hostb"]) assert.equal(await fwd(h), "0", h);
    assert.equal((await sh(m.vm, "cat /proc/sys/net/ipv4/ip_forward")).trim(), "0", "the Internet's gateway does not forward");
    assert.match(await routes("client"), /^default via 10\.9\.0\.1 /m);
    assert.match(await routes("router"), /^default via 10\.9\.0\.1 /m);
    assert.match(await routes("crouter"), /^default via 10\.9\.0\.1 /m);
    for (const h of ["host1", "host2"]) assert.match(await routes(h), /^default via 192\.168\.60\.11 /m, h);
    for (const h of ["hosta", "hostb"]) assert.match(await routes(h), /^default via 192\.168\.50\.12 /m, h);
    for (const h of ["host1", "host2", "hosta", "hostb"]) {
      const listening = await sh(m.vm, `ip netns exec ${h} ss -Hltn | awk '{n = split($4, a, ":"); if (a[n] == "23") up = 1} END {print up ? "yes" : "no"}'`);
      assert.equal(listening.trim(), "yes", `${h} listens on 23`);
    }
  });

  test("Task 1: client reaches router, router reaches host1, client cannot reach host1", async () => {
    assert.equal(await ping("client", "10.9.0.11"), "up");
    assert.equal(await ping("router", "192.168.60.5"), "up");
    assert.equal(await ping("client", "192.168.60.5"), "down");
    assert.equal(await ping("crouter", "10.9.0.11"), "up");
    assert.equal(await ping("hosta", "192.168.60.5"), "down");
    assert.equal(await ping("host1", "192.168.60.6"), "up");
    assert.equal(await ping("hosta", "192.168.50.6"), "up");
  });

  test("tcpdump sees each network on the router", async () => {
    for (const dev of ["eth0", "eth1"]) {
      await sh(m.vm, `(ip netns exec router timeout 6 tcpdump -l -n -c 1 -i ${dev} icmp > /tmp/td-${dev}.out 2>&1 &) ; sleep 1`);
    }
    await sh(m.vm, "ip netns exec client ping -n -c 1 -W 2 10.9.0.11 >/dev/null; ip netns exec host1 ping -n -c 1 -W 2 192.168.60.11 >/dev/null");
    await sh(m.vm, "sleep 1");
    assert.match(await sh(m.vm, "cat /tmp/td-eth0.out"), /10\.9\.0\.5 > 10\.9\.0\.11: ICMP echo request/);
    assert.match(await sh(m.vm, "cat /tmp/td-eth1.out"), /192\.168\.60\.5 > 192\.168\.60\.11: ICMP echo request/);
  });

  test("a TUN device can be created in client with SEED's tun.py", async () => {
    try {
      await sh(m.vm, "(ip netns exec client setsid python3 -u /home/seed/lab/volumes/tun.py > /tmp/tun.out 2>&1 &)");
      const flags = await sh(m.vm, "for i in $(seq 200); do [ -s /tmp/tun.out ] && break; sleep 0.1; done; cat /tmp/tun.out; ip netns exec client cat /sys/class/net/tun0/tun_flags", { timeoutMs: 60_000 });
      assert.match(flags, /Interface Name: tun0/, flags);
      // IFF_TUN | IFF_NO_PI
      assert.match(flags, /0x1001/, flags);
      assert.match(await sh(m.vm, "ip netns exec client ip -br link show tun0"), /^tun0 /);
      // Not configured by tun.py: no address, and no route for the private network.
      assert.doesNotMatch(await routes("client"), /tun0/);
    } finally {
      await sh(m.vm, "pkill -f '[/]volumes/tun.py' || true; for i in $(seq 50); do ip netns exec client ip link show tun0 >/dev/null 2>&1 || break; sleep 0.1; done; true");
    }
    assert.doesNotMatch(await sh(m.vm, "ip netns exec client ip -br link"), /tun0/);
  });

  test("every Check fails on a fresh lab, within the budget, and leaves no rule behind", async () => {
    for (const id of ["04", "05", "07", "08"]) {
      const r = await runCheck(m, id);
      assert.equal(r.passed, false, `check ${id} passes on a fresh lab`);
      assert.ok(r.hint.length > 0, `check ${id} has no hint`);
      assert.ok(r.ms < 5000, `check ${id} took ${r.ms} ms`);
    }
    assert.equal((await rules("router")).trim(), "-P FORWARD ACCEPT");
    assert.equal((await rules("crouter")).trim(), "-P FORWARD ACCEPT");
  });

  test("a plain route does not pass, though it carries the traffic when forwarding is not blocked", async () => {
    try {
      await sh(m.vm, "ip netns exec client ip route add 192.168.60.0/24 via 10.9.0.11");
      assert.equal(await ping("client", "192.168.60.5"), "up", "the plain route works without the Check's block");
      for (const id of ["04", "05"]) {
        const r = await runCheck(m, id);
        assert.equal(r.passed, false, `check ${id} passed with a plain route`);
        assert.match(r.hint, /TUN/, r.hint);
        assert.ok(r.ms < 5000, `check ${id} took ${r.ms} ms`);
      }
      // 07: host1 without a default route, with a plain route back (the same plain route in client).
      await sh(m.vm, "ip netns exec host1 ip route del default; ip netns exec host1 ip route add 10.9.0.0/24 via 192.168.60.11");
      const r07 = await runCheck(m, "07");
      assert.equal(r07.passed, false, "check 07 passed with a plain route");
      // 08: plain routes between the two gateways.
      await sh(m.vm, "ip netns exec crouter ip route add 192.168.60.0/24 via 10.9.0.11");
      await sh(m.vm, "ip netns exec host1 ip route add default via 192.168.60.11; ip netns exec router ip route add 192.168.50.0/24 via 10.9.0.12");
      assert.equal(await ping("hosta", "192.168.60.5"), "up", "the plain routes work without the Check's block");
      const r08 = await runCheck(m, "08");
      assert.equal(r08.passed, false, "check 08 passed with plain routes");
      assert.match(r08.hint, /TUN/, r08.hint);
      // The Checks removed what they added.
      assert.equal((await rules("router")).trim(), "-P FORWARD ACCEPT");
      assert.equal((await rules("crouter")).trim(), "-P FORWARD ACCEPT");
    } finally {
      await sh(m.vm, "ip netns exec client ip route del 192.168.60.0/24 via 10.9.0.11 || true; ip netns exec crouter ip route del 192.168.60.0/24 via 10.9.0.11 || true; ip netns exec router ip route del 192.168.50.0/24 via 10.9.0.12 || true; ip netns exec host1 ip route del 10.9.0.0/24 via 192.168.60.11 || true; ip netns exec host1 ip route replace default via 192.168.60.11");
    }
  });

  test("a TUN route that plain routes bypass does not pass: the Checks block plain forwarding", async () => {
    // Fixture, no tunnel code: a TUN device nobody reads, a route to it that "ip route get" reports,
    // and policy rules that send ICMP and TCP by plain routes instead.
    try {
      await sh(
        m.vm,
        [
          "ip netns exec client ip tuntap add dev tunx mode tun",
          "ip netns exec client ip link set tunx up",
          "ip netns exec client ip route add 192.168.60.0/24 dev tunx",
          "ip netns exec client ip route add 192.168.60.0/24 via 10.9.0.11 table 100",
          "ip netns exec client ip rule add ipproto icmp lookup 100",
          "ip netns exec client ip rule add ipproto tcp lookup 100",
          "ip netns exec crouter ip tuntap add dev tunx mode tun",
          "ip netns exec crouter ip link set tunx up",
          "ip netns exec crouter ip route add 192.168.60.0/24 dev tunx",
          "ip netns exec crouter ip route add 192.168.60.0/24 via 10.9.0.11 table 100",
          "ip netns exec crouter ip rule add ipproto icmp lookup 100",
          "ip netns exec router ip route add 192.168.50.0/24 via 10.9.0.12",
        ].join("; "),
      );
      assert.equal(await ping("client", "192.168.60.5"), "up", "the bypass works without the Check's block");
      assert.equal(await ping("hosta", "192.168.60.5"), "up", "the bypass works without the Check's block");
      for (const id of ["04", "05", "07", "08"]) {
        if (id === "07") await sh(m.vm, "ip netns exec host1 ip route del default; ip netns exec host1 ip route add 10.9.0.0/24 via 192.168.60.11");
        const r = await runCheck(m, id);
        assert.equal(r.passed, false, `check ${id} passed through a bypass`);
        assert.doesNotMatch(r.hint, /TUN interface/, `check ${id} should get past the TUN test: ${r.hint}`);
        assert.ok(r.ms < 30_000, `check ${id} took ${r.ms} ms`);
        console.log(`check ${id}: ${r.ms.toFixed(0)} ms: ${r.hint}`);
      }
      assert.equal((await rules("router")).trim(), "-P FORWARD ACCEPT");
      assert.equal((await rules("crouter")).trim(), "-P FORWARD ACCEPT");
    } finally {
      await sh(
        m.vm,
        [
          "ip netns exec client ip rule del ipproto icmp lookup 100",
          "ip netns exec client ip rule del ipproto tcp lookup 100",
          "ip netns exec client ip link del tunx",
          "ip netns exec crouter ip rule del ipproto icmp lookup 100",
          "ip netns exec crouter ip link del tunx",
          "ip netns exec router ip route del 192.168.50.0/24 via 10.9.0.12",
          "ip netns exec host1 ip route del 10.9.0.0/24 via 192.168.60.11",
          "ip netns exec host1 ip route replace default via 192.168.60.11",
        ]
          .map((c) => c + " || true")
          .join("; "),
      );
    }
  });

  test("a TUN route to a device nobody reads does not pass Check 04, and a missing reply is not what fails it", async () => {
    try {
      await sh(m.vm, "ip netns exec client ip tuntap add dev tunx mode tun; ip netns exec client ip link set tunx up; ip netns exec client ip route add 192.168.60.0/24 dev tunx");
      const r = await runCheck(m, "04");
      assert.equal(r.passed, false, "check 04 passed with a dead TUN");
      assert.match(r.hint, /host1 never received/, r.hint);
      assert.ok(r.ms < 10_000, `check 04 took ${r.ms} ms`);
      assert.equal((await rules("router")).trim(), "-P FORWARD ACCEPT");
    } finally {
      await sh(m.vm, "ip netns exec client ip link del tunx || true");
    }
  });

  test("a length sweep of echo requests from another LAN host does not pass Check 04 with a dead TUN", async () => {
    // Fixtures, no tunnel code: a TUN device nobody reads, and a root tab on the private LAN that sends an
    // echo request of every length the Check can pick, with a pad of its own, for the whole run.
    const sweep = [
      "import socket, struct, time",
      "def ck(b):",
      "    if len(b) % 2: b += b'\\0'",
      "    s = sum(struct.unpack('!%dH' % (len(b) // 2), b))",
      "    s = (s >> 16) + (s & 0xffff); s += s >> 16",
      "    return ~s & 0xffff",
      "s = socket.socket(socket.AF_INET, socket.SOCK_RAW, socket.IPPROTO_ICMP)",
      "end = time.time() + 12",
      "while time.time() < end:",
      "    for n in range(100, 900):",
      "        body = b'\\x5a' * 16 * ((n + 15) // 16)",
      "        h = struct.pack('!BBHHH', 8, 0, 0, 77, 1)",
      "        d = (b'\\0' * 16 + body)[:n]",
      "        p = h[:2] + struct.pack('!H', ck(h + d)) + h[4:] + d",
      "        s.sendto(p, ('192.168.60.5', 0))",
    ].join("\n");
    try {
      await sh(m.vm, `cat >/tmp/sweep.py <<'PY'\n${sweep}\nPY`);
      await sh(m.vm, "ip netns exec client ip tuntap add dev tunx mode tun; ip netns exec client ip link set tunx up; ip netns exec client ip route add 192.168.60.0/24 dev tunx");
      await sh(m.vm, "(ip netns exec host2 setsid python3 /tmp/sweep.py >/dev/null 2>&1 </dev/null &); sleep 1");
      const r = await runCheck(m, "04");
      assert.equal(r.passed, false, `check 04 passed on a sweep: ${r.hint}`);
      assert.match(r.hint, /host1 never received/, r.hint);
    } finally {
      await sh(m.vm, "pkill -f 'python3 [/]tmp/sweep.py'; ip netns exec client ip link del tunx; rm -f /tmp/sweep.py; true");
    }
  });

  test("a Check removes rules a killed Check left behind", async () => {
    await sh(m.vm, "ip netns exec router iptables -I FORWARD -i eth0 -o eth1 -m comment --comment webseed-vpn-1 -j DROP");
    assert.match(await rules("router"), /webseed-vpn-1/);
    const r = await runCheck(m, "04");
    assert.equal(r.passed, false);
    assert.equal((await rules("router")).trim(), "-P FORWARD ACCEPT");
  });
});
