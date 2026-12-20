import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BUDGET, SLACK } from "../../src/budgets.ts";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { runCheck, startLab, type LabVm } from "../../src/vm/lab.ts";

const HOSTS: Record<string, string> = { "example-edu": "10.9.0.65", "edu-server": "10.9.0.60", "root-server": "10.9.0.30", "local-dns": "10.9.0.53" };
// A dummy chain of servers, to try the Checks' rules on: a root, a TLD "zz" and a domain "a.zz", each at an
// address that is not one of the lab's servers (an extra address on the host of the lab's server), and a dummy
// local server (an extra address on local-dns). The lab's own zones, delegations, hints and resolver setting
// are the students' answers: these tests never write them.
const D_ROOT = "10.9.0.130";
const D_TLD = "10.9.0.131";
const D_DOM = "10.9.0.132";
const D_LOCAL = "10.9.0.133";
const DUMMY_ADDRS: Array<[string, string]> = [["root-server", D_ROOT], ["edu-server", D_TLD], ["example-edu", D_DOM], ["local-dns", D_LOCAL]];
// The library's rule behind each Check, on the dummy names and servers. The Checks themselves (checks/0N.sh) always use the lab's.
const DUMMY_BODY: Record<string, string> = {
  "01": 'verify_hosts; authoritative $A_DOM www.a.zz "The a.zz server"',
  "02": 'verify_hosts; refers $A_TLD www.a.zz a.zz $A_DOM "The zz server"',
  "04": 'verify_hosts; refers $A_ROOT www.a.zz zz $A_TLD "The root server"',
  "05": "verify_hosts; check_chain www.a.zz zz a.zz; check_resolver www.a.zz zz a.zz",
  "06": "verify_hosts; check_chain www.a.zz zz a.zz; check_resolver www.a.zz zz a.zz; check_vm_resolver www.a.zz a.zz",
};

