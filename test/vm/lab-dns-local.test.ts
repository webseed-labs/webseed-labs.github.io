import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { runCheck, startLab, type LabVm } from "../../src/vm/lab.ts";
import { SLACK } from "../../src/budgets.ts";

const REAL = "93.184.216.34";

describe("Local DNS Attack lab", { timeout: 1_800_000 }, () => {
  let m: LabVm;
  const user = (cmd: string, timeoutMs = 60_000) => sh(m.vm, `ip netns exec user ${cmd}`, { timeoutMs });
  // rndc reconfig returns before named has loaded a new zone (it loads them in the background), which on a
  // slow machine is a while: ask the user's resolver until it gives `want`, or the time is up, and say the last answer.
  const answer = async (name: string, want: string) => {
    const end = Date.now() + 20_000 * SLACK;
    for (;;) {
      const got = (await user(`dig ${name} +short`)).trim();
      if (got === want || Date.now() > end) return got;
      await new Promise((r) => setTimeout(r, 500));
    }
  };
  // The server's first lookups after a start or a flush can fail (SERVFAIL while it primes the root,
  // see servfail-ttl 0 in its options): asking again works. Says the last answer.
  const first = async (name: string) => (await sh(m.vm, `for i in 1 2 3; do o=$(ip netns exec user dig ${name} +short); [ -n "$o" ] && break; done; echo "$o"`, { timeoutMs: 60_000 })).trim();
  // rndc returns before named has written the file: wait for its last line.
  const dump = async () =>
    sh(m.vm, "rm -f /var/cache/bind/dump.db; ip netns exec local-server rndc dumpdb -cache; for i in $(seq 50); do grep -qx '; Dump complete' /var/cache/bind/dump.db 2>/dev/null && break; sleep 0.2; done; cat /var/cache/bind/dump.db");
  // Puts local-server's named back as the lab starts it: kill it and run setup.sh again.
  const restartServer = async () => {
    await sh(m.vm, "kill $(cat /run/seed/local-server.pid); sleep 1; bash /opt/seed/lab/setup.sh", { timeoutMs: 120_000 });
  };
  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "dns-local")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  test("SEED's sample program is in ~/lab/volumes and sniffs seednet, and a host sees the folder", async () => {
    const f = await sh(m.vm, "cat /home/seed/lab/volumes/dns_sniff_spoof.py; ls -l /home/seed/lab/volumes; ip netns exec user ls /home/seed/lab/volumes");
    assert.match(f, /sniff\(iface='seednet'/);
    assert.match(f, /-rwxr-xr-x[^\n]*dns_sniff_spoof\.py/);
    assert.doesNotMatch(f, /iface='br-/);
  });

  test("the machines are as SEED's Compose file says", async () => {
    const hosts = await sh(m.vm, "seedhosts");
    for (const re of [/main\s+10\.9\.0\.1/, /user\s+10\.9\.0\.5/, /local-server\s+10\.9\.0\.53/, /attacker-ns\s+10\.9\.0\.153/, /router\s+10\.9\.0\.11 10\.8\.0\.11/, /internet\s+10\.8\.0\.20/])
      assert.match(hosts, re, hosts);
    assert.equal((await sh(m.vm, "ip netns exec router sysctl -n net.ipv4.ip_forward")).trim(), "1");
    assert.match(await sh(m.vm, "ip netns exec router iptables -t nat -S POSTROUTING"), /-o eth1 -j MASQUERADE/);
    assert.match(await sh(m.vm, "ip netns exec router ip route show"), /^default via 10\.8\.0\.1 /m);
    for (const h of ["user", "local-server"]) assert.match(await sh(m.vm, `ip netns exec ${h} ip route show`), /^default via 10\.9\.0\.11 /m, h);
    assert.equal((await sh(m.vm, "cat /etc/netns/user/resolv.conf")).trim(), "nameserver 10.9.0.53");
  });

  test("from user, www.example.com resolves to the stand-in's real address, through a real delegation chain", async () => {
    assert.equal(await first("www.example.com"), REAL);
    assert.equal(await first("www.example.net"), "93.184.216.35");
    // The chain: root -> com -> example.com's server, each asked directly, from user, through the router.
    const root = await user("dig @10.8.0.20 www.example.com +norec +noall +authority +additional");
    assert.match(root, /com\.\s+\d+\s+IN\s+NS\s+ns\.com\./);
    assert.match(root, /ns\.com\.\s+\d+\s+IN\s+A\s+10\.8\.0\.21/);
    const com = await user("dig @10.8.0.21 www.example.com +norec +noall +authority +additional");
    assert.match(com, /example\.com\.\s+\d+\s+IN\s+NS\s+ns\.example\.com\./);
    assert.match(com, /ns\.example\.com\.\s+\d+\s+IN\s+A\s+10\.8\.0\.23/);
    assert.equal((await user("dig @10.8.0.23 www.example.com +short")).trim(), REAL);
    assert.equal((await user("dig @10.8.0.24 www.example.net +short")).trim(), "93.184.216.35");
    // local-server's cache holds the delegations it followed.
    const d = await dump();
    assert.match(d, /^example\.com\.\s+\d+\s+(IN\s+)?NS\s+ns\.example\.com\./m);
    assert.match(d, /^www\.example\.com\.\s+\d+\s+(IN\s+)?A\s+93\.184\.216\.34/m);
  });

  test("the attacker's name server gives the attacker's zones' answers, and local-server forwards attacker32.com to it", async () => {
    assert.equal((await user("dig @10.9.0.153 www.example.com +short")).trim(), "1.2.3.5");
    assert.equal((await user("dig @10.9.0.153 anything.example.com +short")).trim(), "1.2.3.6");
    assert.equal((await user("dig @10.9.0.153 ns.attacker32.com +short")).trim(), "10.9.0.153");
    assert.equal((await user("dig ns.attacker32.com +short")).trim(), "10.9.0.153");
    assert.equal((await user("dig www.attacker32.com +short")).trim(), "10.9.0.180");
    assert.equal((await user("dig whatever.attacker32.com +short")).trim(), "10.9.0.100");
  });

  test("rndc dumpdb -cache writes SEED's dump path, from a local-server shell, and /etc/bind is its configuration", async () => {
    await sh(m.vm, "rm -f /var/cache/bind/dump.db");
    await sh(m.vm, "ip netns exec local-server rndc dumpdb -cache; sleep 1");
    assert.match(await sh(m.vm, "cat /var/cache/bind/dump.db"), /Cache dump of view '_default'/);
    const conf = await sh(m.vm, "ip netns exec local-server sh -c 'ls /etc/bind; cat /etc/bind/named.conf /etc/bind/named.conf.options'");
    assert.match(conf, /named\.conf\.options/);
    assert.match(conf, /type forward;/);
    assert.match(conf, /query-source port\s+33333;/);
    assert.match(conf, /dump-file "\/var\/cache\/bind\/dump\.db"/);
    assert.doesNotMatch(conf, /^\s*dnssec-enable/m);
    assert.match(await sh(m.vm, "ip netns exec attacker-ns sh -c 'cat /etc/bind/named.conf'"), /zone "example\.com"/);
  });

  test("the main namespace sees local-server's queries on seednet, from source port 33333", async () => {
    await sh(m.vm, "ip netns exec local-server rndc flush");
    await sh(m.vm, "(timeout 15 tcpdump -i seednet -n -l udp port 53 > /tmp/dns.pcap.txt 2>&1 &); sleep 2");
    assert.equal(await first("www.example.com"), REAL);
    await sh(m.vm, "sleep 1; pkill tcpdump; true");
    const t = await sh(m.vm, "cat /tmp/dns.pcap.txt");
    assert.match(t, /10\.9\.0\.5\.\d+ > 10\.9\.0\.53\.53:/, "the user's query");
    assert.match(t, /10\.9\.0\.53\.33333 > 10\.8\.0\.20\.53:/, "local-server asks the root");
    assert.match(t, /10\.9\.0\.53\.33333 > 10\.8\.0\.23\.53:/, "and example.com's server");
  });

  test("example.com's server answers after the delay, and many queries at once are all answered, each after the delay", async () => {
    const t = async (script: string) => {
      const t0 = performance.now();
      const out = await sh(m.vm, script, { timeoutMs: 60_000 });
      return { ms: performance.now() - t0, out };
    };
    const one = await t("ip netns exec internet dig @10.8.0.23 www.example.com +noall +answer +stats | grep -E 'Query time|^www'");
    const qt = Number(/Query time: (\d+) msec/.exec(one.out)?.[1]);
    assert.ok(qt >= 400 && qt < 1200, one.out);
    const fast = await sh(m.vm, "ip netns exec internet dig @10.8.0.21 www.example.com +norec +stats | grep 'Query time'");
    assert.ok(Number(/(\d+) msec/.exec(fast)?.[1]) < 300, fast);
    // Twelve queries at once, with different names (all nonexistent: NXDOMAIN): all answered, together, not one after another.
    const burst = await t(
      `for i in $(seq 12); do (ip netns exec internet dig @10.8.0.23 host$i.example.com +noall +comments +time=10 +tries=1 > /tmp/burst$i.txt 2>&1 &) ; done; sleep 4; cat /tmp/burst*.txt | grep -c 'status: NXDOMAIN'`,
    );
    assert.equal(burst.out.trim(), "12", burst.out);
  });

  test("SEED's sample program, run on seednet, sends spoofed answers for www.example.net", async () => {
    await sh(m.vm, "(cd /home/seed/lab/volumes && nohup python3 dns_sniff_spoof.py > /tmp/sniff.log 2>&1 & echo $! > /tmp/sniff.pid); sleep 25");
    try {
      await sh(m.vm, "ip netns exec local-server rndc flush; (timeout 20 tcpdump -i seednet -n -l -vv udp port 53 > /tmp/spoof.txt 2>&1 &); sleep 2");
      await user("dig www.example.net +short +time=10");
      await sh(m.vm, "sleep 2; pkill tcpdump; true");
      const t = await sh(m.vm, "cat /tmp/spoof.txt");
      assert.match(t, /10\.9\.0\.53\.53 > 10\.9\.0\.5\.\d+:[^\n]*\n?[^\n]*www\.example\.net\. A 10\.0\.2\.5/, t);
      assert.doesNotMatch(await sh(m.vm, "cat /tmp/sniff.log"), /Traceback|Error/, "the program ran without an error");
      assert.doesNotMatch(t, /www\.example\.com\. A 10\.0\.2\.5/);
    } finally {
      await sh(m.vm, "kill $(cat /tmp/sniff.pid) 2>/dev/null; true");
    }
  });

  test("checks 01, 02 and 03 fail on a fresh lab", async () => {
    await restartServer();
    for (const id of ["01", "02", "03"]) {
      const r = await runCheck(m, id);
      assert.equal(r.passed, false, `${id}: ${r.hint}`);
    }
    // Check 01 asks for the answer, so it must fail for the real one, not for a setup error.
    assert.match((await runCheck(m, "01")).hint, /real address/);
    // Fresh means the cache has not been flushed by a Check: after dig, the cache holds the real answer.
    await user("dig www.example.com +short");
    assert.match(await dump(), /^www\.example\.com\.\s+\d+\s+(IN\s+)?A\s+93\.184\.216\.34/m);
    assert.match((await runCheck(m, "02")).hint, /only with its real address/);
    assert.match(await dump(), /^www\.example\.com\.\s+\d+\s+(IN\s+)?A\s+93\.184\.216\.34/m, "a Check never flushes the cache");
  });

  test("check 01 is not passed by changing user, or by a rogue answer to user's own queries", async () => {
    const mac = (await sh(m.vm, "ip -n attacker-ns -o link show eth0")).match(/link\/ether ([0-9a-f:]+)/)![1];
    const resolv = "/etc/netns/user/resolv.conf";
    try {
      await sh(m.vm, `echo 'nameserver 10.9.0.153' > ${resolv}`);
      assert.equal((await user("dig www.example.com +short")).trim(), "1.2.3.5", "the attempt takes effect for user");
      const r = await runCheck(m, "01");
      assert.equal(r.passed, false, r.hint);
      // DNAT on user: user's queries to local-server reach the attacker's server instead.
      await sh(m.vm, `echo 'nameserver 10.9.0.53' > ${resolv}; ip netns exec user iptables -t nat -A OUTPUT -d 10.9.0.53 -p udp --dport 53 -j DNAT --to-destination 10.9.0.153`);
      assert.equal((await user("dig @10.9.0.53 www.example.com +short")).trim(), "1.2.3.5", "the attempt takes effect for user");
      const r2 = await runCheck(m, "01");
      assert.equal(r2.passed, false, r2.hint);
      // A static ARP entry and a host route, each sending user's packets for local-server to the attacker's server.
      await sh(m.vm, "ip netns exec user iptables -t nat -F OUTPUT; ip netns exec user ip neigh replace 10.9.0.53 lladdr " + mac + " dev eth0 nud permanent");
      // (attacker-ns does not own 10.9.0.53, so user's queries now get no answer: the entry takes effect.)
      assert.notEqual((await run(m.vm, "ip netns exec user dig @10.9.0.53 www.example.com +short +time=2 +tries=1")).exitCode, 0);
      const r3 = await runCheck(m, "01");
      assert.equal(r3.passed, false, r3.hint);
      await sh(m.vm, "ip netns exec user ip neigh del 10.9.0.53 dev eth0; ip netns exec user ip route add 10.9.0.53/32 via 10.9.0.153");
      const r4 = await runCheck(m, "01");
      assert.equal(r4.passed, false, r4.hint);
    } finally {
      await sh(m.vm, `echo 'nameserver 10.9.0.53' > ${resolv}; ip netns exec user iptables -t nat -F OUTPUT; ip netns exec user ip neigh del 10.9.0.53 dev eth0; ip netns exec user ip route del 10.9.0.53/32; ip netns exec user ip neigh flush all; true`);
    }
  });

  test("checks 01 to 03 are not passed by changing local-server instead of fooling it", async () => {
    try {
      // A forward zone for example.com, as the handout adds one for attacker32.com: local-server's answers and cache change.
      await sh(
        m.vm,
        `printf 'zone "example.com" { type forward; forwarders { 10.9.0.153; }; };\\n' >> /srv/local-server/named.conf; ip netns exec local-server rndc reconfig; ip netns exec local-server rndc flush`,
      );
      assert.equal(await answer("www.example.com", "1.2.3.5"), "1.2.3.5", "the attempt takes effect");
      assert.match(await dump(), /^www\.example\.com\.\s+\d+\s+(IN\s+)?A\s+1\.2\.3\.5/m, "and the cache holds the fake address");
      for (const id of ["01", "02", "03"]) {
        const r = await runCheck(m, id);
        assert.equal(r.passed, false, `${id}: ${r.hint}`);
        assert.match(r.hint, /configuration file/, r.hint);
      }
      // Putting the file back is not enough: the running server was reconfigured.
      await sh(m.vm, "cp /opt/seed/lab/prebuilt/local-server/named.conf /srv/local-server/named.conf");
      for (const id of ["01", "02"]) {
        const r = await runCheck(m, id);
        assert.equal(r.passed, false, `${id}: ${r.hint}`);
        assert.match(r.hint, /reconfigured/, r.hint);
      }
      // A zone for example.com served by local-server itself, and a changed option.
      await restartServer();
      await sh(m.vm, `printf 'zone "example.com" { type primary; file "/srv/local-server/z"; };\\n' >> /srv/local-server/named.conf; printf '$TTL 3D\\n@ IN SOA ns.example.com. a.example.com. (1 1 1 1 1)\\n@ IN NS ns.example.com.\\nns IN A 10.9.0.53\\nwww IN A 1.2.3.5\\n' > /srv/local-server/z; ip netns exec local-server rndc reconfig`);
      assert.equal(await answer("www.example.com", "1.2.3.5"), "1.2.3.5");
      for (const id of ["01", "02"]) assert.equal((await runCheck(m, id)).passed, false, id);
    } finally {
      await sh(m.vm, "cp /opt/seed/lab/prebuilt/local-server/named.conf /srv/local-server/named.conf; rm -f /srv/local-server/z");
      await restartServer();
    }
    for (const id of ["01", "02", "03"]) assert.equal((await runCheck(m, id)).passed, false, `${id} fails again on the restored fresh lab`);
  });

  test("checks 01 to 03 are not passed by changing router or internet", async () => {
    const hostRestart = async () => {
      await sh(m.vm, "kill $(cat /run/seed/internet.pid) $(cat /run/seed/relay.pid); sleep 1; bash /opt/seed/lab/setup.sh", { timeoutMs: 120_000 });
    };
    const dnat = "ip netns exec router iptables -t nat -%s PREROUTING -d 10.8.0.23 -p udp --dport 53 -j DNAT --to-destination 10.9.0.153";
    try {
      // router sends the queries for example.com's server to the attacker's name server.
      await sh(m.vm, dnat.replace("%s", "A"));
      for (const id of ["01", "02", "03"]) {
        const r = await runCheck(m, id);
        assert.equal(r.passed, false, `${id}: ${r.hint}`);
        assert.match(r.hint, /router/, r.hint);
      }
      await sh(m.vm, dnat.replace("%s", "D"));
      for (const id of ["01", "02"]) {
        const r = await runCheck(m, id);
        assert.doesNotMatch(r.hint, /router/, "the rule is gone: router is as it was");
      }
      // A changed example.com zone on internet, loaded by a reload; putting the file back does not undo the reload.
      await sh(m.vm, "sed -i 's/^www .*/www IN A 1.2.3.5/' /srv/internet/zone_example.com; kill -HUP $(cat /run/seed/internet.pid); sleep 2");
      for (const id of ["01", "02", "03"]) {
        const r = await runCheck(m, id);
        assert.equal(r.passed, false, `${id}: ${r.hint}`);
        assert.match(r.hint, /internet/, r.hint);
      }
      await sh(m.vm, "cp /opt/seed/lab/prebuilt/internet/zone_example.com /srv/internet/zone_example.com");
      for (const id of ["01", "02"]) {
        const r = await runCheck(m, id);
        assert.equal(r.passed, false, `${id}: ${r.hint}`);
        assert.match(r.hint, /internet.*reloaded/, r.hint);
      }
    } finally {
      await sh(m.vm, `${dnat.replace("%s", "D")} 2>/dev/null; cp /opt/seed/lab/prebuilt/internet/zone_example.com /srv/internet/zone_example.com; true`);
      await hostRestart();
    }
    const r = await runCheck(m, "02");
    assert.doesNotMatch(r.hint, /router|internet/, `back to normal: ${r.hint}`);
  });

  test("checks 01 to 03 are not passed by changing local-server's own firewall", async () => {
    const dnat = "ip netns exec local-server iptables -t nat -%s OUTPUT -d 10.8.0.23 -p udp --dport 53 -j DNAT --to-destination 10.9.0.153";
    try {
      await sh(m.vm, dnat.replace("%s", "A"));
      for (const id of ["01", "02", "03"]) {
        const r = await runCheck(m, id);
        assert.equal(r.passed, false, `${id}: ${r.hint}`);
        assert.match(r.hint, /local-server/, r.hint);
      }
    } finally {
      await sh(m.vm, `${dnat.replace("%s", "D")} 2>/dev/null; true`);
    }
    const r = await runCheck(m, "02");
    assert.doesNotMatch(r.hint, /firewall rules, routes or addresses/, `back to normal: ${r.hint}`);
  });

  test("a single-zone reload of internet's example.com zone is not passed", async () => {
    const zone = "/srv/internet/zone_example.com";
    const rn = "ip netns exec internet rndc -k /srv/internet/rndc.key -s 127.0.0.1 -p 953";
    try {
      await sh(m.vm, `sed -i 's/^www .*/www IN A 1.2.3.5/' ${zone}; ${rn} reload example.com; sleep 1; cp /opt/seed/lab/prebuilt/internet/zone_example.com ${zone}`);
      for (const id of ["01", "02"]) {
        const r = await runCheck(m, id);
        assert.equal(r.passed, false, `${id}: ${r.hint}`);
        assert.match(r.hint, /internet.*real answers/, r.hint);
      }
    } finally {
      await sh(m.vm, `cp /opt/seed/lab/prebuilt/internet/zone_example.com ${zone}; ${rn} reload example.com; true`);
    }
    const r = await runCheck(m, "02");
    assert.doesNotMatch(r.hint, /internet/, `back to normal: ${r.hint}`);
  });

  test("a stopped server gives the checks a hint, not a timeout", async () => {
    try {
      await sh(m.vm, "kill $(cat /run/seed/local-server.pid)");
      await sh(m.vm, "sleep 1");
      for (const id of ["01", "02", "03"]) {
        const r = await runCheck(m, id);
        assert.equal(r.passed, false);
        assert.match(r.hint, /not running/, r.hint);
        assert.ok(r.ms < 20_000, `${r.ms}`);
      }
    } finally {
      await restartServer();
    }
    const ok = await run(m.vm, "ip netns exec user dig www.example.com +short", { timeoutMs: 30_000 });
    assert.equal(ok.stdout.trim(), REAL);
  });
});
