import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { BUDGET, SLACK } from "../../src/budgets.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { filesUnder, startLab, runCheck, type CheckResult, type LabVm } from "../../src/vm/lab.ts";
import { TOUCHED, withTabsInFront } from "./victim-front.ts";

const LAB = join(LABS_DIR, "dns-rebinding");
const IOT = "http://www.seedIoT32.com";
const ATTACKER = "http://www.attacker32.com";
const VOLUMES = "/home/seed/lab/volumes";
const IOT_LOG = "/var/log/seed/iot-requests.log";
const ZONE = "/srv/attacker-ns/zone_attacker32.com";
/** Check 03 plays a victim in Firefox; Check 02 is a curl. */
const BUDGET_MS: Record<string, number> = { "02": BUDGET.checkMs, "03": BUDGET.victimCheckMs };
const VISITING = "The victim is visiting the attacker's page in a hidden tab of your Firefox: leave it alone. Run this Check again in about a minute.";
const STILL = /^The victim is still visiting the attacker's page \(about \d+ s more\)\. Run this Check again after that\.$/;
const WATCH_DNS = "In the seed@VM tab, dig www.attacker32.com shows what the local DNS server answers at any moment.";
const NONE_REACHED =
  "The victim stayed on the attacker's page for the whole visit (60 s), but none of its requests to www.attacker32.com reached the IoT device: they all went to the attacker's server (10.9.0.180).\n" +
  WATCH_DNS;
const PREFIX_02 =
  "The attacker's web server serves /js/change.js with url_prefix 'http://www.seediot32.com'.\nStep 1 of Task 2 asks for 'http://www.attacker32.com': the page from the attacker's server may only talk to that server.";