describe("DNS in a Box lab", { timeout: 1_800_000 }, () => {
  let m: LabVm;
  const inHost = (h: string, cmd: string, timeoutMs = 60_000) => sh(m.vm, `ip netns exec ${h} ${cmd}`, { timeoutMs });
  const dig = (args: string) => sh(m.vm, `dig ${args} +time=3 +tries=1`, { timeoutMs: 60_000 });
  // Runs the library's rule for one Check on the dummy chain. Returns its exit code and output.
  const dummyCheck = async (id: string) => {
    const script = `. /opt/seed/lab/lib/dns.sh\nA_ROOT=${D_ROOT} A_TLD=${D_TLD} A_DOM=${D_DOM} A_LOCAL=${D_LOCAL}\n${DUMMY_BODY[id]}`;
    const r = await run(m.vm, `bash 2>&1 <<'WSEOF'\n${script}\nWSEOF`, { timeoutMs: 60_000 });
    return { passed: r.exitCode === 0, out: r.stdout };
  };
  // The dummy servers' addresses: added to (or removed from) the lab's hosts; named finds them with rndc scan.
  const dummyAddrs = async (add: boolean) => {
    for (const [h, a] of DUMMY_ADDRS) {
      const dev = (await sh(m.vm, `ip -n ${h} -4 -o addr show | awk '$4 ~ /^10\\.9\\.0\\.[0-9]+\\/24$/ { print $2; exit }'`)).trim();
      await sh(m.vm, `ip -n ${h} addr ${add ? "add" : "del"} ${a}/24 dev ${dev} || true`);
      await sh(m.vm, `ip netns exec ${h} rndc scan`);
    }
  };
  const bind = (h: string) => `/etc/netns/${h}/bind`;
  const write = (h: string, file: string, text: string, append = false) =>
    sh(m.vm, `cat ${append ? ">>" : ">"} ${bind(h)}/${file} <<'WSEOF'\n${text}\nWSEOF`);
  // The students' files, saved and put back after a test that writes dummy zones. (The folders themselves stay:
  // a running named and the host's shells have them mounted.)
  const save = () => sh(m.vm, "tar -C /etc/netns -cf /tmp/bind.tar example-edu edu-server root-server local-dns");
  const restore = async () => {
    await sh(m.vm, "for h in example-edu edu-server root-server local-dns; do find /etc/netns/$h/bind -mindepth 1 -delete; done; tar -C /etc/netns -xf /tmp/bind.tar");
    for (const h of Object.keys(HOSTS)) await sh(m.vm, `ip netns exec ${h} rndc reconfig; ip netns exec ${h} rndc reload; true`);
    await dummyAddrs(false);
    await sh(m.vm, "ip netns exec local-dns rndc flush");
  };

  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "dns-in-a-box")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
    await save();
  });
  after(async () => {
    await m?.close();
  });

  // The dummy chain: root-server delegates zz to edu-server, which serves zz and delegates a.zz to
  // example-edu, which serves a.zz. local-dns's hints name root-server.
  const zzZone = (tail: string) => `$TTL 3600\n@ IN SOA ns.zz. admin.zz. (1 8H 2H 4W 1D)\n@ IN NS ns.zz.\nns IN A ${D_TLD}\n${tail}`;
  const buildDummy = async () => {
    await dummyAddrs(true);
    await write("root-server", "root.db", `\nzz. IN NS ns.zz.\nns.zz. IN A ${D_TLD}`, true);
    await write("edu-server", "zz.db", zzZone(`a IN NS ns.a.zz.\nns.a IN A ${D_DOM}`));
    await write("edu-server", "named.conf.seedlabs", 'zone "zz" { type master; file "/etc/bind/zz.db"; };', true);
    await write("example-edu", "a.zz.db", `$TTL 3600\n@ IN SOA ns.a.zz. admin.a.zz. (1 8H 2H 4W 1D)\n@ IN NS ns.a.zz.\n@ IN A 9.9.9.8\nns IN A ${D_DOM}\nwww IN A 9.9.9.9`);
    await write("example-edu", "named.conf.seedlabs", 'zone "a.zz" { type master; file "/etc/bind/a.zz.db"; };', true);
    await write("local-dns", "root.hints", `.  3600000  NS  rr1.zroot.\nrr1.zroot.  3600000  A  ${D_ROOT}`);
    await inHost("root-server", "rndc reload");
    await inHost("edu-server", "rndc reconfig");
    await inHost("example-edu", "rndc reconfig");
    await inHost("local-dns", "rndc reload");
  };

  test("the machines are as SEED's Compose file says", async () => {
    const hosts = await sh(m.vm, "seedhosts");
    for (const [h, a] of Object.entries(HOSTS)) assert.match(hosts, new RegExp(`${h}\\s+${a.replace(/\./g, "\\.")}`), hosts);
    assert.match(hosts, /main\s+10\.9\.0\.1/);
    const lab = await loadLab(join(LABS_DIR, "dns-in-a-box"));
    for (const h of Object.keys(HOSTS)) assert.match(h, /^[a-z][a-z0-9-]{0,11}$/);
    assert.deepEqual(lab.manifest.tasks.map((t) => t.id), ["01", "02", "04", "05", "06", "07"]);
    assert.match(await sh(m.vm, "cat /etc/hosts"), /10\.9\.0\.53\s+local-dns/);
  });

  test("each host has its own /etc/bind, and the four named run at once with their own pid files and keys", async () => {
    // A zone nobody uses, written into one host's /etc/bind: only that host's named serves it.
    await write("example-edu", "dummy1.db", "$TTL 60\n@ IN SOA ns.dummy1. a.dummy1. (1 1 1 1 1)\n@ IN NS ns.dummy1.\nns IN A 10.9.0.65\nhost IN A 7.7.7.1");
    await write("example-edu", "named.conf.seedlabs", 'zone "dummy1" { type master; file "/etc/bind/dummy1.db"; };', true);
    await write("root-server", "dummy2.db", "$TTL 60\n@ IN SOA ns.dummy2. a.dummy2. (1 1 1 1 1)\n@ IN NS ns.dummy2.\nns IN A 10.9.0.30\nhost IN A 7.7.7.2");
    await write("root-server", "named.conf.local", 'zone "dummy2" { type master; file "/etc/bind/dummy2.db"; };', true);
    try {
      await inHost("example-edu", "rndc reconfig");
      await inHost("root-server", "rndc reconfig");
      assert.equal((await dig("@10.9.0.65 host.dummy1 +short")).trim(), "7.7.7.1");
      assert.equal((await dig("@10.9.0.30 host.dummy2 +short")).trim(), "7.7.7.2");
      assert.match(await dig("@10.9.0.65 host.dummy2 +noall +comments"), /status: REFUSED/);
      assert.equal((await dig("@10.9.0.30 host.dummy1 +short")).trim(), "", "the root zone has no such name");
      // A host's shell and its server see the host's own folder as /etc/bind; the main namespace's /etc/bind is Debian's.
      assert.match(await inHost("example-edu", "ls /etc/bind"), /dummy1\.db/);
      assert.doesNotMatch(await inHost("root-server", "ls /etc/bind"), /dummy1\.db/);
      assert.match(await inHost("root-server", "ls /etc/bind"), /dummy2\.db/);
      assert.doesNotMatch(await sh(m.vm, "ls /etc/bind"), /dummy[12]\.db/);
      // Four named, each with its own pid file (the pid in it is a named in that host), session key and working directory.
      const pids = new Set<string>();
      for (const [h, a] of Object.entries(HOSTS)) {
        const pid = (await inHost(h, "cat /etc/bind/named.pid")).trim();
        assert.match(pid, /^\d+$/);
        pids.add(pid);
        assert.equal((await sh(m.vm, `cat /proc/${pid}/comm`)).trim(), "named");
        assert.equal((await sh(m.vm, `readlink /proc/${pid}/ns/net`)).trim(), (await sh(m.vm, `readlink /proc/self/fd/0 >/dev/null 2>&1; ip netns exec ${h} readlink /proc/self/ns/net`)).trim());
        assert.match(await inHost(h, "ls /etc/bind"), /session\.key/);
        const st = await inHost(h, "rndc status");
        assert.match(st, /configuration file: \/etc\/bind\/named\.conf/);
        assert.match(await inHost(h, "ss -Hlun"), new RegExp(`${a.replace(/\./g, "\\.")}:53`));
      }
      assert.equal(pids.size, 4);
      assert.equal((await sh(m.vm, "pgrep -x named | wc -l")).trim(), "4");
      // The student's edits stay when setup.sh runs again.
      await sh(m.vm, "bash /opt/seed/lab/setup.sh", { timeoutMs: 120_000 });
      assert.match(await inHost("example-edu", "ls /etc/bind"), /dummy1\.db/);
      assert.equal((await dig("@10.9.0.65 host.dummy1 +short")).trim(), "7.7.7.1");
      assert.equal((await sh(m.vm, "pgrep -x named | wc -l")).trim(), "4");
    } finally {
      await restore();
    }
  });

  test("SEED's files are in place, with the WebSeed changes", async () => {
    const ex = await inHost("example-edu", "sh -c 'cat /etc/bind/example.edu.db; cat /etc/bind/named.conf.seedlabs'");
    assert.match(ex, /ns\.example\.edu\s+IN\s+A\s+1\.2\.3\.4/);
    assert.match(ex, /xyz\s+IN\s+A\s+1\.2\.3\.6/);
    assert.doesNotMatch(ex, /zone "example\.edu"/);
    assert.match(await inHost("edu-server", "sh -c 'cat /etc/bind/edu.db /etc/bind/named.conf.seedlabs'"), /ns1\.syr\.edu\.\s+IN\s+A\s+128\.230\.12\.8[\s\S]*zone "edu"/);
    assert.match(await inHost("root-server", "cat /etc/bind/root.db"), /a\.gtld-servers\.net\.\s+IN\s+A\s+192\.5\.6\.30/);
    assert.equal((await inHost("local-dns", "cat /etc/bind/root.hints")).trim(), "");
    for (const h of Object.keys(HOSTS)) {
      const o = await inHost(h, "cat /etc/bind/named.conf.options");
      assert.doesNotMatch(o, /^\s*dnssec-enable/m);
      assert.match(o, /recursion (yes|no);/);
    }
    assert.match(await inHost("local-dns", "cat /etc/bind/named.conf.options"), /recursion yes;/);
    assert.match(await inHost("edu-server", "cat /etc/bind/named.conf.options"), /recursion no;/);
    // SEED's tools work as in the handout: rndc with no options, dumpdb to the dump file.
    await inHost("local-dns", "rndc dumpdb -cache");
    await sh(m.vm, "sleep 1");
    assert.match(await inHost("local-dns", "cat /etc/bind/dump.db"), /Cache dump of view '_default'/);
  });

  test("the five Checks fail on a fresh lab, each for its own reason, and a fresh lab has no Internet answers", async () => {
    const hint = async (id: string) => {
      const r = await runCheck(m, id);
      assert.equal(r.passed, false, `${id}: ${r.hint}`);
      return r.hint;
    };
    assert.match(await hint("01"), /example\.edu server \(10\.9\.0\.65\) answers www\.example\.edu with REFUSED/);
    assert.match(await hint("02"), /edu server \(10\.9\.0\.60\) answers www\.example\.edu with NXDOMAIN/);
    assert.match(await hint("04"), /root server \(10\.9\.0\.30\) answers www\.example\.edu with NXDOMAIN/);
    assert.match(await hint("05"), /root server/);
    assert.match(await hint("06"), /root server/);
    // The empty hint file: the local server cannot resolve, and the real Internet servers in root.db cannot be reached.
    assert.match(await dig("@10.9.0.53 www.example.edu +noall +comments"), /status: SERVFAIL/);
    assert.match(await dig("@10.9.0.30 www.example.com +norec +noall +comments"), /status: NOERROR/);
  });

  test("the Checks' rules accept a delegation chain that works, on names that are not the lab's", async () => {
    await buildDummy();
    try {
      for (const id of ["01", "02", "04", "05"]) {
        const r = await dummyCheck(id);
        assert.equal(r.passed, true, `${id}: ${r.out}`);
      }
      assert.equal((await dig(`@${D_LOCAL} www.a.zz +short`)).trim(), "9.9.9.9");
      // The lab's own names still fail: the dummy chain is not the lab's.
      for (const id of ["01", "02", "04", "05", "06"]) assert.equal((await runCheck(m, id)).passed, false, id);
    } finally {
      await restore();
    }
  });

  test("Check 05 rejects a local server that serves the zone itself, or forwards to the zone's server, or starts elsewhere", async () => {
    await buildDummy();
    try {
      // 1. local-dns is authoritative for a.zz (a copy of the zone file): the answer carries aa.
      await write("local-dns", "a.zz.db", await sh(m.vm, `cat ${bind("example-edu")}/a.zz.db`));
      await write("local-dns", "named.conf.local", 'zone "a.zz" { type primary; file "/etc/bind/a.zz.db"; };', true);
      await inHost("local-dns", "rndc reconfig");
      assert.equal((await dig(`@${D_LOCAL} www.a.zz +short`)).trim(), "9.9.9.9", "the shortcut takes effect");
      let r = await dummyCheck("05");
      assert.equal(r.passed, false, r.out);
      assert.match(r.out, /as the server of its zone/);
      assert.equal((await dummyCheck("06")).passed, false);
      // 2. local-dns forwards a.zz to its server: resolves with recursion, but never asks the root.
      await sh(m.vm, `cp /tmp/bind.tar /tmp/b2.tar; cd ${bind("local-dns")} && tar -xOf /tmp/bind.tar local-dns/bind/named.conf.local > named.conf.local`);
      await write("local-dns", "named.conf.local", `zone "a.zz" { type forward; forward only; forwarders { ${D_DOM}; }; };`, true);
      await inHost("local-dns", "rndc reconfig");
      assert.equal((await dig(`@${D_LOCAL} www.a.zz +short`)).trim(), "9.9.9.9", "the shortcut takes effect");
      r = await dummyCheck("05");
      assert.equal(r.passed, false, r.out);
      assert.match(r.out, /delegation of zz from the root server/);
      assert.equal((await dummyCheck("06")).passed, false);
      // 3. the same forwarding for the whole server (the root hints stay): forwarders in the options.
      await sh(m.vm, `cd ${bind("local-dns")} && tar -xOf /tmp/bind.tar local-dns/bind/named.conf.local > named.conf.local`);
      await sh(m.vm, `sed -i 's|recursion yes;|recursion yes; forwarders { ${D_DOM}; }; forward only;|' ${bind("local-dns")}/named.conf.options`);
      await inHost("local-dns", "rndc reconfig");
      r = await dummyCheck("05");
      assert.equal(r.passed, false, r.out);
      // 4. a server that does not start at the root: hints for the edu server instead.
      await sh(m.vm, `cd ${bind("local-dns")} && tar -xOf /tmp/bind.tar local-dns/bind/named.conf.options > named.conf.options`);
      await write("local-dns", "root.hints", `.  3600000  NS  rr1.zroot.\nrr1.zroot.  3600000  A  ${D_TLD}`);
      await inHost("local-dns", "rndc reconfig");
      await inHost("local-dns", "rndc reload");
      r = await dummyCheck("05");
      assert.equal(r.passed, false, r.out);
    } finally {
      await restore();
    }
  });

  test("Checks 01, 02 and 04 reject a server with no glue, a wrong address, a non-authoritative answer, or an address that is the VM's", async () => {
    await buildDummy();
    try {
      // No glue for a.zz's name server in the zz zone: a delegation a resolver cannot follow.
      await write("edu-server", "zz.db", zzZone("a IN NS ns.elsewhere."));
      await inHost("edu-server", "rndc reload");
      let r = await dummyCheck("02");
      assert.equal(r.passed, false, r.out);
      assert.match(r.out, /gives no address, 10\.9\.0\.132/);
      // The wrong address.
      await write("edu-server", "zz.db", zzZone("a IN NS ns.a.zz.\nns.a IN A 1.2.3.4"));
      await inHost("edu-server", "rndc reload");
      r = await dummyCheck("02");
      assert.equal(r.passed, false, r.out);
      // A zone that has the TLD's NS but answers www.a.zz itself (not a delegation).
      await write("edu-server", "zz.db", zzZone("www.a IN A 5.5.5.5"));
      await inHost("edu-server", "rndc reload");
      r = await dummyCheck("02");
      assert.equal(r.passed, false, r.out);
      assert.match(r.out, /not a delegation|has no name server|itself/);
      // Check 04: the root's delegation without an address for the name server.
      await write("root-server", "root.db", (await sh(m.vm, `grep -v '^ns.zz.' ${bind("root-server")}/root.db`)));
      await inHost("root-server", "rndc reload");
      r = await dummyCheck("04");
      assert.equal(r.passed, false, r.out);
      assert.match(r.out, /gives no address, 10\.9\.0\.131/);
      // Check 01: example-edu answers without aa when it is not the zone's server: a.zz as a secondary that has not loaded.
      await write("example-edu", "named.conf.seedlabs", `zone "a.zz" { type secondary; primaries { ${D_TLD}; }; file "/etc/bind/a.zz.sec"; };`);
      await inHost("example-edu", "rndc reconfig");
      r = await dummyCheck("01");
      assert.equal(r.passed, false, r.out);
      // An address of a server that is the VM's, not the host's.
      await restore();
      await buildDummy();
      assert.equal((await dummyCheck("01")).passed, true);
      await sh(m.vm, `ip addr add ${D_DOM}/32 dev lo`);
      r = await dummyCheck("01");
      assert.equal(r.passed, false, r.out);
      assert.match(r.out, /is on the VM, not on example-edu/);
    } finally {
      await run(m.vm, `ip addr del ${D_DOM}/32 dev lo`);
      await restore();
    }
  });

  test("Check 06 needs the VM's own resolver to name the local server first", async () => {
    await buildDummy();
    await sh(m.vm, "cp /etc/resolv.conf /tmp/resolv.orig");
    try {
      let r = await dummyCheck("06");
      assert.equal(r.passed, false, r.out);
      assert.match(r.out, /not by the local DNS server/);
      // Asking the zone's own server directly, or the edu server: dig's SERVER line says so.
      for (const ns of [D_DOM, D_TLD]) {
        await sh(m.vm, `printf 'nameserver ${ns}\\nnameserver ${D_LOCAL}\\n' > /etc/resolv.conf`);
        r = await dummyCheck("06");
        assert.equal(r.passed, false, `${ns}: ${r.out}`);
      }
      await sh(m.vm, `printf 'nameserver ${D_LOCAL}\\nnameserver 1.1.1.1\\n' > /etc/resolv.conf`);
      r = await dummyCheck("06");
      assert.equal(r.passed, true, r.out);
      assert.equal((await sh(m.vm, "dig www.a.zz +short")).trim(), "9.9.9.9");
    } finally {
      await sh(m.vm, "cp /tmp/resolv.orig /etc/resolv.conf");
      await restore();
    }
  });

  test("memory with all four name servers and a lookup in progress", async () => {
    const free = await sh(m.vm, "dig @10.9.0.53 www.example.edu +short >/dev/null; free -m");
    const used = Number(/^Mem:\s+\d+\s+(\d+)/m.exec(free)?.[1]);
    console.log(free);
    assert.ok(used < 300, free);
  });
});

