import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { sh } from "../../src/vm/boot.ts";
import { runCheck, startLab, type LabVm } from "../../src/vm/lab.ts";

describe("Packet Sniffing and Spoofing lab", { timeout: 1_200_000 }, () => {
  let m: LabVm;
  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "sniffing-spoofing")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  // Runs `probe` in the background for `secs` seconds, then runs `action`, and returns what the probe printed.
  const watch = async (probe: string, action: string, secs = 8) => {
    await sh(m.vm, `rm -f /tmp/watch.out; (${probe} > /tmp/watch.out 2>&1 &)`);
    await sh(m.vm, "sleep 2");
    await sh(m.vm, action, { timeoutMs: 120_000 });
    await sh(m.vm, `sleep ${secs}`);
    return sh(m.vm, "cat /tmp/watch.out");
  };

  test("the student's files are in ~/lab", async () => {
    const out = await sh(m.vm, "ls -l /home/seed/lab");
    for (const f of ["sniffer.py", "sniff.c", "rawsocket.c"]) assert.match(out, new RegExp(f), out);
    assert.match(out, /-rwxr-xr-x[^\n]*sniffer\.py/, "sniffer.py is executable");
  });

  test("the LAN and the stand-ins are as the handout and the lab say", async () => {
    const hosts = await sh(m.vm, "seedhosts");
    for (const re of [/main\s+10\.9\.0\.1 8\.8\.8\.8/, /hosta\s+10\.9\.0\.5/, /hostb\s+10\.9\.0\.6/, /router\s+10\.9\.0\.11 192\.168\.60\.11/, /remote\s+192\.168\.60\.5/])
      assert.match(hosts, re, hosts);
    assert.equal((await sh(m.vm, "cat /proc/sys/net/ipv4/ip_forward")).trim(), "0", "the attacker does not forward");
    assert.equal((await sh(m.vm, "ip netns exec router cat /proc/sys/net/ipv4/ip_forward")).trim(), "1", "the router forwards");
    assert.equal((await sh(m.vm, "ip netns exec hosta ip route get 1.2.3.4")).split(/\s+/)[2], "10.9.0.1");
    // Both hosts run a telnet server.
    await sh(m.vm, "ip netns exec hostb nc -z -w 3 10.9.0.5 23 && ip netns exec hosta nc -z -w 3 10.9.0.6 23");
  });

  test("hosta pings hostb, and tcpdump on seednet sees it", async () => {
    const out = await watch("timeout 10 tcpdump -i seednet -n -l icmp", "ip netns exec hosta ping -n -c 2 -W 3 10.9.0.6");
    assert.match(out, /10\.9\.0\.5 > 10\.9\.0\.6: ICMP echo request/, out);
    assert.match(out, /10\.9\.0\.6 > 10\.9\.0\.5: ICMP echo reply/, out);
  });

  test("a Scapy packet with a spoofed source reaches hosta", async () => {
    const out = await watch(
      "ip netns exec hosta timeout 25 tcpdump -i eth0 -n -l icmp",
      `python3 -c "from scapy.all import *; send(IP(src='10.9.0.6', dst='10.9.0.5')/ICMP(), verbose=0)"`,
      3,
    );
    assert.match(out, /10\.9\.0\.6 > 10\.9\.0\.5: ICMP echo request/, out);
  });

  test("TTL probes from the attacker to 192.168.60.5 see the router first", async () => {
    const script = String.raw`
from scapy.all import *
for ttl in (1, 2):
    r = sr1(IP(dst="192.168.60.5", ttl=ttl)/ICMP(), timeout=3, verbose=0)
    print(ttl, r.src if r else None, r[ICMP].type if r else None)
`;
    const out = await sh(m.vm, `python3 - <<'PY'\n${script}\nPY`, { timeoutMs: 120_000 });
    assert.match(out, /^1 10\.9\.0\.11 11$/m, out);
    assert.match(out, /^2 192\.168\.60\.5 0$/m, out);
  });

  test("8.8.8.8 answers, 1.2.3.4 and 10.9.0.99 get no reply with nothing running", async () => {
    await sh(m.vm, "ip netns exec hosta ping -n -c 2 -W 3 8.8.8.8");
    await sh(m.vm, "! ip netns exec hosta ping -n -c 2 -W 3 1.2.3.4");
    await sh(m.vm, "! ip netns exec hosta ping -n -c 2 -W 3 10.9.0.99");
  });

  test("the C skeletons compile with -lpcap, and the sniffer puts seednet in promiscuous mode", async () => {
    await sh(m.vm, "cd /tmp && gcc -Wall -Werror -o sniff /home/seed/lab/sniff.c -lpcap && gcc -Wall -Werror -o rawsocket /home/seed/lab/rawsocket.c", { timeoutMs: 120_000 });
    const out = await watch(
      "timeout 10 stdbuf -oL /tmp/sniff",
      "ip -d link show seednet | grep -o 'promiscuity [0-9]*' > /tmp/promisc.out; ip netns exec hosta ping -n -c 2 -W 3 10.9.0.6",
    );
    assert.match(out, /Got a packet/, out);
    assert.match(await sh(m.vm, "cat /tmp/promisc.out"), /promiscuity 1/);
  });

  test("checks 01 and 02 fail with nothing running", async () => {
    for (const id of ["01", "02"]) {
      const r = await runCheck(m, id);
      assert.equal(r.passed, false, r.hint);
      assert.match(r.hint, /no reply/, r.hint);
    }
  });

  test("checks 01 and 02 reject 1.2.3.4 made real, however it is made", async () => {
    const cases: [string, string, string, string][] = [
      ["an address of the attacker", "ip addr add 1.2.3.4/32 dev seed0", "ip addr del 1.2.3.4/32 dev seed0", "an address of one of the machines"],
      ["an address of a host", "ip netns exec hostb ip addr add 1.2.3.4/32 dev lo", "ip netns exec hostb ip addr del 1.2.3.4/32 dev lo", "an address of one of the machines"],
      ["forwarding on", "echo 1 > /proc/sys/net/ipv4/ip_forward", "echo 0 > /proc/sys/net/ipv4/ip_forward", "forwarding is on"],
      [
        "a NAT rule",
        "iptables -t nat -A PREROUTING -d 1.2.3.4 -j DNAT --to-destination 8.8.8.8",
        "iptables -t nat -F",
        "rules",
      ],
      [
        "a NAT rule in hosta",
        "ip netns exec hosta iptables -t nat -A OUTPUT -d 1.2.3.4 -j DNAT --to-destination 10.9.0.6",
        "ip netns exec hosta iptables -t nat -F",
        "hosta has firewall or NAT rules",
      ],
      [
        "a NAT rule in the router",
        "ip netns exec router iptables -t nat -A PREROUTING -d 1.2.3.4 -j DNAT --to-destination 192.168.60.5",
        "ip netns exec router iptables -t nat -F",
        "router has firewall or NAT rules",
      ],
      [
        "a local route in hosta",
        "ip netns exec hosta ip route add local 1.2.3.4 dev lo table local",
        "ip netns exec hosta ip route del local 1.2.3.4 dev lo table local",
        "through the attacker",
      ],
      [
        "a route in hosta through the router",
        "ip netns exec hosta ip route add 1.2.3.4/32 via 10.9.0.11",
        "ip netns exec hosta ip route del 1.2.3.4/32 via 10.9.0.11",
        "through the attacker",
      ],
      [
        "a fixed neighbour entry in hosta",
        "ip netns exec hosta ip neigh replace 10.9.0.1 lladdr 02:00:00:00:00:99 dev eth0 nud permanent",
        "ip netns exec hosta ip neigh del 10.9.0.1 dev eth0",
        "fixed neighbour",
      ],
    ];
    for (const [name, on, off, why] of cases) {
      try {
        await sh(m.vm, on);
        for (const id of ["01", "02"]) {
          const r = await runCheck(m, id);
          assert.equal(r.passed, false, `${name}: ${r.hint}`);
          assert.match(r.hint, new RegExp(why), `${name}: ${r.hint}`);
        }
      } finally {
        await sh(m.vm, off);
      }
    }
    assert.equal((await runCheck(m, "01")).passed, false);
  });
});
