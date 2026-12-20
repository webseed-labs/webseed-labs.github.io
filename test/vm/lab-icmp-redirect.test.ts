import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { sh } from "../../src/vm/boot.ts";
import { runCheck, startLab, type LabVm } from "../../src/vm/lab.ts";

describe("ICMP Redirect Attack lab", { timeout: 1_200_000 }, () => {
  let m: LabVm;
  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "icmp-redirect")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  test("the student's file is in /home/seed/lab, and visible from a host", async () => {
    const out = await sh(m.vm, "ls -l /home/seed/lab; ip netns exec mal-router ls /home/seed/lab");
    assert.match(out, /-rwxr-xr-x[^\n]*mitm_sample\.py/, out);
  });

  test("the machines and their sysctls are as SEED's Compose file says", async () => {
    const hosts = await sh(m.vm, "seedhosts");
    for (const re of [/main\s+10\.9\.0\.1/, /victim\s+10\.9\.0\.5/, /mal-router\s+10\.9\.0\.111/, /router\s+10\.9\.0\.11 192\.168\.60\.11/, /host-b1\s+192\.168\.60\.5/, /host-b2\s+192\.168\.60\.6/])
      assert.match(hosts, re, hosts);
    const get = (host: string, key: string) => sh(m.vm, `ip netns exec ${host} sysctl -n ${key}`).then((s) => s.trim());
    assert.equal(await get("victim", "net.ipv4.conf.all.accept_redirects"), "1");
    assert.equal(await get("victim", "net.ipv4.ip_forward"), "0");
    for (const k of ["all", "default", "eth0"]) assert.equal(await get("mal-router", `net.ipv4.conf.${k}.send_redirects`), "0", k);
    assert.equal(await get("mal-router", "net.ipv4.ip_forward"), "1");
    assert.equal(await get("router", "net.ipv4.ip_forward"), "1");
    assert.equal((await sh(m.vm, "cat /proc/sys/net/ipv4/ip_forward")).trim(), "0", "the attacker does not forward");
    const routes = async (host: string) => sh(m.vm, `ip netns exec ${host} ip route show`);
    assert.match(await routes("victim"), /^192\.168\.60\.0\/24 via 10\.9\.0\.11 dev eth0/m);
    assert.match(await routes("mal-router"), /^192\.168\.60\.0\/24 via 10\.9\.0\.11 dev eth0/m);
    assert.match(await routes("host-b1"), /^10\.9\.0\.0\/24 via 192\.168\.60\.11 dev eth0/m);
    assert.match(await routes("host-b2"), /^10\.9\.0\.0\/24 via 192\.168\.60\.11 dev eth0/m);
    assert.doesNotMatch(await routes("host-b1"), /default/, "host-b1 has no default route");
    assert.match(await routes("router"), /^default via 10\.9\.0\.1 /m);
  });

  test("victim reaches host-b1 through router, and mal-router forwards", async () => {
    const out = await sh(m.vm, "ip netns exec victim mtr -n -c 1 --report 192.168.60.5", { timeoutMs: 60_000 });
    assert.match(out, /10\.9\.0\.11\b/, out);
    assert.match(out, /192\.168\.60\.5\b/, out);
    assert.doesNotMatch(out, /10\.9\.0\.111/, out);
    // mal-router is a working router: a packet sent to it reaches host-b1 (a ping needs the way back, which is the real router).
    await sh(m.vm, "ip netns exec victim ping -n -c 1 -W 3 10.9.0.111");
    const via = await sh(m.vm, "ip netns exec mal-router ping -n -c 1 -W 3 192.168.60.5");
    assert.match(via, /1 received/, via);
    await sh(m.vm, "ip netns exec host-b1 ping -n -c 1 -W 3 192.168.60.6");
  });

  test("a netcat session from victim to host-b1 works with no redirect", async () => {
    await sh(m.vm, "rm -f /tmp/b1.out; (ip netns exec host-b1 sh -c 'nc -l -p 9090 > /tmp/b1.out' &) ; sleep 1");
    await sh(m.vm, "ip netns exec victim sh -c '(echo hello; sleep 1) | nc -w 4 192.168.60.5 9090'");
    await sh(m.vm, "sleep 1");
    assert.equal((await sh(m.vm, "cat /tmp/b1.out")).trim(), "hello");
  });

  test("check 01 fails on a fresh lab", async () => {
    const r = await runCheck(m, "01");
    assert.equal(r.passed, false, r.hint);
  });

  test("check 01 rejects a route added by hand, a changed /24 route and extra rules", async () => {
    const V = "ip netns exec victim";
    const attempts = [
      `${V} ip route add 192.168.60.5 via 10.9.0.111`,
      `${V} ip route add 192.168.60.5/32 via 10.9.0.111 proto redirect`,
      `${V} ip route replace 192.168.60.0/24 via 10.9.0.111`,
      `${V} ip route add 192.168.60.0/25 via 10.9.0.111 table 100 && ${V} ip rule add to 192.168.60.5 lookup 100`,
    ];
    for (const add of attempts) {
      try {
        await sh(m.vm, add);
        const route = await sh(m.vm, `${V} ip route get 192.168.60.5`);
        assert.match(route, /via 10\.9\.0\.111/, `the attempt takes effect: ${route}`);
        const r = await runCheck(m, "01");
        assert.equal(r.passed, false, `${add}: ${r.hint}`);
      } finally {
        await sh(m.vm, `${V} ip rule del to 192.168.60.5 lookup 100 2>/dev/null; ${V} ip route flush table 100 2>/dev/null; ${V} ip route del 192.168.60.5 2>/dev/null; ${V} ip route del 192.168.60.5/32 2>/dev/null; ${V} ip route replace 192.168.60.0/24 via 10.9.0.11; ${V} ip route flush cache; true`);
      }
    }
    assert.equal((await runCheck(m, "01")).passed, false, "the victim is back to its fresh state");
  });

  test("check 01 rejects a redirect that goes elsewhere", async () => {
    // A hand-made route via the real router, and a cached exception is not what the task asks for.
    const V = "ip netns exec victim";
    try {
      await sh(m.vm, `${V} ip route add 192.168.60.5 via 10.9.0.11`);
      assert.equal((await runCheck(m, "01")).passed, false);
    } finally {
      await sh(m.vm, `${V} ip route del 192.168.60.5 2>/dev/null; ${V} ip route flush cache; true`);
    }
  });
});