// A returning student starts the lab again on the same data disk. The disk is written back lazily, so a copy
// made by the first start's setup.sh must be whole when the second start looks at it: all four servers start,
// quickly, and a student's edit made after the first start is still there.
describe("DNS in a Box lab, second start on the same data disk", { timeout: 600_000 }, () => {
  test("setup.sh works again, within the network budget, and keeps the student's edit", async () => {
    const dir = await mkdtemp(join(tmpdir(), "webseed-dnsbox-warm-"));
    const data = join(dir, "data.img");
    const lab = await loadLab(join(LABS_DIR, "dns-in-a-box"));
    try {
      const first = await startLab(lab, { dataDisk: data });
      try {
        assert.equal(first.setup.exitCode, 0, first.setup.stdout + first.setup.stderr);
        await sh(first.vm, "echo '; student edit' >>/etc/netns/example-edu/bind/example.edu.db; sync");
      } finally {
        await first.close();
      }
      const second = await startLab(lab, { dataDisk: data });
      try {
        assert.equal(second.setup.exitCode, 0, second.setup.stdout + second.setup.stderr);
        assert.ok(second.setup.ms <= BUDGET.setupMs.network * SLACK, `second setup.sh took ${Math.round(second.setup.ms)} ms`);
        assert.equal((await sh(second.vm, "pgrep -x named | wc -l")).trim(), "4");
        assert.match(await sh(second.vm, "cat /etc/netns/example-edu/bind/example.edu.db"), /; student edit/);
      } finally {
        await second.close();
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