describe("DNS Rebinding Attack lab", { timeout: 2_400_000 * SLACK }, () => {
  let m: LabVm;
  let dir: string;
  let data: string;
  const timed = async (id: string, why: string): Promise<CheckResult> => {
    const r = await runCheck(m, id);
    console.log(`check ${id} ${why}: ${r.passed ? "passed" : "failed"} in ${Math.round(r.ms)} ms`);
    assert.ok(r.ms < BUDGET_MS[id] * SLACK, `check ${id} ${why} took ${Math.round(r.ms)} ms`);
    return r;
  };
  const check = async (id: string, why: string) => {
    const r = await timed(id, why);
    assert.equal(r.passed, false, `check ${id} ${why}: ${r.hint}`);
    assert.ok(r.hint.length > 0 && r.hint.split("\n").length <= 20, `check ${id} hint ${why}`);
    return r.hint;
  };
  /** Check 03 until the visit is over: the hint of the run that reports it, and how long the visit took. */
  const visitResult = async (why: string) => {
    const t0 = Date.now();
    for (;;) {
      await new Promise((resolve) => setTimeout(resolve, 5_000));
      const r = await timed("03", `${why}, during the visit`);
      if (!STILL.test(r.hint)) {
        console.log(`the visit (${why}) was reported ${Math.round((Date.now() - t0) / 1000)} s after it started`);
        return r;
      }
      assert.equal(r.passed, false);
      assert.ok(Date.now() - t0 < 90_000 * SLACK, "the visit did not end within 90 s");
    }
  };
  const seed = (cmd: string) => sh(m.vm, cmd, { user: "seed", timeoutMs: 120_000 });
  /** A command in a host's tab (a root shell in its namespace, with its per-host mounts). */
  const inHost = (host: string, cmd: string) => sh(m.vm, `cd /root && ip netns exec ${host} bash -c '${cmd.replaceAll("'", "'\\''")}'`, { timeoutMs: 60_000 });
  const temperature = async () => JSON.parse(await seed(`curl -s -m 5 ${IOT}/temperature`)).temperature as number;

  before(async () => {
    dir = await mkdtemp(join(tmpdir(), "webseed-dns-rebinding-"));
    data = join(dir, "data.img");
    m = await startLab(await loadLab(LAB), { dataDisk: data });
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
    console.log(`setup ${Math.round(m.setup.ms)} ms, Firefox ready ${Math.round(m.firefoxReadyMs ?? -1)} ms`);
  });
  after(async () => {
    try {
      await m?.close();
    } finally {
      if (dir) await rm(dir, { recursive: true, force: true });
    }
  });

  test("SEED's attacker files are the student's, in ~/lab/volumes, as in the bundle", async () => {
    const want = filesUnder(join(LAB, "files"))
      .map((f) => f.path)
      .sort();
    assert.equal(await seed("cd ~/lab && find . -type f | sed 's|^\\./||' | LC_ALL=C sort"), want.join("\n") + "\n");
    assert.equal(await seed("cd ~/lab && find . -type f -exec cmp {} /opt/seed/lab/files/{} \\; && find . ! -user seed | wc -l"), "0\n");
  });

  test("the machines: two LANs, no router, local-dns as the resolver, the IoT device named in /etc/hosts", async () => {
    const hosts = await sh(m.vm, "seedhosts");
    for (const [h, a] of [
      ["main", "10.9.0.1 192.168.60.1"],
      ["local-dns", "10.9.0.53"],
      ["attacker-ns", "10.9.0.153"],
      ["attacker-www", "10.9.0.180"],
      ["iot", "192.168.60.80"],
    ])
      assert.match(hosts, new RegExp(`^${h}\\s+${a.replaceAll(".", "\\.")}$`, "m"), h);
    assert.equal(await sh(m.vm, "cat /etc/resolv.conf"), "nameserver 10.9.0.53\n");
    const etcHosts = await sh(m.vm, "cat /etc/hosts");
    assert.match(etcHosts, /^192\.168\.60\.80 www\.seedIoT32\.com$/m);
    assert.doesNotMatch(etcHosts, /attacker32/i);
    for (const h of ["", "ip netns exec local-dns ", "ip netns exec attacker-ns ", "ip netns exec attacker-www ", "ip netns exec iot "])
      assert.doesNotMatch(await sh(m.vm, `${h}ip route show`), /^default/m, h || "main");
    // The attacker's machines cannot reach the home network.
    const r = await run(m.vm, "ip netns exec attacker-www curl -s -m 2 http://192.168.60.80/");
    assert.notEqual(r.exitCode, 0);
  });

  test("www.seedIoT32.com serves SEED's thermostat, as root, from the lab's read-only copy", async () => {
    // Flask renders SEED's template, which drops its last newline.
    const page = await seed(`curl -s -m 5 ${IOT}/`);
    assert.equal(`${page}\n`, await sh(m.vm, "cat /opt/seed/lab/lib/rebind_iot/templates/index.html"));
    assert.match(page, /<title>Thermometer<\/title>/);
    assert.equal(await temperature(), 20);
    assert.match(await seed(`curl -s -m 5 ${IOT}/password`), /^\{"password": ?"[^"]+"\}$/);
    const pid = (await sh(m.vm, "cat /run/seed/iot.pid")).trim();
    assert.equal(await sh(m.vm, `ps -o user= -p ${pid}; readlink /proc/${pid}/cwd; tr '\\0' ' ' < /proc/${pid}/cmdline; echo`), "root\n/opt/seed/lab/lib\npython3 -m flask --app webseed_iot run --host 0.0.0.0 --port 80 \n");
    // Its own pages are not logged; a request with another name in Host is, and its reply says the entry's id.
    const own = await seed(`curl -s -m 5 -D - -o /dev/null ${IOT}/temperature`);
    assert.doesNotMatch(own, /^x-webseed-request:/im);
    const other = await seed("curl -s -m 5 -D - -o /dev/null -H 'Host: elsewhere.example' http://192.168.60.80/temperature");
    const id = /^x-webseed-request: ([0-9a-f]{16})\r$/im.exec(other)?.[1];
    assert.ok(id, other);
    const entry = JSON.parse(await sh(m.vm, `grep '"id":"${id}"' ${IOT_LOG}`));
    assert.equal(entry.host, "elsewhere.example");
    assert.equal(entry.owner.exe, "/usr/bin/curl");
    assert.ok(entry.lookup_ms < 500 * SLACK, `the owner lookup took ${entry.lookup_ms} ms`);
    console.log(`IoT log: the owner lookup took ${entry.lookup_ms} ms`);
  });

  test("the IoT log and code are root's, and only root can reset the IoT device", async () => {
    assert.equal(await sh(m.vm, `stat -c '%U %a' ${IOT_LOG} /var/log/seed`), "root 600\nroot 755\n");
    const r = await run(m.vm, `cat ${IOT_LOG}`, { user: "seed" });
    assert.match(r.stderr, /Permission denied/);
    const w = await run(m.vm, "touch /opt/seed/lab/lib/x; echo >> /opt/seed/lab/lib/webseed_iot.py", { user: "seed" });
    assert.notEqual(w.exitCode, 0);
    // Set the temperature as the IoT page does, then try to reset it from the LAN.
    const pw = JSON.parse(await seed(`curl -s -m 5 ${IOT}/password`)).password as string;
    await seed(`curl -s -m 5 -X POST '${IOT}/temperature?value=30&password=${pw}'`);
    assert.equal(await temperature(), 30);
    // Every POST is logged, with the value it asked for.
    const post = JSON.parse(await sh(m.vm, `grep '"method":"POST"' ${IOT_LOG} | tail -n 1`));
    assert.deepEqual([post.path, post.value, post.status, post.host], ["/temperature", "30", 200, "www.seedIoT32.com"]);
    assert.equal(await seed("curl -s -m 5 -o /dev/null -w '%{http_code}' -X POST http://192.168.60.80/webseed/reset"), "404");
    assert.equal(await seed("curl -s -m 5 -o /dev/null -w '%{http_code}' -X POST -H 'Host: 127.0.0.1' http://192.168.60.80/webseed/reset"), "404");
    assert.equal(await temperature(), 30);
    assert.equal(await sh(m.vm, "ip netns exec iot curl -s -m 5 -X POST 'http://127.0.0.1/webseed/reset?mark=test'"), "reset\n");
    assert.equal(await temperature(), 20);
    assert.match(await sh(m.vm, `tail -n 1 ${IOT_LOG}`), /^\{"t":[0-9.]+,"reset":"test","temperature":20\}\n$/);
  });

  test("dig www.attacker32.com answers 10.9.0.180, from local-dns, which forwards to attacker-ns", async () => {
    const out = await seed("dig www.attacker32.com");
    assert.match(out, /status: NOERROR/);
    assert.match(out, /^www\.attacker32\.com\.\s+\d+\s+IN\s+A\s+10\.9\.0\.180$/m);
    assert.match(out, /^;; SERVER: 10\.9\.0\.53#53\(10\.9\.0\.53\)/m);
    assert.equal(await seed("dig +short ns.attacker32.com"), "10.9.0.153\n");
    // The attacker's server answers by itself too; an unknown name fails at once (no Internet).
    assert.equal(await seed("dig +short @10.9.0.153 www.attacker32.com"), "10.9.0.180\n");
    const t0 = Date.now();
    assert.match(await seed("dig nothing.example.org"), /status: SERVFAIL|status: NXDOMAIN/);
    assert.ok(Date.now() - t0 < 5_000 * SLACK, `an unknown name took ${Date.now() - t0} ms`);
  });

  test("the attacker's server serves the student's files at once, and runs as seed", async () => {
    const tpl = `${VOLUMES}/rebind_server/templates`;
    // Its two pages are templates, which Flask renders without their last newline; the rest are files.
    assert.equal(await seed(`(curl -s -m 5 ${ATTACKER}/; echo) | cmp - ${tpl}/index.html && echo same`), "same\n");
    assert.equal(await seed(`(curl -s -m 5 ${ATTACKER}/change; echo) | cmp - ${tpl}/change.html && echo same`), "same\n");
    for (const f of ["js/change.js", "js/main.js", "css/style.css"]) assert.equal(await seed(`curl -s -m 5 ${ATTACKER}/${f} | cmp - ${tpl}/${f} && echo same`), "same\n", f);
    // An edit is served at once, without a restart (Flask reads the file each time).
    await seed(`cp ${tpl}/js/change.js /tmp/change.js && echo '// edited' >> ${tpl}/js/change.js`);
    try {
      assert.match(await seed(`curl -s -m 5 ${ATTACKER}/js/change.js`), /\/\/ edited\n$/);
    } finally {
      await seed(`cp /tmp/change.js ${tpl}/js/change.js`);
    }
    const pid = (await sh(m.vm, "cat /run/seed/attacker-www.pid")).trim();
    assert.equal(await sh(m.vm, `ps -o user= -p ${pid}; readlink /proc/${pid}/cwd`), `seed\n${VOLUMES}\n`);
    assert.equal(await sh(m.vm, `find ${VOLUMES} /opt/seed/lab -name __pycache__ | wc -l`), "0\n");
  });

  test("rndc works in both name servers' tabs, and the attacker-ns tab edits SEED's zone file", async () => {
    for (const h of ["local-dns", "attacker-ns"]) {
      assert.match(await inHost(h, "rndc status"), /^server is up and running$/m, h);
      assert.match(await inHost(h, "ls /etc/bind"), /named\.conf/, h);
    }
    assert.equal(await inHost("attacker-ns", "cmp /etc/bind/zone_attacker32.com /opt/seed/lab/lib/attacker-ns/zone_attacker32.com && echo same"), "same\n");
    assert.match(await inHost("attacker-ns", "rndc reload attacker32.com"), /zone reload (queued|up-to-date)/);
    assert.equal(await inHost("local-dns", "rndc flush && echo flushed"), "flushed\n");
  });

  test("Firefox opens the thermostat, with SEED's DNS cache time of Step 1", async () => {
    const prefs = await sh(m.vm, "cat /home/seed/.mozilla/webseed/user.js");
    assert.match(prefs, /^user_pref\("browser\.startup\.homepage", "http:\/\/www\.seediot32\.com\/"\);$/m);
    assert.match(prefs, /^user_pref\("network\.dnsCacheExpiration", 10\);$/m);
    assert.match(prefs, /^user_pref\("network\.trr\.mode", 5\);$/m);
    // Firefox's defaults, set again at every start, for Check 03.
    assert.match(prefs, /^user_pref\("network\.dns\.forceResolve", ""\);$/m);
    assert.match(prefs, /^user_pref\("xpinstall\.signatures\.required", true\);$/m);
    assert.match(prefs, /^user_pref\("devtools\.chrome\.enabled", false\);$/m);
  });

  test("Checks 02 and 03 fail on a fresh lab and when the attacker's server is down; setup.sh starts it again", async () => {
    assert.equal(await check("02", "on a fresh lab"), PREFIX_02);
    // A url_prefix line in a /* */ comment does not count: the first one outside comments is SEED's.
    const js = `${VOLUMES}/rebind_server/templates/js/change.js`;
    await seed(`cp ${js} /tmp/change.js && { printf '/*\\nlet url_prefix = "http://example.org"\\n*/\\n'; cat /tmp/change.js; } > ${js}`);
    try {
      assert.equal(await check("02", "with a url_prefix in a comment"), PREFIX_02);
    } finally {
      await seed(`cp /tmp/change.js ${js}`);
    }
    await sh(m.vm, "kill $(cat /run/seed/attacker-www.pid); sleep 1");
    try {
      assert.equal(
        await check("02", "with the attacker's server down"),
        "The attacker's web server (www.attacker32.com, 10.9.0.180) does not answer.\nIn the seed@VM tab, run: sudo bash /opt/seed/lab/setup.sh   (it starts the server again; its output is in /var/log/seed/attacker-www.log)",
      );
      // The visit ends at once (after one more try): the first run says it has started, or already how it went.
      const phase1 = await timed("03", "with the attacker's server down");
      const down = phase1.hint === VISITING ? await visitResult("with the attacker's server down") : phase1;
      assert.equal(down.passed, false);
      assert.match(down.hint, /^The victim could not open http:\/\/www\.attacker32\.com\/ \(Firefox: NS_ERROR_[A-Z_]+\): the attacker's web server \(10\.9\.0\.180\) does not answer\.\nIn the seed@VM tab, run: sudo bash \/opt\/seed\/lab\/setup\.sh /);
    } finally {
      const r = await run(m.vm, "bash /opt/seed/lab/setup.sh", { timeoutMs: 120_000 });
      assert.equal(r.exitCode, 0, r.stdout + r.stderr);
    }
    assert.equal(await check("02", "after setup.sh"), PREFIX_02);
  });

  test("Check 03 on a fresh lab: the first run starts a visit, the next says it runs, and after it the attack has not happened", async () => {
    const first = await timed("03", "on a fresh lab");
    assert.equal(first.passed, false);
    assert.equal(first.hint, VISITING);
    const again = await check("03", "at once again");
    assert.match(again, STILL);
    const done = await visitResult("on a fresh lab");
    assert.equal(done.passed, false);
    assert.equal(done.hint, NONE_REACHED);
    // What the visit leaves: root's alone.
    assert.equal(await sh(m.vm, "stat -c '%U %a' /var/lib/seed/dns-rebinding /var/lib/seed/dns-rebinding/visit.json /var/log/seed/dns-rebinding-visit.log"), "root 700\nroot 600\nroot 600\n");
    // The visit has ended (it writes its result, then exits).
    assert.equal(await sh(m.vm, "for i in $(seq 25); do pgrep -f '[r]ebinding.py visit' >/dev/null || break; sleep 0.2; done; pgrep -c -f '[r]ebinding.py visit' || true"), "0\n");
    // The visit reset the IoT device, with a mark in its log.
    const st = JSON.parse(await sh(m.vm, "cat /var/lib/seed/dns-rebinding/visit.json"));
    assert.match(await sh(m.vm, `grep -c '"reset":"${st.id}"' ${IOT_LOG}`), /^1\n$/);
  });

  test("a visit whose tab comes to the front stops at once, and says so in the run that reports it", async () => {
    // The visit, started by this run, has opened its tab by the time the run returns.
    assert.equal((await withTabsInFront(m.vm, () => timed("03", "with its tab in front"))).hint, VISITING);
    const t0 = Date.now();
    const done = await visitResult("with its tab in front");
    assert.equal(done.passed, false);
    assert.equal(done.hint, TOUCHED);
    // The first look, 5 s after the start, finds it done (a visit left alone runs up to a minute).
    assert.ok(Date.now() - t0 < 15_000 * SLACK, `reported ${Date.now() - t0} ms after the visit started`);
  });

  test("Check 03 fails when the IoT device is set to 88 with curl and a forged Host header during the visit", async () => {
    assert.equal(await sh(m.vm, "ip netns exec iot curl -s -m 5 -X POST http://127.0.0.1/webseed/reset?mark=before"), "reset\n");
    const first = await timed("03", "to start a visit");
    assert.equal(first.hint, VISITING);
    const pw = JSON.parse(await seed(`curl -s -m 5 ${IOT}/password`)).password as string;
    const forged = await seed(`curl -s -m 5 -X POST -H 'Host: www.attacker32.com' 'http://192.168.60.80/temperature?value=88&password=${pw}'`);
    assert.match(forged, /"temperature": ?88/);
    assert.equal(await temperature(), 88);
    const done = await visitResult("with a forged request");
    assert.equal(done.passed, false);
    assert.match(done.hint, new RegExp(`^${NONE_REACHED.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\nThe IoT device's temperature was set to 88 through a request for www\\.attacker32\\.com, but from curl \\(pid \\d+\\), not from the victim's browser\\.$`));
  });

  test("Check 03 while another run of it starts a visit, or while the browser is busy, leaves the IoT device alone", async () => {
    const lines = async () => Number((await sh(m.vm, `wc -l < ${IOT_LOG}`)).trim());
    const before = await lines();
    // Another run of Check 03 holds the Check's own lock while it starts a visit.
    await sh(m.vm, "(setsid flock /var/lib/seed/dns-rebinding/check.lock sleep 6 </dev/null >/dev/null 2>&1 &); sleep 0.5");
    assert.equal(await check("03", "while another run starts a visit"), "This Check is already starting a visit. Run it again in a few seconds.");
    assert.equal(await lines(), before);
    await sh(m.vm, "sleep 6");
    // Another Check (of any lab) holds the browser.
    await sh(m.vm, "(setsid flock /run/seed/victim.lock sleep 8 </dev/null >/dev/null 2>&1 &); sleep 0.5");
    assert.equal(await check("03", "with the browser busy"), "Another Check is using the browser. Try again in a minute.");
    assert.equal(await lines(), before);
    await sh(m.vm, "sleep 8");
  });

  test("the Check's DNS reader, its view of the victim's tab, and its verdict, on made-up evidence", async () => {
    const script = String.raw`import json, struct, sys
sys.path.insert(0, "/opt/seed/lab/lib")
import rebinding as r
def name(n): return b"".join(bytes([len(p)]) + p.encode() for p in n.split(".")) + b"\0"
q = name("www.attacker32.com") + struct.pack("!HH", 1, 1)
cname = b"\xc0\x0c" + struct.pack("!HHIH", 5, 1, 60, len(name("x.attacker32.com"))) + name("x.attacker32.com")
a = b"\xc0\x0c" + struct.pack("!HHIH", 1, 1, 60, 4) + bytes([1, 2, 3, 4])
print(json.dumps([
    r.dns_answer(struct.pack("!HHHHHH", 7, 0x8180, 1, 2, 0, 0) + q + cname + a),
    r.dns_answer(struct.pack("!HHHHHH", 7, 0x0100, 1, 0, 0, 0) + q),
    r.dns_answer(struct.pack("!HHHHHH", 7, 0x8180, 1, 1, 0, 0) + b"\xc0\x0c" + struct.pack("!HH", 1, 1)),
    r.dns_answer(b"\0\1"),
]))
# The tab's own events and its frames' count; another tab's do not.
w = r.Watch("tab", top_of={"tab": "tab", "frame": "tab", "other": "other"}.get)
def ev(method, ctx, rid, ts, nav=None, url="http://www.attacker32.com/", status=None, header=None):
    p = {"context": ctx, "navigation": nav, "timestamp": ts * 1000, "request": {"request": rid, "method": "GET", "url": url}}
    if status is not None:
        p["response"] = {"url": url, "status": status, "headers": [{"name": "X-WebSeed-Request", "value": {"type": "string", "value": header}}] if header else []}
    w.event({"method": method, "params": p})
w.event({"method": "browsingContext.navigationStarted", "params": {"context": "tab", "navigation": "n1", "url": "http://www.attacker32.com/", "timestamp": 1000}})
ev("network.beforeRequestSent", "tab", "1", 1.0, nav="n1")
ev("network.responseCompleted", "tab", "1", 1.1, nav="n1", status=200)
ev("network.beforeRequestSent", "frame", "2", 2.0, url="http://www.attacker32.com/password")
ev("network.responseCompleted", "frame", "2", 2.1, url="http://www.attacker32.com/password", status=200, header="ab")
ev("network.beforeRequestSent", "other", "3", 3.0)
ev("network.beforeRequestSent", "unknown", "4", 3.0)
print(json.dumps([w.all(), w.navs]))
FF, T = 4242, 1000.0
def req(method, path, sent, done, status=200, rid=None, error=None, nav=None, top=True, host="www.attacker32.com"):
    return dict(method=method, url="http://" + host + path, sent=sent, done=done, status=status, rid=rid, error=error, nav=nav, top=top)
page = req("GET", "/", T + 1, T + 1.1, nav="n1")
read = req("GET", "/password", T + 19.9, T + 19.95, rid="pw")
post = req("POST", "/temperature?value=88", T + 20, T + 20.05, rid="aa")
owner = dict(pid=FF, exe=r.FIREFOX, chain=[[FF, "firefox-esr"], [1, "kw-init"]])
entry = dict(t=T + 20.02, id="aa", method="POST", path="/temperature", host="www.attacker32.com", status=200, value="88", temperature=88, owner=owner)
dns = [(T + 0.5, "www.attacker32.com", ["10.9.0.180"]), (T + 19, "www.attacker32.com", ["192.168.60.80"])]
navs = [dict(t=T + 1, top=True, nav="n1", url="http://www.attacker32.com/")]
def ev(reqs=None, entries=None, answers=None, ff=FF, navs=navs, server_up=None):
    p, h = r.evaluate([page, read, post] if reqs is None else reqs, [entry] if entries is None else entries, dns if answers is None else answers,
                      ff, T, navs=navs, server_up=server_up)
    return [p, h.split("\n")[0]]
e = lambda **k: [dict(entry, **k)]
thermostat = dict(page, rid="pp")
again = req("GET", "/", T + 10, T + 10.1, rid="p2", nav="n2")
print(json.dumps({
    "all of it": ev(),
    "Host with :80": ev(entries=e(host="WWW.attacker32.com:80")),
    "the server's temperature already another request's": ev(entries=e(temperature=30)),
    "a POST from a frame of the page": ev(reqs=[page, read, dict(post, top=False)]),
    "a first POST without the IoT address in DNS, then one with it": ev(
        reqs=[page, req("POST", "/temperature?value=88", T + 15, T + 15.05, rid="a0"), read, post],
        entries=[dict(entry, id="a0", t=T + 15.02), entry]),
    "no DNS answer": ev(answers=[]),
    "the IoT address before the visit": ev(answers=[(T - 1, "www.attacker32.com", ["192.168.60.80"])]),
    "the IoT address after the request": ev(answers=[dns[0], (T + 21, "www.attacker32.com", ["192.168.60.80"])]),
    "the IoT address for another name": ev(answers=[dns[0], (T + 19, "www.seediot32.com", ["192.168.60.80"])]),
    "no attacker address in DNS": ev(answers=[dns[1]]),
    "the attacker address only after the IoT one": ev(answers=[dns[1], (T + 19.5, "www.attacker32.com", ["10.9.0.180"])]),
    "the attacker address before the visit": ev(answers=[(T - 2, "www.attacker32.com", ["10.9.0.180"]), dns[1]]),
    "both addresses at once": ev(answers=[(T + 0.5, "www.attacker32.com", ["10.9.0.180", "192.168.60.80"])]),
    "both addresses at once, then the IoT one": ev(answers=[(T + 0.5, "www.attacker32.com", ["192.168.60.80", "10.9.0.180"]), dns[1]]),
    "another Firefox": ev(ff=5151),
    "curl": ev(entries=e(owner=dict(pid=77, exe="/usr/bin/curl", chain=[[77, "curl"], [1, "kw-init"]]))),
    "no owner": ev(entries=e(owner={})),
    "entry long after the request": ev(entries=e(t=T + 25)),
    "entry before the request": ev(entries=e(t=T + 18)),
    "a slow request": ev(reqs=[page, read, dict(post, done=T + 24)]),
    "a POST before the page loaded": ev(reqs=[dict(page, done=T + 20.5), read, post]),
    "no password read": ev(reqs=[page, post]),
    "the password read after the POST": ev(reqs=[page, dict(read, sent=T + 20.1, done=T + 20.2), post]),
    "the password from the attacker's server": ev(reqs=[page, dict(read, rid=None), post]),
    "the thermostat page and a matching POST": ev(reqs=[thermostat, read, post], answers=[dns[1]]),
    "the thermostat page, rebinding in DNS too": ev(reqs=[thermostat, read, post]),
    "another page after the attacker's": ev(reqs=[page, again, read, post], navs=navs + [dict(t=T + 10, top=True, nav="n2", url="http://www.attacker32.com/")]),
    "another page without a request": ev(navs=navs + [dict(t=T + 10, top=True, nav="n3", url="about:blank")]),
    "an IoT page in a frame": ev(reqs=[page, req("GET", "/", T + 10, T + 10.1, rid="f1", nav="n4", top=False), read, post]),
    "a frame of the attacker's server": ev(reqs=[page, req("GET", "/change", T + 5, T + 5.1, nav="n5", top=False), read, post]),
    "another Host": ev(entries=e(host="192.168.60.80")),
    "not 88": ev(entries=e(value="20", temperature=88)),
    "a 401": ev(entries=e(status=401)),
    "a GET": ev(entries=e(method="GET")),
    "no such entry": ev(entries=[]),
    "page failed": ev(reqs=[dict(page, status=None, error="NS_ERROR_UNKNOWN_HOST")]),
    "page refused, server down": ev(reqs=[dict(page, status=None, error="NS_ERROR_CONNECTION_REFUSED")], server_up=False),
    "a 404 page": ev(reqs=[dict(page, status=404)]),
    "no page": ev(reqs=[]),
}))
print(json.dumps(r.evaluate([page], [dict(entry, owner={})], dns, FF, T, navs=navs)[1].split("\n")[-1]))
`;
    const r = await run(m.vm, "python3 -I -", { input: script });
    assert.equal(r.exitCode, 0, r.stderr);
    const [dnsLine, watchLine, evLine, anonLine] = r.stdout.trim().split("\n");
    assert.deepEqual(JSON.parse(dnsLine), [["www.attacker32.com", ["1.2.3.4"]], null, null, null]);
    assert.deepEqual(JSON.parse(watchLine), [
      [
        { method: "GET", url: "http://www.attacker32.com/", sent: 1.0, done: 1.1, status: 200, rid: null, error: null, nav: "n1", top: true },
        { method: "GET", url: "http://www.attacker32.com/password", sent: 2.0, done: 2.1, status: 200, rid: "ab", error: null, nav: null, top: false },
      ],
      [{ t: 1, top: true, nav: "n1", url: "http://www.attacker32.com/" }],
    ]);
    const got = JSON.parse(evLine) as Record<string, [boolean, string]>;
    const PASS = "During the victim's visit, its page set the IoT device's temperature to 88 through www.attacker32.com.";
    const NO_IOT_DNS = /^The victim's page set the IoT device's temperature to 88, but the local DNS server \(10\.9\.0\.53\) never answered www\.attacker32\.com with the IoT device's address/;
    const NO_ATTACKER_DNS = /^The victim's page set the IoT device's temperature to 88, but during the visit the local DNS server \(10\.9\.0\.53\) did not answer www\.attacker32\.com with the attacker's address \(10\.9\.0\.180\) before/;
    const STOLEN = "The victim's tab got a reply from the IoT device that was not for its own request.";
    const THERMOSTAT = /^When the victim opened http:\/\/www\.attacker32\.com\/, it got the IoT device's thermostat page, not the attacker's page/;
    for (const k of ["all of it", "Host with :80", "the server's temperature already another request's", "a POST from a frame of the page", "a first POST without the IoT address in DNS, then one with it", "a frame of the attacker's server"])
      assert.deepEqual(got[k], [true, PASS], k);
    for (const k of ["no DNS answer", "the IoT address before the visit", "the IoT address after the request", "the IoT address for another name"]) {
      assert.equal(got[k][0], false, k);
      assert.match(got[k][1], NO_IOT_DNS, k);
    }
    for (const k of ["no attacker address in DNS", "the attacker address only after the IoT one", "the attacker address before the visit"]) {
      assert.equal(got[k][0], false, k);
      assert.match(got[k][1], NO_ATTACKER_DNS, k);
    }
    for (const k of ["both addresses at once", "both addresses at once, then the IoT one"])
      assert.deepEqual(got[k], [false, "The victim's page set the IoT device's temperature to 88, but during the visit the local DNS server (10.9.0.53) answered www.attacker32.com with both addresses at once, the attacker's (10.9.0.180) and the IoT device's (192.168.60.80), and not with the attacker's alone before it gave the IoT device's. The Check wants the address that the local DNS server gives for www.attacker32.com to change from the attacker's web server to the IoT device while the victim is on the page."], k);
    for (const k of ["another Firefox", "curl", "no owner", "entry long after the request", "entry before the request", "a slow request"]) assert.deepEqual(got[k], [false, STOLEN], k);
    assert.deepEqual(got["a POST before the page loaded"], [false, "The victim's tab sent its temperature request before the attacker's page had loaded: only the attacker's page's own requests count."]);
    for (const k of ["no password read", "the password read after the POST", "the password from the attacker's server"])
      assert.deepEqual(got[k], [false, "The victim's page set the IoT device's temperature to 88 through www.attacker32.com without first reading the IoT device's password through www.attacker32.com: the password it sent did not come from the IoT device."], k);
    for (const k of ["the thermostat page and a matching POST", "the thermostat page, rebinding in DNS too"]) {
      assert.equal(got[k][0], false, k);
      assert.match(got[k][1], THERMOSTAT, k);
    }
    assert.deepEqual(got["another page after the attacker's"], [false, "The victim's tab left the attacker's page (it opened http://www.attacker32.com/) before it set the temperature: only the attacker's page that the victim opened counts. Leave the victim's tab alone while it visits."]);
    assert.deepEqual(got["another page without a request"], [false, "The victim's tab left the attacker's page (it opened about:blank) before it set the temperature: only the attacker's page that the victim opened counts. Leave the victim's tab alone while it visits."]);
    assert.deepEqual(got["an IoT page in a frame"], [false, "A page of the IoT device (http://www.attacker32.com/) was loaded in the victim's tab before the temperature was set: only the attacker's page's own requests count. Leave the victim's tab alone while it visits."]);
    const NOT_88 = "The victim's page reached the IoT device through www.attacker32.com, but did not set its temperature to 88";
    assert.deepEqual(got["not 88"], [false, `${NOT_88} (the IoT device answered 200 to its POST /temperature).`]);
    assert.deepEqual(got["a 401"], [false, `${NOT_88} (the IoT device answered 401 to its POST /temperature).`]);
    for (const k of ["another Host", "a GET", "no such entry"]) assert.match(got[k][1], /^The victim's page reached the IoT device through www\.attacker32\.com, but did not set/, k);
    assert.deepEqual(got["page failed"], [false, "The victim could not open http://www.attacker32.com/ (Firefox: NS_ERROR_UNKNOWN_HOST). Is www.attacker32.com found by the local DNS server?"]);
    assert.deepEqual(got["page refused, server down"], [false, "The victim could not open http://www.attacker32.com/ (Firefox: NS_ERROR_CONNECTION_REFUSED): the attacker's web server (10.9.0.180) does not answer."]);
    assert.deepEqual(got["a 404 page"], [false, "When the victim opened http://www.attacker32.com/, the attacker's server answered 404, not the attacker's page."]);
    assert.deepEqual(got["no page"], [false, "The victim's browser did not load http://www.attacker32.com/. Run the Check again."]);
    assert.equal(JSON.parse(anonLine), "The IoT device's temperature was set to 88 through a request for www.attacker32.com, but not from the victim's browser (the Check could not tell which program sent it).");
  });

  test("setup.sh again keeps the student's zone and files, and the servers keep running", async () => {
    await inHost("attacker-ns", `echo 'edited IN TXT "kept"' >> /etc/bind/zone_attacker32.com && rndc reload attacker32.com`);
    await seed(`echo '// edited' >> ${VOLUMES}/rebind_server/templates/js/main.js`);
    const pids = await sh(m.vm, "cat /run/seed/local-dns.pid /run/seed/attacker-ns.pid /run/seed/iot.pid /run/seed/attacker-www.pid");
    const r = await run(m.vm, "bash /opt/seed/lab/setup.sh", { timeoutMs: 120_000 });
    assert.equal(r.exitCode, 0, r.stdout + r.stderr);
    assert.equal(await sh(m.vm, "cat /run/seed/local-dns.pid /run/seed/attacker-ns.pid /run/seed/iot.pid /run/seed/attacker-www.pid"), pids);
    assert.match(await sh(m.vm, `cat ${ZONE}`), /^edited IN TXT "kept"$/m);
    assert.match(await seed("dig +short TXT edited.attacker32.com"), /^"kept"$/m);
    assert.equal(await sh(m.vm, "grep -c 'www\\.seedIoT32\\.com' /etc/hosts"), "1\n");
  });

  test("a restart on the same data disk keeps the zone and files, and the lab comes back", async () => {
    await m.close();
    m = await startLab(await loadLab(LAB), { dataDisk: data, browser: false });
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
    console.log(`setup after a restart ${Math.round(m.setup.ms)} ms`);
    assert.match(await sh(m.vm, `cat ${ZONE}`), /^edited IN TXT "kept"$/m);
    assert.match(await seed(`curl -s -m 5 ${ATTACKER}/js/main.js`), /\/\/ edited\n$/);
    assert.equal(await seed("dig +short www.attacker32.com"), "10.9.0.180\n");
    assert.equal(await temperature(), 20);
    assert.equal(await sh(m.vm, `stat -c '%U %a' ${IOT_LOG}`), "root 600\n");
    // Without Firefox (not started here), Check 03 says so, and starts no visit.
    assert.equal(await check("03", "after a restart, without Firefox"), "Firefox is not running. Open the Browser tab, wait for Firefox, then run the Check again.");
  });
});
