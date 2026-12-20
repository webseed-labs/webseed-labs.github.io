import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { runCheck, startLab, type LabVm } from "../../src/vm/lab.ts";

describe("Firewall Exploration lab", { timeout: 1_200_000 }, () => {
  let m: LabVm;
  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "firewall")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  const R = "ip netns exec router";
  /** Removes every rule a test may have added to router. Router's own raw-table rule stays. */
  const resetRouter = () => sh(m.vm, `${R} iptables -F; ${R} iptables -P INPUT ACCEPT; ${R} iptables -P OUTPUT ACCEPT; ${R} iptables -P FORWARD ACCEPT; ${R} iptables -t nat -F; ${R} iptables -t mangle -F; true`);
  const connects = async (host: string, addr: string, port: number) => (await run(m.vm, `ip netns exec ${host} nc -z -w 3 ${addr} ${port}`)).exitCode === 0;

  test("the machines are as SEED's Compose file says", async () => {
    const hosts = await sh(m.vm, "seedhosts");
    for (const re of [/hosta\s+10\.9\.0\.5/, /router\s+10\.9\.0\.11 192\.168\.60\.11/, /host1\s+192\.168\.60\.5/, /host2\s+192\.168\.60\.6/, /host3\s+192\.168\.60\.7/]) assert.match(hosts, re, hosts);
    const routes = (host: string) => sh(m.vm, `ip netns exec ${host} ip route show`);
    assert.match(await routes("hosta"), /^192\.168\.60\.0\/24 via 10\.9\.0\.11 dev eth0/m);
    for (const h of ["host1", "host2", "host3"]) assert.match(await routes(h), /^default via 192\.168\.60\.11 dev eth0/m, h);
    assert.match(await routes("router"), /^default via 10\.9\.0\.1 /m);
    assert.equal((await sh(m.vm, `${R} sysctl -n net.ipv4.ip_forward`)).trim(), "1");
    assert.equal((await sh(m.vm, "cat /proc/sys/net/ipv4/ip_forward")).trim(), "0", "the VM does not forward");
    // eth0 is outside and eth1 is inside, as the tasks say.
    assert.match(await sh(m.vm, `${R} ip -4 -o addr show dev eth0`), /10\.9\.0\.11\/24/);
    assert.match(await sh(m.vm, `${R} ip -4 -o addr show dev eth1`), /192\.168\.60\.11\/24/);
    const etc = await sh(m.vm, "cat /etc/hosts");
    for (const re of [/^10\.9\.0\.5\s+hosta/m, /^192\.168\.60\.5\s+host1/m, /^192\.168\.60\.7\s+host3/m, /^10\.9\.0\.11\s+router/m]) assert.match(etc, re);
  });

  test("each host runs a telnet server, and a fresh lab has no rules anywhere", async () => {
    for (const [host, addr] of [["hosta", "10.9.0.5"], ["router", "10.9.0.11"], ["host1", "192.168.60.5"], ["host2", "192.168.60.6"], ["host3", "192.168.60.7"]]) {
      // telnetd starts negotiating at once: the first byte is IAC (0xff).
      const first = await sh(m.vm, `ip netns exec ${host} sh -c 'nc -w 3 ${addr} 23 </dev/null | head -c 1 | od -An -tx1'`);
      assert.equal(first.trim(), "ff", `${host}: ${first}`);
    }
    for (const host of ["hosta", "host1", "host2", "host3"]) {
      assert.equal((await sh(m.vm, `ip netns exec ${host} iptables-save | grep -c '^-A' || true`)).trim(), "0", host);
    }
    // Router's only rule keeps connection tracking on.
    assert.equal((await sh(m.vm, `${R} iptables-save | grep '^-A'`)).trim().split("\n").length, 1);
  });

  test("all hosts reach each other through router, with no rules", async () => {
    const ping = async (host: string, addr: string) => assert.match(await sh(m.vm, `ip netns exec ${host} ping -n -c 1 -W 3 ${addr}`), /1 received/, `${host} -> ${addr}`);
    for (const a of ["192.168.60.5", "192.168.60.6", "192.168.60.7", "10.9.0.11", "192.168.60.11"]) await ping("hosta", a);
    for (const h of ["host1", "host2", "host3"]) {
      await ping(h, "10.9.0.5");
      await ping(h, "10.9.0.11");
    }
    assert.ok(await connects("hosta", "192.168.60.6", 23));
    assert.ok(await connects("host1", "10.9.0.5", 23));
    assert.ok(await connects("host2", "192.168.60.7", 23));
  });

  test("conntrack -L works in router, also after the filter, nat and mangle tables are flushed", async () => {
    try {
      await sh(m.vm, "ip netns exec hosta ping -n -c 1 -W 3 192.168.60.5");
      const out = await sh(m.vm, `${R} conntrack -L`);
      assert.match(out, /icmp\s+1 \d+ src=10\.9\.0\.5 dst=192\.168\.60\.5 /, out);
      await sh(m.vm, `${R} iptables -F; ${R} iptables -t nat -F; ${R} iptables -t mangle -F`);
      await sh(m.vm, "ip netns exec hosta ping -n -c 1 -W 3 192.168.60.7");
      assert.match(await sh(m.vm, `${R} conntrack -L`), /dst=192\.168\.60\.7 /);
    } finally {
      await resetRouter();
    }
  });

  test("the limit and statistic matches, the DNAT target and the handout's other matches load in router", async () => {
    try {
      const rules = [
        // Unrelated ports and numbers: this test shows the matches and the target load, not any task's rules.
        "iptables -A INPUT -p udp --dport 9 -m limit --limit 3/minute --limit-burst 2 -j ACCEPT",
        "iptables -A INPUT -p udp --dport 9 -m statistic --mode random --probability 0.3 -j ACCEPT",
        "iptables -A INPUT -p udp --dport 9 -m statistic --mode nth --every 7 --packet 2 -j ACCEPT",
        "iptables -A INPUT -p icmp --icmp-type 13 -j ACCEPT",
        "iptables -A INPUT -p tcp --dport 9 --syn -m conntrack --ctstate NEW -j ACCEPT",
        "iptables -t nat -A PREROUTING -p udp --dport 9 -j DNAT --to-destination 192.168.60.99:9",
      ];
      for (const r of rules) await sh(m.vm, `${R} ${r}`);
      const listed = await sh(m.vm, `${R} iptables -t nat -L -n -v; ${R} iptables -L -n -v; ${R} iptables -m limit -h; ${R} iptables -m statistic -h`);
      assert.match(listed, /statistic mode nth every 7/, listed);
      assert.match(listed, /statistic mode random probability 0\.(29|30)/, listed);
      assert.match(listed, /limit: avg 3\/min burst 2/, listed);
      assert.match(listed, /to:192\.168\.60\.99:9/, listed);
    } finally {
      await resetRouter();
    }
  });

  test("the tasks' commands work: the 2.A rules keep telnet out but let a ping in", async () => {
    try {
      for (const r of [
        "iptables -A INPUT -p icmp --icmp-type echo-request -j ACCEPT",
        "iptables -A OUTPUT -p icmp --icmp-type echo-reply -j ACCEPT",
        "iptables -P OUTPUT DROP",
        "iptables -P INPUT DROP",
      ]) await sh(m.vm, `${R} ${r}`);
      assert.match(await sh(m.vm, "ip netns exec hosta ping -n -c 1 -W 3 10.9.0.11"), /1 received/);
      assert.equal(await connects("hosta", "10.9.0.11", 23), false);
    } finally {
      await resetRouter();
    }
    assert.ok(await connects("hosta", "10.9.0.11", 23), "the cleanup commands restore telnet");
  });

  for (const id of ["02", "03", "04", "05"]) {
    test(`check ${id} fails on a fresh lab`, async () => {
      const r = await runCheck(m, id);
      assert.equal(r.passed, false, r.hint);
      const left = await sh(m.vm, "ip netns exec host1 ss -Hltn | awk '{n = split($4, a, \":\"); if (a[n] == \"9099\") print}'");
      assert.equal(left.trim(), "", "the Check leaves no test server listening on host1");
    });
  }

  test("checks 02 to 05 reject a rule on any machine but router", async () => {
    // A rule that matches nothing the Check sends: it is the rule's presence that is refused.
    const harmless = "iptables -A INPUT -p udp --dport 9 -j ACCEPT";
    for (const host of ["hosta", "host1", "host2", "host3"]) {
      try {
        await sh(m.vm, `ip netns exec ${host} ${harmless}`);
        for (const id of ["02", "03", "04", "05"]) {
          const r = await runCheck(m, id);
          assert.equal(r.passed, false, `${host} ${id}`);
          assert.match(r.hint, new RegExp(`${host} has firewall or NAT rules`), `${host} ${id}: ${r.hint}`);
        }
      } finally {
        await sh(m.vm, `ip netns exec ${host} iptables -F`);
      }
    }
    try {
      await sh(m.vm, harmless);
      const r = await runCheck(m, "02");
      assert.match(r.hint, /The VM \(seed@VM\) has firewall or NAT rules/, r.hint);
    } finally {
      await sh(m.vm, "iptables -F");
    }
    try {
      await sh(m.vm, "ip netns exec host2 iptables -t nat -A PREROUTING -p udp --dport 9 -j ACCEPT");
      assert.match((await runCheck(m, "05")).hint, /host2 has firewall or NAT rules/);
    } finally {
      await sh(m.vm, "ip netns exec host2 iptables -t nat -F");
    }
  });

  test("checks reject a host made unreachable by other means, and a changed telnet service", async () => {
    const attempts: [string, string, RegExp][] = [
      ["ip netns exec host2 ip link set eth0 down", "ip netns exec host2 sh -c 'ip link set eth0 up; ip route add default via 192.168.60.11'", /host2's network interfaces/],
      ["ip netns exec host1 ip route add blackhole 10.9.0.5", "ip netns exec host1 ip route del blackhole 10.9.0.5", /host1's routes/],
      ["ip netns exec hosta ip route del 192.168.60.0/24", "ip netns exec hosta ip route add 192.168.60.0/24 via 10.9.0.11", /hosta's routes/],
      ["ip netns exec host3 ip rule add to 10.9.0.5 blackhole", "ip netns exec host3 ip rule del to 10.9.0.5 blackhole", /host3 has extra routing rules/],
      ["echo 'in.telnetd: 10.9.0.5' >> /etc/hosts.deny", "sed -i '/^in.telnetd: 10.9.0.5$/d' /etc/hosts.deny", /hosts\.allow or \/etc\/hosts\.deny/],
    ];
    for (const [add, undo, hint] of attempts) {
      try {
        await sh(m.vm, add);
        for (const id of ["02", "03", "04", "05"]) {
          const r = await runCheck(m, id);
          assert.equal(r.passed, false, `${add} ${id}`);
          assert.match(r.hint, hint, `${add} ${id}: ${r.hint}`);
        }
      } finally {
        await sh(m.vm, undo);
      }
    }
    // A telnet server that is down on an inside host is not router's doing.
    const pid = (await sh(m.vm, "cat /run/seed/inetd-host2.pid")).trim();
    try {
      await sh(m.vm, `kill ${pid}`);
      const r = await runCheck(m, "02");
      assert.equal(r.passed, false);
      assert.match(r.hint, /telnet server at 192\.168\.60\.6 does not answer from its own network/, r.hint);
    } finally {
      // The lab's own path, so the pid file names the new daemon.
      await sh(m.vm, ". /usr/local/lib/seed/lab.sh; sleep 0.5; seed_daemon inetd-host2 host2 / /usr/sbin/inetd -i; sleep 1");
      await sh(m.vm, "kill -0 $(cat /run/seed/inetd-host2.pid)");
    }
    assert.ok(await connects("host1", "192.168.60.6", 23), "host2's telnet server is back");
  });

  test("check 05 rejects datagrams that a relay on router forwards, and sending the data alone", async () => {
    // A user-space relay on router: datagrams arrive from router's own address, not from hosta.
    const relay = `
import socket, itertools
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
s.bind(("10.9.0.11", 8080))
out = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
for dest in itertools.cycle(["192.168.60.5", "192.168.60.6", "192.168.60.7"]):
    data, _ = s.recvfrom(2000)
    out.sendto(data, (dest, 8080))
`;
    await sh(m.vm, "cat > /tmp/relay.py", { input: new TextEncoder().encode(relay) });
    try {
      await sh(m.vm, "(setsid ip netns exec router python3 /tmp/relay.py >/dev/null 2>&1 </dev/null &); sleep 2");
      const r = await runCheck(m, "05");
      assert.equal(r.passed, false, r.hint);
      assert.match(r.hint, /host1 received 0 of 60/, r.hint);
    } finally {
      await sh(m.vm, "pkill -f 'python3 [/]tmp/relay'; rm -f /tmp/relay.py; true");
    }
    // Datagrams sent from hosta straight to the inside hosts (no translation) are not the check's own either.
    await sh(m.vm, "(for i in $(seq 200); do for a in 5 6 7; do echo x | ip netns exec hosta nc -u -w0 192.168.60.$a 8080; done; done >/dev/null 2>&1 </dev/null & echo $! >/tmp/ncloop.pid); true");
    try {
      assert.equal((await runCheck(m, "05")).passed, false);
    } finally {
      await sh(m.vm, "kill $(cat /tmp/ncloop.pid) 2>/dev/null; rm -f /tmp/ncloop.pid; true");
    }
  });

  test("check 04 fails when every ping is answered", async () => {
    const r = await runCheck(m, "04");
    assert.equal(r.passed, false);
    assert.match(r.hint, /All 20 pings .* got replies/, r.hint);
  });
});
