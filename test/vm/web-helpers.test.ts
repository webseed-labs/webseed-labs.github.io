// The web labs' guest helpers (web.sh, seed-browser, victim.py), on the real
// disk with disk/rootfs over its helpers, so they need no disk rebuild.
// WEBSEED_ROOTFS=disk tests the helpers packed into the disk instead. Time
// limits scale with WEBSEED_BUDGET_SLACK (SLACK), as the budget tests' do; a
// Victim's own deadline does not.
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { nodeFs, type MountsOption } from "unkernel/node";
import { BUDGET, SLACK } from "../../src/budgets.ts";
import { OUT, ROOT } from "../../src/paths.ts";
import { loadLab } from "../../src/lab/load.ts";
import { bootVm, newDataDisk, run, sh, type Vm } from "../../src/vm/boot.ts";
import { startLab } from "../../src/vm/lab.ts";

const FROM_DISK = process.env.WEBSEED_ROOTFS === "disk";
const ROOTFS = join(ROOT, "disk", "rootfs");
const WEB = ". /usr/local/lib/seed/lab.sh; . /usr/local/lib/seed/web.sh; set -euo pipefail; ";
const PY = 'import json, sys, time\nsys.path.insert(0, "/usr/local/lib/seed")\nfrom victim import Victim, VictimError\n';

const BUSY = "Another Check is using the browser. Try again in a minute.";
const NOT_RUNNING = "Firefox is not running. Open the Browser tab, wait for Firefox, then run the Check again.";
const STARTING = "Firefox is still starting. Wait for its window to appear, then run the Check again.";
const STUCK = "Firefox's remote control was stuck, so Firefox was restarted. Run the Check again in a minute.";
const TIMEOUT = "The browser did not answer in time. Run the Check again.";
const TOUCHED =
  "The Check plays the victim in a tab of its own in your Firefox, and that tab came to the front while the Check ran: you switched to it, or closed the tab you were on. Leave the Check's tabs alone, then run the Check again.";
const OTHER_TAB =
  "Another tab opened as the Check's victim while the Check ran (a copy of the Check's tab, say, or one reopened after it was closed), so the Check cannot tell who acted as the victim. Leave the Check's tabs alone, then run the Check again.";
const POPUP =
  "A page in the Check's victim tab opened another tab or window (a pop-up) while the Check ran. The Check plays the victim in its own tab only, and cannot tell who acts in another, so a pop-up fails the Check.";
const DEVTOOLS =
  "Firefox's developer tools were open in a tab of their own (about:devtools-toolbox) while the Check ran, so the Check cannot tell who acted as the victim. Close that tab, then run the Check again (the developer tools in your own tab, F12, are fine).";
const NOT_FIREFOX =
  "Something other than the lab's Firefox listens on Firefox's remote-control port (127.0.0.1:9222), so the Check cannot use the browser. Stop that program (sudo ss -ltnp names it), then restart Firefox (close its window and start it again in the Browser tab: a Firefox that started while the port was taken has no remote control) and run the Check again.";
/**
 * Root's program that takes a copy of Firefox's socket listening on 9222 (pidfd_getfd, syscall 438), as a
 * process given it or left it by Firefox would have, says "holding", and keeps it for 300 s.
 */
const HOLD_SOCKET = `import ctypes, os, sys, time
ff = int(sys.argv[1])
ino = next(p[9] for p in (l.split() for l in open("/proc/net/tcp").readlines()[1:]) if p[3] == "0A" and int(p[1].rpartition(":")[2], 16) == 9222)
fd = next(int(n) for n in os.listdir(f"/proc/{ff}/fd") if os.readlink(f"/proc/{ff}/fd/{n}") == f"socket:[{ino}]")
libc = ctypes.CDLL(None, use_errno=True)
if libc.syscall(438, os.pidfd_open(ff), fd, 0) < 0:
    raise OSError(ctypes.get_errno(), "pidfd_getfd")
print("holding", flush=True)
time.sleep(300)
`;
/** A server of seed's that takes Firefox's name (firefox-esr) and BiDi port, and answers BiDi's session commands as Firefox would. */
const FAKE_BIDI = `import json
from websockets.sync.server import serve
with open("/proc/self/comm", "w") as f:
    f.write("firefox-esr")
ANSWERS = {"session.status": {"ready": True, "message": ""}, "session.new": {"sessionId": "fake", "capabilities": {}}}
def answer(ws):
    for text in ws:
        m = json.loads(text)
        ws.send(json.dumps({"type": "success", "id": m.get("id"), "result": ANSWERS.get(m.get("method"), {})}))
with serve(answer, "127.0.0.1", 9222) as server:
    server.serve_forever()
`;

const HOME_PREF = 'user_pref("browser.startup.homepage", "http://www.web-test.com/");';
const SITE = {
  "button.html": '<!doctype html><title>before</title><button id="go" style="position:absolute;left:100px;top:100px;width:100px;height:50px" onclick="document.title = \'clicked\'">Go</button>\n',
  "alert.html": '<!doctype html><title>alert</title><script>alert("probe-" + document.cookie.length)</script>\n',
  // A button that opens alert.html in a pop-up (with the click's user activation, so Firefox lets it).
  "popup.html": '<!doctype html><title>popup</title><button id="go" style="position:absolute;left:100px;top:100px;width:100px;height:50px" onclick="window.open(\'/alert.html\', \'w\', \'width=300,height=200\')">Open</button>\n',
  "version.php": "<?php echo PHP_VERSION;\n",
  "error.php": '<?php $db = new mysqli("10.9.0.6", "seed", "dees", "t"); $r = $db->query("SELEC nothing"); echo $r === false ? "error: " . mysqli_error($db) : "no error";\n',
  "slow.php": '<?php sleep(20); echo "late";\n',
  // A same-site frame that opens an alert 500 ms after it has loaded, after the page's own load.
  "frame.html": '<!doctype html><title>frame</title><iframe src="/frame-inner.html"></iframe>\n',
  "frame-inner.html": '<!doctype html><title>inner</title><script>addEventListener("load", () => setTimeout(() => alert("from-frame"), 500))</script>\n',
};
/** SEED's Elgg files for seed_elgg_site, from the read-only SEED copy (labs/README.md, "Sources"), if there. */
const SEED = join(OUT, "seed-labs-8b96144");
const ELGG_FILES: Record<string, string> = {
  "settings.php": "category-web/Web_XSS_Elgg/Labsetup-arm/image_www/elgg/settings.php",
  "apache_elgg.conf": "category-web/Web_XSS_Elgg/Labsetup-arm/image_www/apache_elgg.conf",
  "elgg.sql": "category-web/Web_XSS_Elgg/Labsetup-arm/image_mysql/elgg.sql",
  "elgg_data.zip": "lab-setup/ubuntu20.04-docker-images/seed-elgg/original/elgg/elgg_data.zip",
};
const HAVE_SEED = Object.values(ELGG_FILES).every((p) => existsSync(join(SEED, p)));
const VHOST = "<VirtualHost *:80>\n\tServerName www.web-test.com\n\tDocumentRoot /var/www/web-test\n</VirtualHost>\n";
const OTHER_VHOST = "<VirtualHost *:80>\n\tServerName www.web-other.com\n\tDocumentRoot /var/www/web-other\n</VirtualHost>\n";
const READY = "/run/seed/firefox-ready";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** A seed-browser wait, before (bash) and after (python) its exec; the brackets keep the pattern from matching the shell that runs it. */
const WAITER = "'[s]eed-browser wait|[v]ictim\\.py wait '";
/** Waits up to `seconds` for the readiness marker. */
const markerWithin = (seconds: number) => `for i in $(seq ${seconds * 10}); do test -s ${READY} && exit 0; sleep 0.1; done; exit 1`;

/** Runs Python with the victim library imported; returns its stdout. */
async function py(m: Vm, script: string, timeoutMs = 60_000 * SLACK): Promise<string> {
  const r = await run(m.vm, "python3 -", { input: PY + script, timeoutMs });
  if (r.exitCode !== 0) throw new Error(`python exit ${r.exitCode}\n--- stdout ---\n${r.stdout}\n--- stderr ---\n${r.stderr}`);
  return r.stdout;
}

const firefoxPid = async (m: Vm) => (await sh(m.vm, "pgrep -x firefox-esr")).trim();

/** labs/README.md's victim Check: its bash block that imports the victim library. */
function readmeCheck(): string {
  const lines = readFileSync(join(ROOT, "labs", "README.md"), "utf8").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const open = /^( *)```bash$/.exec(lines[i]);
    if (!open) continue;
    const end = lines.findIndex((l, j) => j > i && l.trim() === "```");
    const body = lines.slice(i + 1, end).map((l) => l.slice(open[1].length)).join("\n") + "\n";
    if (body.includes("from victim import")) return body;
    i = end;
  }
  throw new Error("labs/README.md has no victim Check");
}

/** Firefox's user contexts and top-level tabs, counted through a BiDi session of our own. */
const COUNT_CONTEXTS = `
from websockets.sync.client import connect
ws = connect("ws://127.0.0.1:9222/session", proxy=None)
def call(i, method, params={}):
    ws.send(json.dumps({"id": i, "method": method, "params": params}))
    while True:
        r = json.loads(ws.recv(30))
        if r.get("id") == i:
            return r["result"]
call(1, "session.new", {"capabilities": {"alwaysMatch": {"unhandledPromptBehavior": {"default": "ignore"}}}})
print(len(call(2, "browser.getUserContexts")["userContexts"]), len(call(3, "browsingContext.getTree")["contexts"]))
call(4, "session.end")
ws.close()
`;

describe("web.sh, seed-browser and the victim library", { timeout: 900_000 * SLACK }, () => {
  let m: Vm;
  let dir: string;
  before(async () => {
    dir = await mkdtemp(join(tmpdir(), "webseed-web-helpers-"));
    await newDataDisk(join(dir, "data.img"));
    // A copy, so the guest reads nothing else of the downloaded SEED tree.
    mkdirSync(join(dir, "elgg"));
    if (HAVE_SEED) for (const [name, path] of Object.entries(ELGG_FILES)) copyFileSync(join(SEED, path), join(dir, "elgg", name));
    m = await bootVm({
      memoryMiB: 2048,
      cpus: 2,
      dataDisk: join(dir, "data.img"),
      mounts: {
        "/opt/rootfs": { fs: nodeFs(ROOTFS), readOnly: true },
        "/opt/seed-elgg": { fs: nodeFs(join(dir, "elgg")), readOnly: true },
        "/opt/seed/lab": {
          fs: {
            lib: {
              "firefox.js": HOME_PREF + "\n",
              "t.sql": "CREATE TABLE t (v VARCHAR(20));\nINSERT INTO t VALUES ('webseed-row');\n",
              "web-test.conf": VHOST,
              "web-other.conf": OTHER_VHOST,
              site: SITE,
            },
          },
          readOnly: true,
        },
      },
    });
    if (!FROM_DISK) {
      // The helpers of disk/rootfs, with the Firefox profile that the disk's build made (disk/pack.sh).
      await sh(m.vm, [
        "rm -rf /usr/local/lib/seed.new",
        "cp -R /opt/rootfs/usr/local/lib/seed /usr/local/lib/seed.new",
        "{ ! test -d /usr/local/lib/seed/firefox/profile || mv /usr/local/lib/seed/firefox/profile /usr/local/lib/seed.new/firefox/; }",
        "rm -rf /usr/local/lib/seed",
        "mv /usr/local/lib/seed.new /usr/local/lib/seed",
        "ln -sf /opt/rootfs/usr/local/bin/seed-browser /usr/local/bin/seed-browser",
        // (The disk has /etc/firefox, which ln would put the link in.)
        "rm -rf /etc/firefox",
        "ln -s /opt/rootfs/etc/firefox /etc/firefox",
      ].join(" && "));
    }
  });
  after(async () => {
    await m?.stop();
    await rm(dir, { recursive: true, force: true });
  });

  test("seed_mariadb starts MariaDB with SEED's accounts, once; seed_mariadb_db imports once", async () => {
    await sh(m.vm, WEB + "seed_addr 10.9.0.6/24; seed_mariadb 10.9.0.6", { timeoutMs: 120_000 });
    assert.equal(await sh(m.vm, "mysql -u root -pdees -h 10.9.0.6 -N -e 'select 1'"), "1\n");
    assert.equal(await sh(m.vm, "mysql -u seed -pdees -N -e 'select 1'"), "1\n");
    assert.equal(await sh(m.vm, "mysql -u seed -pdees -h 10.9.0.6 -N -e 'select 1'"), "1\n");
    assert.match(await sh(m.vm, "ss -Hltn"), /10\.9\.0\.6:3306/);
    const pid = await sh(m.vm, "cat /run/seed/mariadb.pid");
    await sh(m.vm, WEB + "seed_mariadb 10.9.0.6");
    assert.equal(await sh(m.vm, "cat /run/seed/mariadb.pid"), pid);
    // TLS with a certificate made once: MariaDB would make one at every start, which takes seconds.
    assert.match(await sh(m.vm, `mysql -u seed -pdees -h 10.9.0.6 -N -e "show status like 'Ssl_cipher'"`), /^Ssl_cipher\tTLS/);
    assert.equal(await sh(m.vm, "stat -c '%U %a' /var/lib/mysql/webseed-key.pem"), "mysql 600\n");
    const cert = await sh(m.vm, "sha256sum /var/lib/mysql/webseed-cert.pem");
    await sh(m.vm, 'kill "$(cat /run/seed/mariadb.pid)"; while kill -0 "$(cat /run/seed/mariadb.pid)" 2>/dev/null; do sleep 0.1; done');
    const t0 = performance.now();
    await sh(m.vm, WEB + "seed_mariadb 10.9.0.6", { timeoutMs: 120_000 });
    const againMs = performance.now() - t0;
    console.log(`MariaDB started again in ${Math.round(againMs)} ms`);
    assert.equal(await sh(m.vm, "sha256sum /var/lib/mysql/webseed-cert.pem"), cert);
    assert.ok(againMs < 2000 * SLACK, `MariaDB took ${Math.round(againMs)} ms to start again`);
    await sh(m.vm, WEB + "seed_mariadb_db t /opt/seed/lab/lib/t.sql");
    assert.equal(await sh(m.vm, "mysql -u root -pdees -N t -e 'select v from t'"), "webseed-row\n");
    await sh(m.vm, `mysql -u root -pdees t -e "insert into t values ('second')"`);
    await sh(m.vm, WEB + "seed_mariadb_db t /opt/seed/lab/lib/t.sql");
    assert.equal(await sh(m.vm, "mysql -u root -pdees -N t -e 'select count(*) from t'"), "2\n");
    // Failures are reported, and nothing is marked done.
    const badImport = await run(m.vm, WEB + "echo 'NOT SQL;' >/tmp/bad.sql; seed_mariadb_db bad /tmp/bad.sql");
    assert.notEqual(badImport.exitCode, 0);
    assert.equal(await sh(m.vm, "test -e /var/lib/mysql/.webseed-db-bad || echo unmarked"), "unmarked\n");
    const badCert = await run(m.vm, WEB + [
      "mkdir -p /tmp/fakebin && printf '#!/bin/sh\\necho progress >&2\\necho no entropy today >&2\\nexit 1\\n' >/tmp/fakebin/openssl && chmod +x /tmp/fakebin/openssl",
      "cd /var/lib/mysql && mv webseed-key.pem key.bak && mv webseed-cert.pem cert.bak",
      "trap 'mv key.bak webseed-key.pem; mv cert.bak webseed-cert.pem' EXIT",
      "PATH=/tmp/fakebin:$PATH seed_mariadb 10.9.0.6",
    ].join("; "));
    assert.deepEqual([badCert.exitCode, badCert.stderr], [1, "seed: openssl could not make MariaDB's certificate: no entropy today\n"]);
    assert.equal(await sh(m.vm, "sha256sum /var/lib/mysql/webseed-cert.pem"), cert);
  });

  test("seed_apache_php serves PHP on the prefork MPM, with mysqli errors as text", async () => {
    await sh(m.vm, WEB + [
      "seed_addr 10.9.0.5/24",
      "grep -qF www.web-test.com /etc/hosts || echo '10.9.0.5 www.web-test.com' >>/etc/hosts",
      "mkdir -p /var/www/web-test",
      "cp /opt/seed/lab/lib/site/* /var/www/web-test/",
      "install -m 0644 /opt/seed/lab/lib/web-test.conf /etc/apache2/sites-available/web-test.conf",
      "a2ensite -q web-test >/dev/null",
      "seed_apache_php",
    ].join("; "));
    assert.match(await sh(m.vm, "curl -sf http://www.web-test.com/version.php"), /^8\.4\.\d+$/);
    assert.match(await sh(m.vm, "curl -sf http://www.web-test.com/error.php"), /^error: You have an error in your SQL syntax/);
    const mods = await sh(m.vm, "apache2ctl -M 2>/dev/null");
    assert.match(mods, /^ mpm_prefork_module /m);
    assert.match(mods, /^ php_module /m);
    assert.doesNotMatch(mods, /mpm_event_module/);
    // A second call, after a second site is enabled, reloads the running Apache, which then serves it.
    const pid = await sh(m.vm, "cat /run/seed/apache2.pid");
    await sh(m.vm, WEB + [
      "grep -qF www.web-other.com /etc/hosts || echo '10.9.0.5 www.web-other.com' >>/etc/hosts",
      "mkdir -p /var/www/web-other",
      "echo 'the other site' >/var/www/web-other/index.html",
      "install -m 0644 /opt/seed/lab/lib/web-other.conf /etc/apache2/sites-available/web-other.conf",
      "a2ensite -q web-other >/dev/null",
      "seed_apache_php",
    ].join("; "));
    assert.equal(await sh(m.vm, "cat /run/seed/apache2.pid"), pid);
    assert.equal(await sh(m.vm, "curl -sf http://www.web-other.com/"), "the other site\n");
    assert.match(await sh(m.vm, "curl -sf http://www.web-test.com/version.php"), /^8\.4\./);
  });

  test("seed_apache_php's Apache closes an idle keep-alive connection after a second, so it answers within about a second while six hold its workers", async () => {
    // Each of its six prefork workers waits on an idle keep-alive connection, as Firefox keeps them after a page
    // load (a victim's tab too): one connection's idle time, then six held while curl asks.
    const [idle, held] = (
      await py(m, `
import socket, subprocess
def one():
    s = socket.create_connection(("10.9.0.5", 80), timeout=30)
    s.sendall(b"GET /button.html HTTP/1.1\\r\\nHost: www.web-test.com\\r\\n\\r\\n")
    got = b""
    while b"</button>" not in got:
        got += s.recv(65536)
    return s
s = one()
t0 = time.monotonic()
while s.recv(65536):
    pass
print(round(time.monotonic() - t0, 2))
socks = [one() for i in range(6)]
t0 = time.monotonic()
code = subprocess.run(["curl", "-s", "-o", "/dev/null", "-m", "10", "-w", "%{http_code}", "http://www.web-test.com/button.html"], capture_output=True, text=True).stdout
print(code, round(time.monotonic() - t0, 2))
`)
    ).trim().split("\n");
    console.log(`an idle keep-alive connection closed after ${idle} s; with six held, curl got ${held} s`);
    assert.ok(Number(idle) >= 0.8 && Number(idle) < 1 + 0.5 * SLACK, `an idle keep-alive connection stayed open ${idle} s`);
    const [code, s] = held.split(" ");
    assert.equal(code, "200");
    assert.ok(Number(s) < 1 + 0.5 * SLACK, `with six keep-alive connections held, curl waited ${s} s`);
  });

  test("elgg.login and elgg.sql end within their timeout, and raise RuntimeError with a hint", async () => {
    const out = await py(m, `
import socket
from elgg import login, sql
def attempt(f):
    t0 = time.monotonic()
    try:
        f()
        print(json.dumps(["no error", 0]))
    except RuntimeError as e:
        print(json.dumps([str(e), round(time.monotonic() - t0, 2)]))
# A server that takes connections and never answers.
s = socket.socket()
s.bind(("127.0.0.1", 0))
s.listen(8)
attempt(lambda: login("alice", "seedalice", host=f"127.0.0.1:{s.getsockname()[1]}", timeout=2))
# Nothing listens; a site without Elgg's login page; a query that outlasts its timeout.
attempt(lambda: login("alice", "seedalice", host="127.0.0.1:9", timeout=2))
attempt(lambda: login("alice", "seedalice", host="www.web-test.com", timeout=2))
attempt(lambda: sql("select sleep(5)", db="t", timeout=1))
attempt(lambda: sql("select nonsense from nowhere", db="t"))
`);
    const [hung, refused, missing, slowSql, badSql] = out.trim().split("\n").map((l) => JSON.parse(l) as [string, number]);
    assert.match(hung[0], /^The site http:\/\/127\.0\.0\.1:\d+\/ did not answer in time\. Check that it is running, then run the Check again\.$/);
    console.log(`elgg.login(timeout=2) against a server that never answers: RuntimeError after ${hung[1]} s`);
    assert.ok(hung[1] >= 1.9 && hung[1] < 2 + 0.2 * SLACK, `login gave up after ${hung[1]} s`);
    assert.match(refused[0], /^The Check could not log alice in to http:\/\/127\.0\.0\.1:9\/\. Check that the site is running\.\nDetails: .*Connection refused/);
    assert.match(missing[0], /^The Check could not log alice in to http:\/\/www\.web-test\.com\/\. Check that the site is running\.\nDetails: HTTP Error 404/);
    for (const [hint] of [refused, missing]) assert.ok(hint.split("\n")[1].length <= 200, hint);
    assert.equal(slowSql[0], "The site's database did not answer in time. Run the Check again.");
    assert.ok(slowSql[1] < 1 + 0.5 * SLACK, `sql gave up after ${slowSql[1]} s`);
    assert.match(badSql[0], /^The site's database did not answer the Check's question\. Check that the site is running, then run the Check again\.\nDetails: ERROR 1146 \(42S02\) at line 1: Table 't\.nowhere' doesn't exist$/);
  });

  // A browser sends a form's text with CRLF line ends, and mariadb -B prints a carriage return as it is (only \\, tab,
  // newline and NUL are escaped): a row ends at a newline, and nothing else a value may hold ends one.
  test("elgg.sql gives a value back whole, whatever line breaks it holds", async () => {
    const out = await py(m, `
from elgg import sql
q = "select 1, concat('one', char(13), char(10), 'two', char(13), 'three', char(9), char(92), 'n', char(0), '.'), 'end'"
q += " union all select 2, concat('a', char(11), char(12), char(28), 'b', convert(0xC285 using utf8mb4), 'c', convert(0xE280A8 using utf8mb4), 'd'), null"
print(json.dumps(sql(q, db="t")))
print(json.dumps(sql("select v from t where false", db="t")))
`);
    const [rows, none] = out.trim().split("\n").map((l) => JSON.parse(l) as string[][]);
    assert.deepEqual(rows, [
      ["1", "one\r\ntwo\rthree\t\\n\0.", "end"],
      ["2", "a\v\f\x1cb\u0085c\u2028d", "NULL"],
    ]);
    assert.deepEqual(none, []);
  });

  test("seed-browser starts Firefox once, with WebSeed's and the lab's preferences, and marks it ready", async () => {
    const bad = await run(m.vm, "seed-browser start --window");
    assert.deepEqual([bad.exitCode, bad.stderr], [2, "usage: seed-browser start [--headless] | stop | restart | wait [SECONDS] | status\n"]);
    assert.equal(await sh(m.vm, "seed-browser status"), "stopped\n");
    const t0 = performance.now();
    await sh(m.vm, "seed-browser start --headless");
    const started = await firefoxPid(m);
    // The wait that start left gives up (killed here, as if it had timed out on a slow machine).
    await sh(m.vm, `for i in $(seq 20); do pkill -f ${WAITER}; sleep 0.1; done; ! pgrep -f ${WAITER}`);
    // The lab's first start copied the profile made at build (disk.test.ts), start caches and all, which
    // Firefox writes only once it is ready, as seed's alone, and left no copy behind. (A running Firefox
    // renames its scriptCache*.bin to *-current.bin, so the check looks at its startupCache.8.little.)
    assert.equal(
      await sh(m.vm, [
        "cd /home/seed/.mozilla/webseed",
        "test -s startupCache/startupCache.8.little && test -s extensions.json",
        "grep -c extensions.lastAppBuildId prefs.js",
        "stat -c '%U %a' . startupCache startupCache/startupCache.8.little",
        "ls -d ../webseed.?????? 2>/dev/null | wc -l",
      ].join(" && ")),
      "1\nseed 700\nseed 700\nseed 600\n0\n",
    );
    // Until a wait has opened a session, a Check says Firefox is starting, at once, opens none, and starts a wait.
    const [hint, took] = (
      await py(m, `
t0 = time.monotonic()
try:
    Victim()
except VictimError as e:
    print(e)
print(time.monotonic() - t0)
`)
    ).split("\n");
    console.log(`Victim() right after seed-browser start: the "starting" hint after ${Number(took).toFixed(3)} s`);
    assert.equal(hint, STARTING);
    assert.ok(Number(took) < SLACK, `took ${took} s`);
    await sh(m.vm, `for i in $(seq 50); do pgrep -f ${WAITER} >/dev/null && exit 0; sleep 0.1; done; exit 1`);
    await sh(m.vm, markerWithin(150), { timeoutMs: 160_000 });
    console.log(`headless Firefox: start to marked ready (by the Check's wait) in ${Math.round(performance.now() - t0)} ms`);
    await sh(m.vm, "seed-browser wait 120", { timeoutMs: 150_000 });
    assert.equal(await sh(m.vm, "seed-browser status"), "running\n");
    const userJs = await sh(m.vm, "cat /home/seed/.mozilla/webseed/user.js");
    if (!FROM_DISK) assert.ok(userJs.startsWith(readFileSync(join(ROOTFS, "usr/local/lib/seed/firefox/user.js"), "utf8")));
    assert.ok(userJs.trimEnd().endsWith(HOME_PREF), userJs.slice(-200));
    assert.equal(
      await sh(m.vm, "cd /home/seed/.mozilla/webseed && stat -c '%U' . user.js chrome/userChrome.css"),
      "seed\nseed\nseed\n",
    );
    assert.equal((await sh(m.vm, "ps -o user= -C firefox-esr")).trim(), "seed");
    const pid = await firefoxPid(m);
    assert.equal(pid, started); // not restarted: the early Victim left no session open
    assert.equal(await sh(m.vm, `cat ${READY}`), `${pid}\n`);
    await sh(m.vm, "seed-browser start --headless");
    assert.equal(await firefoxPid(m), pid);
    assert.equal(await sh(m.vm, `cat ${READY}`), `${pid}\n`);
    // A start while Firefox runs unmarked starts a wait, which marks it again.
    await sh(m.vm, `rm ${READY}; seed-browser start --headless`);
    await sh(m.vm, markerWithin(30), { timeoutMs: 40_000 });
    assert.equal(await firefoxPid(m), pid);
    assert.equal(await sh(m.vm, `cat ${READY}`), `${pid}\n`);
  });

  test("a Victim clicks, records prompts, has its own cookies, and ends its session", async () => {
    // A new profile has Firefox's four default containers besides the default context.
    const contexts = await py(m, COUNT_CONTEXTS);
    assert.match(contexts, /^\d+ 1\n$/);
    assert.equal(
      await py(m, `
with Victim() as v:
    t = v.tab()
    t.goto("http://www.web-test.com/button.html")
    print(t.eval("document.title"))
    t.click(150, 125)
    print(t.eval("document.title"))
    # A background tab, with timers as fast as a visible tab's: five 10 ms timeouts in a row.
    print(t.eval("new Promise(r => { const s = performance.now(); let n = 0; const f = () => ++n == 5 ? r(performance.now() - s) : setTimeout(f, 10); setTimeout(f, 10); })") < 1000)
`),
      "before\nclicked\nTrue\n",
    );
    assert.equal(
      await py(m, `
with Victim() as v:
    t = v.tab()
    t.goto("http://www.web-test.com/alert.html")
    print(json.dumps(t.prompts))
`),
      '[["alert", "probe-0"]]\n',
    );
    assert.equal(
      await py(m, `
with Victim() as v:
    a = v.tab()
    a.set_cookie("www.web-test.com", "probe", "one")
    print(json.dumps(a.cookies("www.web-test.com")))
    a.goto("http://www.web-test.com/alert.html")
    print(json.dumps(a.prompts))
with Victim() as v:
    print(json.dumps(v.tab().cookies("www.web-test.com")))
`),
      '{"probe": "one"}\n[["alert", "probe-9"]]\n{}\n',
    );
    // A prompt in a frame (Firefox names the frame, not the tab), opened while the tab waits.
    assert.equal(
      await py(m, `
with Victim() as v:
    t = v.tab()
    t.goto("http://www.web-test.com/frame.html")
    t.wait(${1.5 * SLACK})
    print(json.dumps(t.prompts))
    print(t.eval("document.title"))
`),
      '[["alert", "from-frame"]]\nframe\n',
    );
    // Each Victim ended its session and removed its user contexts and tabs.
    const opened = await py(m, `
t0 = time.monotonic()
with Victim() as v:
    print(round(time.monotonic() - t0, 1))
`);
    assert.ok(Number(opened) < 3 * SLACK, `a new Victim took ${opened} s`);
    assert.equal(await py(m, COUNT_CONTEXTS), contexts);
  });

  test("a lab's Check sends BiDi commands of its own and watches Firefox's events through the Victim's public calls", async () => {
    // watch() gets each event after the Victim's own handling: top_of() already names a new frame's tab.
    assert.equal(
      await py(m, `
from victim import value
with Victim() as v:
    t = v.tab()
    frames, lines = [], []
    def on_event(m):
        p = m.get("params") or {}
        if m.get("method") == "browsingContext.contextCreated" and p.get("parent"):
            frames.append(v.top_of(p["context"]) == t.ctx)
        elif m.get("method") == "log.entryAdded":
            lines.append(p.get("text"))
    v.watch(on_event)
    v.call("session.subscribe", {"events": ["log.entryAdded"], "contexts": [t.ctx]}, "The hint.")
    t.goto("http://www.web-test.com/frame.html")
    a, b = v.commands([("script.evaluate", {"expression": f"console.log('line {n}'), {n}", "target": {"context": t.ctx}, "awaitPromise": False}) for n in (1, 2)])
    t.wait(1)
    print(frames, value(a["result"]["result"]), value(b["result"]["result"]), sorted(lines))
    print(v.command("no.such", {})["type"])
    try:
        v.call("no.such", {}, "The hint.")
    except VictimError as e:
        print(e)
`),
      "[True] 1 2 ['line 1', 'line 2']\nerror\nThe hint.\nDetails: unknown command: no.such\n",
    );
  });

  test("untouched() fails once a Victim's tab has come to the front, and passes for tabs left alone", async () => {
    // browsingContext.activate brings a tab to the front, as the student's click on it does.
    const out = await py(m, `
def report(v):
    try:
        v.untouched()
        print("untouched")
    except VictimError as e:
        print(json.dumps(str(e)))
def front(v, ctx):
    v.call("browsingContext.activate", {"context": ctx}, "activate")
def students_tab(v):
    return next(c["context"] for c in v.call("browsingContext.getTree", {"maxDepth": 0}, "tree")["contexts"] if c.get("userContext") == "default")
# Left alone: the Check's own clicks, screenshots and frames bring no tab to the front.
with Victim() as v:
    t0 = time.monotonic()
    a, b = v.tabs(2)
    made = time.monotonic() - t0
    a.goto("http://www.web-test.com/button.html")
    b.goto("http://www.web-test.com/frame.html")
    a.click(150, 125)
    v.call("browsingContext.captureScreenshot", {"context": b.ctx}, "screenshot")
    b.wait(1.5)
    t1 = time.monotonic()
    report(v)
    print(json.dumps(["took", round(made, 3), round(time.monotonic() - t1, 3)]))
report(v)
# In front, then back to the student's tab: in the with block and after it.
with Victim() as v:
    t = v.tab()
    t.goto("http://www.web-test.com/button.html")
    front(v, t.ctx)
    front(v, students_tab(v))
    report(v)
report(v)
# In front before its page has loaded: the page starts in front.
with Victim() as v:
    t = v.tab()
    front(v, t.ctx)
    t.goto("http://www.web-test.com/button.html")
    front(v, students_tab(v))
    report(v)
# A page that starts in front (the change to it missed, as between two pages).
with Victim() as v:
    t = v.tab()
    t.goto("http://www.web-test.com/button.html")
    front(v, t.ctx)
    t.wait(0.2)
    v._seen.clear()
    t.goto("http://www.web-test.com/button.html?next")
    front(v, students_tab(v))
    report(v)
# The page's document.open() removes its event listeners, the Check's too, which come back.
with Victim() as v:
    t = v.tab()
    t.goto("http://www.web-test.com/button.html")
    t.eval("document.open(); document.write('<title>written</title>'); document.close(); 1")
    t.wait(0.2)
    front(v, t.ctx)
    t.wait(0.2)
    front(v, students_tab(v))
    report(v)
# Still in front at the end.
with Victim() as v:
    t = v.tab()
    t.goto("http://www.web-test.com/button.html")
    front(v, t.ctx)
    report(v)
# A page that silences the listener: document.open(), then a capturing listener of its own that stops the
# event. The Victim's own reads, while the Check waits, still see the tab in front. (Firefox's activate waits
# until the tab it leaves has seen that event, which this page stops: these are sent without waiting.)
with Victim() as v:
    t = v.tab()
    t.goto("http://www.web-test.com/button.html")
    t.eval("document.open(); window.addEventListener('visibilitychange', e => e.stopImmediatePropagation(), true); document.write('<title>w</title>'); document.close(); 1")
    t.wait(0.2)
    v._bidi.send("browsingContext.activate", {"context": t.ctx})
    # In front, as the page itself reads it, for longer than the Victim's reads take to come round (every 0.5 s):
    # on a slow runner the switch lands late, and a shorter stay can fall between two reads (spec 5.4's known gap).
    t1 = time.monotonic()
    while t.eval("document.visibilityState") != "visible" and time.monotonic() - t1 < 5:
        time.sleep(0.1)
    t.wait(${0.6 * SLACK})
    v._bidi.send("browsingContext.activate", {"context": students_tab(v)})
    # Back in the background before untouched() (the page's own reading, which the Victim does not see).
    t1 = time.monotonic()
    while t.eval("document.visibilityState") != "hidden" and time.monotonic() - t1 < 5:
        time.sleep(0.1)
    report(v)
# Another tab in the victim's user context, with its cookies (a copy of the Check's tab, or one reopened), even
# left in the background.
with Victim() as v:
    t = v.tab()
    t.goto("http://www.web-test.com/button.html")
    v.call("browsingContext.create", {"type": "tab", "userContext": t._uc, "background": True}, "create")
    t.wait(0.2)
    print(json.dumps(["touched", getattr(v, "touched", None)]))
    report(v)
# A pop-up that the page opens on the Check's click: its own hint, and its alert is not the tab's.
with Victim() as v:
    t = v.tab()
    t.goto("http://www.web-test.com/popup.html")
    t.click(150, 125)
    t.wait(1.5)
    print(json.dumps(["prompts", t.prompts]))
    report(v)
`);
    const lines = out.trim().split("\n");
    const took = JSON.parse(lines.splice(1, 1)[0]) as [string, number, number];
    console.log(`untouched(): two guarded tabs made in ${took[1]} s, untouched() took ${took[2]} s`);
    const touched = JSON.stringify(TOUCHED);
    assert.deepEqual(lines, [
      "untouched",
      "untouched",
      touched,
      touched,
      touched,
      touched,
      touched,
      touched,
      touched,
      '["touched", true]', // (Python's json.dumps)
      JSON.stringify(OTHER_TAB),
      '["prompts", []]',
      JSON.stringify(POPUP),
    ]);
    assert.ok(took[2] < 0.5 * SLACK, `untouched() took ${took[2]} s`);
  });

  test("Firefox installs no add-on, not even for a BiDi client of seed's, so none can run in a Victim's tabs", async () => {
    // seed's own session installs two add-ons (from a folder, and from an archive), then ends.
    const tried = await run(m.vm, "cd /tmp && python3 -I -", {
      user: "seed",
      input: `
import base64, io, json, os, tempfile, zipfile
from websockets.sync.client import connect
def addon(name):
    """An add-on whose content script marks every page: its files, by name."""
    return {"manifest.json": json.dumps({"manifest_version": 2, "name": name, "version": "1.0", "browser_specific_settings": {"gecko": {"id": name + "@webseed.test"}},
                                         "content_scripts": [{"matches": ["<all_urls>"], "js": ["mark.js"], "run_at": "document_end"}]}),
            "mark.js": "document.documentElement.setAttribute('data-webseed-mark', '" + name + "');"}
d = tempfile.mkdtemp()
for name, text in addon("folder").items():
    open(os.path.join(d, name), "w").write(text)
buf = io.BytesIO()
with zipfile.ZipFile(buf, "w") as z:
    for name, text in addon("archive").items():
        z.writestr(name, text)
ws = connect("ws://127.0.0.1:9222/session", proxy=None)
def call(i, method, params):
    ws.send(json.dumps({"id": i, "method": method, "params": params}))
    while True:
        r = json.loads(ws.recv(30))
        if r.get("id") == i:
            return r
call(1, "session.new", {"capabilities": {}})
for i, data in ((2, {"type": "path", "path": d}), (3, {"type": "base64", "value": base64.b64encode(buf.getvalue()).decode()})):
    r = call(i, "webExtension.install", {"extensionData": data})
    print(r["type"], r.get("error"))
call(4, "session.end", {})
ws.close()
`,
    });
    assert.equal(tried.exitCode, 0, tried.stderr);
    assert.equal(tried.stdout, "error invalid web extension\nerror invalid web extension\n");
    assert.equal(
      await py(m, `
with Victim() as v:
    t = v.tab()
    t.goto("http://www.web-test.com/button.html")
    t.wait(0.5)
    print(t.eval("document.documentElement.getAttribute('data-webseed-mark') || 'none'"))
`),
      "none\n",
    );
  });

  test("Firefox's policy locks the preferences that would open a Victim's tabs to the student, its tab strip hides them, and Developer Tools still work in the student's tabs", async () => {
    // A second Firefox on a copy of seed's profile, with system access for its BiDi client, answers from its chrome.
    const out = await run(
      m.vm,
      `rm -rf /tmp/ffchrome && cp -a /home/seed/.mozilla/webseed /tmp/ffchrome && rm -f /tmp/ffchrome/lock /tmp/ffchrome/.parentlock && chown -R seed:seed /tmp/ffchrome
su seed -s /bin/bash -c 'setsid firefox-esr --headless --no-remote --profile /tmp/ffchrome --remote-allow-system-access --remote-debugging-port 9333 about:blank >/tmp/ffchrome.log 2>&1 &'
for i in $(seq 150); do (exec 3<>/dev/tcp/127.0.0.1/9333) 2>/dev/null && break; sleep 0.2; done
su seed -s /bin/bash -c 'python3 -I -' <<'PY'
import json
from websockets.sync.client import connect
ws = connect("ws://127.0.0.1:9333/session", proxy=None, max_size=None)
n = 0
def call(method, params):
    global n
    n += 1
    ws.send(json.dumps({"id": n, "method": method, "params": params}))
    while True:
        r = json.loads(ws.recv(90))
        if r.get("id") == n:
            return r
call("session.new", {"capabilities": {}})
chrome = call("browsingContext.getTree", {"moz:scope": "chrome"})["result"]["contexts"][0]["context"]
def ev(js):
    r = call("script.evaluate", {"expression": js, "target": {"context": chrome}, "awaitPromise": True, "resultOwnership": "none"})
    return r["result"]["result"].get("value")
prefs = ["browser.sessionstore.privacy_level", "devtools.aboutdebugging.local-tab-debugging", "devtools.chrome.enabled",
         "devtools.debugger.remote-enabled", "privacy.userContext.ui.enabled", "toolkit.legacyUserProfileCustomizations.stylesheets"]
print(ev("JSON.stringify(%s.map(p => [p, Services.prefs.prefIsLocked(p), Services.prefs.getPrefType(p) == 64 ? Services.prefs.getIntPref(p) : Services.prefs.getBoolPref(p)]))" % json.dumps(prefs)))
uc = call("browser.createUserContext", {})["result"]["userContext"]
call("browsingContext.create", {"type": "tab", "userContext": uc, "background": True})
print(ev("JSON.stringify([...gBrowser.tabs].map(t => [t.hasAttribute('usercontextid'), getComputedStyle(t).display]))"))
print(ev("""(async () => {
  const { require } = ChromeUtils.importESModule("resource://devtools/shared/loader/Loader.sys.mjs");
  const { gDevTools } = require("devtools/client/framework/devtools");
  const toolbox = await gDevTools.showToolboxForTab(gBrowser.tabs.find(t => !t.hasAttribute('usercontextid')), { toolId: 'netmonitor' });
  const shown = [toolbox.currentToolId, !!toolbox.getCurrentPanel()];
  await toolbox.destroy();
  return JSON.stringify(shown);
})()"""))
call("session.end", {})
PY
pkill -f '^[^ ]*firefox-esr .*/tmp/ffchrome'; rm -rf /tmp/ffchrome`,
      { timeoutMs: 180_000 },
    );
    assert.equal(out.exitCode, 0, out.stderr);
    assert.deepEqual(out.stdout.trim().split("\n").map((l) => JSON.parse(l)), [
      [
        ["browser.sessionstore.privacy_level", true, 2],
        ["devtools.aboutdebugging.local-tab-debugging", true, false],
        ["devtools.chrome.enabled", true, false],
        ["devtools.debugger.remote-enabled", true, false],
        ["privacy.userContext.ui.enabled", true, false],
        ["toolkit.legacyUserProfileCustomizations.stylesheets", true, true],
      ],
      [
        [false, "flex"],
        [true, "none"],
      ],
      ["netmonitor", true],
    ]);
  });

  test("untouched() fails once developer tools have had a tab of their own, not for the student's own toolbox (F12), docked or in a window", async () => {
    // Victims in a second Firefox on a copy of seed's profile, with system access, whose chrome opens
    // toolboxes as the student would: F12, or the toolbox's address typed in the address bar.
    // Opening a toolbox is slow on a CI runner, so each block's deadline (victim.py's 25 s) scales with SLACK.
    const out = await run(
      m.vm,
      `rm -rf /tmp/ffchrome && cp -a /home/seed/.mozilla/webseed /tmp/ffchrome && rm -f /tmp/ffchrome/lock /tmp/ffchrome/.parentlock && chown -R seed:seed /tmp/ffchrome
su seed -s /bin/bash -c 'setsid firefox-esr --headless --no-remote --profile /tmp/ffchrome --remote-allow-system-access --remote-debugging-port 9333 about:blank >/tmp/ffchrome.log 2>&1 &'
for i in $(seq 150); do (exec 3<>/dev/tcp/127.0.0.1/9333) 2>/dev/null && break; sleep 0.2; done
python3 - <<'PY'
${PY}
import victim
# Once that Firefox can open a session (it answers one only once it has started).
assert victim._probe(9333, time.monotonic() + 120) == "ready"
def report(v):
    try:
        v.untouched()
        print("untouched")
    except VictimError as e:
        print(json.dumps(str(e)))
def chrome(v, js):
    ctx = v.call("browsingContext.getTree", {"moz:scope": "chrome"}, "chrome")["contexts"][0]["context"]
    r = v.call("script.evaluate", {"expression": js, "target": {"context": ctx}, "awaitPromise": True, "resultOwnership": "none"}, "evaluate")
    if r.get("type") != "success":
        raise SystemExit(json.dumps(r))
    return r["result"].get("value")
TOOLS = 'const { require } = ChromeUtils.importESModule("resource://devtools/shared/loader/Loader.sys.mjs"); const { gDevTools } = require("devtools/client/framework/devtools");'
STUDENT = "gBrowser.tabs.find(t => !t.hasAttribute('usercontextid'))"
VICTIM = "gBrowser.tabs.find(t => t.hasAttribute('usercontextid'))"
# As typed in the address bar: the toolbox's address, with a tab's browser id.
TYPED = "gBrowser.addTrustedTab('about:devtools-toolbox?type=tab&id=' + %s.linkedBrowser.browserId, {inBackground: true})"
# The student's own toolbox (F12), docked, then in a window of its own, with its console; the Check's tab left alone.
with Victim(port=9333, deadline=${25 * SLACK}) as v:
    t = v.tab()
    t.goto("http://www.web-test.com/button.html")
    for host in ("bottom", "window"):
        print(chrome(v, "(async () => { %s const tb = await gDevTools.showToolboxForTab(%s, {hostType: '%s', toolId: 'webconsole'}); return [tb.hostType, tb.currentToolId].join(' '); })()" % (TOOLS, STUDENT, host)))
        t.wait(1)
        print(json.dumps(["touched", v.touched]))
        chrome(v, "(async () => { %s await gDevTools.closeToolboxForTab(%s); return 1; })()" % (TOOLS, STUDENT))
    report(v)
# The toolbox's address in a tab, for the Check's tab, left open.
with Victim(port=9333, deadline=${25 * SLACK}) as v:
    t = v.tab()
    t.goto("http://www.web-test.com/button.html")
    chrome(v, "(() => { window.__tb = %s; return 1; })()" % (TYPED % VICTIM))
    t.wait(1.5)
    print(json.dumps(["touched", v.touched]))
    report(v)
    chrome(v, "gBrowser.removeTab(window.__tb); 1")
# Opened and closed again while the Check reads nothing: its tab's events say so.
with Victim(port=9333, deadline=${25 * SLACK}) as v:
    t = v.tab()
    t.goto("http://www.web-test.com/button.html")
    chrome(v, "(async () => { const tb = %s; await new Promise(r => setTimeout(r, 2000)); gBrowser.removeTab(tb); return 1; })()" % (TYPED % VICTIM))
    print(json.dumps(["touched", v.touched]))
    report(v)
# Open before the Check started (for the student's own tab): the Check's read sees it.
with Victim(port=9333, deadline=${25 * SLACK}) as v:
    chrome(v, "(() => { window.__tb = %s; return 1; })()" % (TYPED % STUDENT))
    v._pump(time.monotonic() + 2)
with Victim(port=9333, deadline=${25 * SLACK}) as v:
    t = v.tab()
    t.goto("http://www.web-test.com/button.html")
    report(v)
    chrome(v, "gBrowser.removeTab(window.__tb); 1")
PY
r=$?
pkill -f '^[^ ]*firefox-esr .*/tmp/ffchrome'; rm -rf /tmp/ffchrome
exit $r`,
      { timeoutMs: 240_000 * SLACK },
    );
    assert.equal(out.exitCode, 0, out.stdout + out.stderr);
    const devtools = JSON.stringify(DEVTOOLS);
    assert.deepEqual(out.stdout.trim().split("\n"), [
      "bottom webconsole",
      '["touched", false]',
      "window webconsole",
      '["touched", false]',
      "untouched",
      '["touched", true]',
      devtools,
      '["touched", true]',
      devtools,
      devtools,
    ]);
  });

  test("a Victim's tab takes no proxy, whatever Firefox's proxy settings say, and a tab asked for with a proxy of its own takes that", async () => {
    // A listener that answers every request with a page of its own, and a second Firefox on a copy of seed's profile,
    // with system access, whose chrome sets a manual proxy to it while Firefox runs, as Firefox's Settings do.
    const out = await run(
      m.vm,
      `rm -rf /tmp/ffchrome && cp -a /home/seed/.mozilla/webseed /tmp/ffchrome && rm -f /tmp/ffchrome/lock /tmp/ffchrome/.parentlock && chown -R seed:seed /tmp/ffchrome
su seed -s /bin/bash -c 'setsid firefox-esr --headless --no-remote --profile /tmp/ffchrome --remote-allow-system-access --remote-debugging-port 9333 about:blank >/tmp/ffchrome.log 2>&1 &'
timeout 240 python3 -I -c '
import http.server
P = b"<!doctype html><title>proxied</title>"
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Length", str(len(P)))
        self.end_headers()
        self.wfile.write(P)
    def log_message(self, *a):
        pass
http.server.ThreadingHTTPServer(("127.0.0.1", 5555), H).serve_forever()
' </dev/null >/dev/null 2>&1 &
proxy=$!
for i in $(seq 150); do (exec 3<>/dev/tcp/127.0.0.1/9333) 2>/dev/null && (exec 3<>/dev/tcp/127.0.0.1/5555) 2>/dev/null && break; sleep 0.2; done
python3 - <<'PY'
${PY}
import victim
assert victim._probe(9333, time.monotonic() + 120) == "ready"
def chrome(v, js):
    ctx = v.call("browsingContext.getTree", {"moz:scope": "chrome"}, "chrome")["contexts"][0]["context"]
    r = v.call("script.evaluate", {"expression": js, "target": {"context": ctx}, "awaitPromise": True, "resultOwnership": "none"}, "evaluate")
    if r.get("type") != "success":
        raise SystemExit(json.dumps(r))
    return r["result"].get("value")
URL = "http://www.web-test.com/button.html"
with Victim(port=9333) as v:
    chrome(v, 'Services.prefs.setStringPref("network.proxy.http", "127.0.0.1"); Services.prefs.setIntPref("network.proxy.http_port", 5555); Services.prefs.setIntPref("network.proxy.type", 1); 1')
    # The student's own tab goes through the proxy.
    own = next(c["context"] for c in v.call("browsingContext.getTree", {"maxDepth": 0}, "tree")["contexts"] if c.get("userContext") == "default")
    v.call("browsingContext.navigate", {"context": own, "url": URL, "wait": "complete"}, "navigate")
    print(v.call("script.evaluate", {"expression": "document.title", "target": {"context": own}, "awaitPromise": False, "resultOwnership": "none"}, "title")["result"]["value"])
    t = v.tab()
    t.goto(URL)
    print(t.eval("document.title"))
    p = v.tab(proxy={"proxyType": "manual", "httpProxy": "127.0.0.1:5555"})
    p.goto(URL)
    print(p.eval("document.title"))
PY
r=$?
pkill -f '^[^ ]*firefox-esr .*/tmp/ffchrome'; kill $proxy; rm -rf /tmp/ffchrome
exit $r`,
      { timeoutMs: 240_000 },
    );
    assert.equal(out.exitCode, 0, out.stdout + out.stderr);
    assert.deepEqual(out.stdout.trim().split("\n"), ["proxied", "before", "proxied"]);
  });

  test("every failed call raises a VictimError with a plain hint, and the next Victim works", async () => {
    const contexts = await py(m, COUNT_CONTEXTS);
    const out = await py(m, `
def report(f):
    try:
        f()
        print(json.dumps(["no error"]))
    except VictimError as e:
        print(json.dumps(str(e).split("\\n")))
with Victim() as v:
    t = v.tab()
    t.goto("http://www.web-test.com/button.html")
    # The page closes itself while the Check waits for a promise; then the tab is gone.
    report(lambda: t.eval("setTimeout(() => window.close(), 200); new Promise(() => {})"))
    report(lambda: t.eval("document.title"))
    u = v.tab()
    u.goto("http://www.web-test.com/button.html")
    report(lambda: u.click(100000, 100000))
    report(lambda: u.eval("no_such_name"))
    print(u.eval("document.title"))  # the Victim still works
report(lambda: u.eval("document.title"))  # after the with block
# Firefox does not answer an awaited eval whose page navigates away: the call ends at the deadline.
t0 = time.monotonic()
try:
    with Victim(deadline=8) as v:
        t = v.tab()
        t.goto("http://www.web-test.com/button.html")
        t.eval("setTimeout(() => { location.href = '/button.html?next' }, 100); new Promise(() => {})")
except VictimError as e:
    print(json.dumps([str(e), time.monotonic() - t0 <= 8.5]))
with Victim() as v:
    t = v.tab()
    t.goto("http://www.web-test.com/button.html")
    print(t.eval("document.title"))
`);
    const lines = out.trim().split("\n");
    const hints = lines.filter((l) => l.startsWith("[")).map((l) => JSON.parse(l) as [string, ...unknown[]]);
    const changed = "The victim's page closed or changed while the Check was reading it. Run the Check again.";
    assert.deepEqual(
      hints.map((h) => h[0]),
      [
        changed,
        changed,
        "The victim's browser could not click on the page. Run the Check again.",
        "The Check could not read the victim's page. Run the Check again.",
        "The Check's browser session has already ended. Run the Check again.",
        TIMEOUT,
      ],
    );
    // A second line for teachers, at most 200 characters.
    for (const h of hints.slice(0, 4)) assert.ok(h.length === 2 && typeof h[1] === "string" && h[1].length <= 200, JSON.stringify(h));
    assert.match(String(hints[0][1]), /^Details: no such frame: /);
    assert.match(String(hints[1][1]), /^Details: no such frame: /);
    assert.match(String(hints[2][1]), /^Details: move target out of bounds: /);
    assert.equal(hints[3][1], "Details: ReferenceError: no_such_name is not defined");
    assert.deepEqual(hints[4], ["The Check's browser session has already ended. Run the Check again."]);
    assert.deepEqual(hints[5], [TIMEOUT, true], "the navigating eval did not end by the deadline");
    assert.deepEqual(lines.filter((l) => !l.startsWith("[")), ["before", "before"]);
    // Every Victim ended its session (a raw session opens) and removed its user contexts.
    assert.equal(await py(m, COUNT_CONTEXTS), contexts);
  });

  test("a session left open makes the next Victim restart Firefox", async () => {
    const before = await firefoxPid(m);
    const [opened, stuckHint, stuckTook, markerLeft] = (
      await py(m, `
from websockets.sync.client import connect
ws = connect("ws://127.0.0.1:9222/session", proxy=None)
ws.send(json.dumps({"id": 1, "method": "session.new", "params": {"capabilities": {}}}))
print(json.loads(ws.recv(30))["type"])
ws.close()
t0 = time.monotonic()
try:
    Victim()
except VictimError as e:
    print(e)
print(round(time.monotonic() - t0, 2))
import os
print(os.path.exists("${READY}"))
`)
    ).split("\n");
    console.log(`stuck session: the hint after ${stuckTook} s (the restart runs detached)`);
    // The marker is gone at once, so that a Check before the restart has stopped Firefox does not restart it again.
    assert.deepEqual([opened, stuckHint, markerLeft], ["success", STUCK, "False"]);
    assert.ok(Number(stuckTook) < 3 * SLACK, `the stuck hint took ${stuckTook} s`);
    // The restart runs detached: Firefox stops, starts again, and its wait marks it ready.
    await sh(m.vm, `for i in $(seq 300); do p=$(pgrep -x firefox-esr) && [ "$p" != ${before} ] && exit 0; sleep 0.1; done; exit 1`, { timeoutMs: 60_000 });
    await sh(m.vm, "seed-browser wait 120", { timeoutMs: 150_000 });
    assert.notEqual(await firefoxPid(m), before);
    assert.equal(await sh(m.vm, `cat ${READY}`), `${await firefoxPid(m)}\n`);
    assert.equal(await sh(m.vm, "seed-browser status"), "running\n");
    assert.equal(
      await py(m, `
with Victim() as v:
    t = v.tab()
    t.goto("http://www.web-test.com/button.html")
    print(t.eval("document.title"))
`),
      "before\n",
    );
  });

  test("a Victim ends within its deadline when a page never loads", async () => {
    const [left, hint, took] = (
      await py(m, `
t0 = time.monotonic()
try:
    with Victim(deadline=5) as v:
        t = v.tab()
        print(round(v.left(), 1))
        t.goto("http://www.web-test.com/slow.php")
    print("loaded")
except VictimError as e:
    print(e)
print(time.monotonic() - t0)
`)
    ).split("\n");
    console.log(`Victim(deadline=5), a page that never loads: left() ${left} s after tab(), the with block returned after ${Number(took).toFixed(2)} s`);
    assert.ok(Number(left) > 0 && Number(left) <= 3.75, `left() ${left}`);
    assert.equal(hint, TIMEOUT);
    assert.ok(Number(took) <= 5.0, `took ${took} s`);
    assert.equal(
      await py(m, `
with Victim() as v:
    t = v.tab()
    t.goto("http://www.web-test.com/button.html")
    print(t.eval("document.title"))
`),
      "before\n",
    );
  });

  test("one Victim at a time", async () => {
    assert.equal(
      await py(m, `
with Victim() as v:
    try:
        Victim()
    except VictimError as e:
        print(e)
`),
      `${BUSY}\n`,
    );
  });

  test("seed_elgg_site serves SEED's Elgg; elgg.login and elgg.sql work, and a Victim with the cookie is logged in", { skip: !HAVE_SEED && `no SEED copy at ${SEED}` }, async () => {
    // A data root that cannot be unpacked leaves nothing behind.
    const badZip = await run(m.vm, WEB + "mkdir -p /tmp/bad-elgg && cp /opt/seed-elgg/settings.php /opt/seed-elgg/apache_elgg.conf /tmp/bad-elgg/ && echo junk >/tmp/bad-elgg/elgg_data.zip && seed_elgg_site /tmp/bad-elgg");
    assert.deepEqual([badZip.exitCode, badZip.stderr.split("\n").at(-2)], [1, "seed: cannot unpack /tmp/bad-elgg/elgg_data.zip into /var/elgg-data"]);
    assert.equal(await sh(m.vm, "ls -d /var/elgg-data* 2>/dev/null || echo none"), "none\n");
    await sh(m.vm, WEB + [
      "grep -qF www.seed-server.com /etc/hosts || echo '10.9.0.5 www.seed-server.com' >>/etc/hosts",
      "seed_mariadb_db elgg_seed /opt/seed-elgg/elgg.sql",
      "seed_elgg_site /opt/seed-elgg",
      "seed_apache_php",
    ].join("; "), { timeoutMs: 120_000 });
    assert.equal(await sh(m.vm, "stat -c %U /var/elgg-data /var/elgg-data/1"), "www-data\nwww-data\n");
    assert.equal(await sh(m.vm, "cmp /opt/seed-elgg/settings.php /var/www/elgg/elgg-config/settings.php && readlink /etc/apache2/sites-enabled/apache_elgg.conf"), "../sites-available/apache_elgg.conf\n");
    assert.equal(await sh(m.vm, "curl -s -o /dev/null -w '%{http_code}' http://www.seed-server.com/", { timeoutMs: 120_000 }), "200");
    const [users, refused, page, after, took] = (
      await py(m, `
import subprocess
from elgg import login, sql
print(json.dumps(sql("select entity_guid, value from elgg_metadata where name = 'username' order by entity_guid")))
try:
    login("alice", "not-her-password")
except RuntimeError as e:
    print(e)
t0 = time.monotonic()
cookie = login("alice", "seedalice")
with Victim() as v:
    t = v.tab()
    t.set_cookie("www.seed-server.com", "Elgg", cookie)
    t.goto("http://www.seed-server.com/profile/samy")
    print(t.eval("document.title"), t.eval("!!document.querySelector('a[href*=\\"/action/logout\\"]')"))
    # Firefox keeps the visit's connections open, idle: the site still answers at once.
    t1 = time.monotonic()
    code = subprocess.run(["curl", "-s", "-o", "/dev/null", "-m", "10", "-w", "%{http_code}", "http://www.web-test.com/button.html"], capture_output=True, text=True).stdout
    print(code, round(time.monotonic() - t1, 2))
print(round(time.monotonic() - t0, 1))
`)
    ).split("\n");
    console.log(`Elgg login and a victim visit to a profile: ${took} s`);
    assert.equal(users, '[["49", "admin"], ["56", "alice"], ["57", "boby"], ["58", "charlie"], ["59", "samy"]]');
    assert.equal(refused, "Elgg did not log alice in. Check that alice can still log in to the site with the lab's password, then run the Check again.");
    assert.equal(page, "Samy : Elgg For SEED Labs True");
    console.log(`curl right after the victim's visit: ${after} s`);
    const [code, s] = after.split(" ");
    assert.equal(code, "200");
    assert.ok(Number(s) < 1 + 0.5 * SLACK, `curl right after the victim's visit took ${s} s`);
  });

  test("the README's victim Check runs, and ends within its budget, its session ended, when the site and Firefox hang", { skip: !HAVE_SEED && `no SEED copy at ${SEED}` }, async () => {
    await sh(m.vm, "cat >/tmp/readme-check.sh", { input: readmeCheck() });
    const ok = await run(m.vm, "bash /tmp/readme-check.sh", { timeoutMs: 60_000 });
    console.log(`README victim Check, working site: ${Math.round(ok.ms)} ms`);
    assert.deepEqual([ok.exitCode, ok.stdout, ok.stderr], [1, "Alice visited Samy's profile, but Samy is not her friend.\n", ""]);
    // The worst case: the site never answers the login, and Firefox stops answering
    // while the Check waits for it, so the cleanup uses all its time too.
    await sh(m.vm, "pkill -STOP -x apache2");
    const running = run(m.vm, "bash /tmp/readme-check.sh", { timeoutMs: 60_000 });
    let lingering = "";
    try {
      await sleep(8000); // the Check has its tab by now, and waits for the login
      await sh(m.vm, "pkill -STOP -x firefox-esr");
      await running.catch(() => {});
      // Firefox has not ended the session: a helper keeps the Check's socket open.
      lingering = await sh(m.vm, "pgrep -f '[v]ictim.py linger' || true");
    } finally {
      await sh(m.vm, "pkill -CONT -x firefox-esr; pkill -CONT -x apache2");
    }
    const hung = await running;
    assert.notEqual(lingering, "", "no helper kept the session's socket open");
    await sh(m.vm, "for i in $(seq 200); do pgrep -f '[v]ictim.py linger' >/dev/null || exit 0; sleep 0.1; done; exit 1", { timeoutMs: 60_000 });
    console.log(`README victim Check, site and Firefox hanging: ${Math.round(hung.ms)} ms`);
    assert.deepEqual(
      [hung.exitCode, hung.stdout, hung.stderr],
      [1, "The site http://www.seed-server.com/ did not answer in time. Check that it is running, then run the Check again.\n", ""],
    );
    // A victim Check's budget (spec 10), as the budget tests time it: from the host, Python's start included.
    assert.ok(hung.ms < BUDGET.victimCheckMs * SLACK, `the Check took ${Math.round(hung.ms)} ms`);
    // Firefox, running again, has ended the session: the next Victim gets one.
    assert.equal(
      await py(m, `
with Victim() as v:
    t = v.tab()
    t.goto("http://www.web-test.com/button.html")
    print(t.eval("document.title"))
`),
      "before\n",
    );
  });

  test("a seed-browser wait that gives up before a slow Firefox has answered its session leaves no session open", async () => {
    // A slow start, as on a slow machine: Firefox answers a session.new only once it has started, here after
    // the wait has given up (Firefox stopped and continued in turn while it starts, at about 40% of its speed).
    await sh(m.vm, "seed-browser stop && seed-browser start --headless");
    await sh(m.vm, `for i in $(seq 20); do pkill -f ${WAITER}; sleep 0.1; done; ! pgrep -f ${WAITER}`);
    await sh(m.vm, "for i in $(seq 300); do (exec 3<>/dev/tcp/127.0.0.1/9222) 2>/dev/null && exit 0; sleep 0.1; done; exit 1", { timeoutMs: 40_000 });
    const gaveUp = await py(
      m,
      `
import os, signal, threading
import victim
def firefox_all():
    pids = []
    for p in os.listdir("/proc"):
        try:
            if p.isdigit() and open(f"/proc/{p}/cmdline", "rb").read().split(b"\\0")[0].endswith(b"firefox-esr"):
                pids.append(int(p))
        except OSError:
            pass
    return pids
def each(sig):
    for p in firefox_all():
        try:
            os.kill(p, sig)
        except OSError:
            pass
stop = threading.Event()
def slow():
    t0 = time.monotonic()
    while not stop.is_set() and time.monotonic() - t0 < 20:
        each(signal.SIGSTOP)
        time.sleep(0.15)
        each(signal.SIGCONT)
        time.sleep(0.1)
    each(signal.SIGCONT)
s = threading.Thread(target=slow)
# Firefox answers a BiDi connection's session.status a while after its port opens: on a cold start, more than
# the wait's 2 s. Until then, as the wait would only find Firefox not there yet: it opens a session only some
# 20 s after its port, so, slowed besides, it still answers the wait's session.new after the wait and LATE_S.
end = time.monotonic() + ${30 * SLACK}
while True:
    try:
        b = victim._Bidi(victim.PORT, time.monotonic() + 5)
        try:
            b.recv(time.monotonic() + 5, [b.send("session.status", {})])
            break
        finally:
            b.close()
    except Exception:
        if time.monotonic() > end:
            raise
        time.sleep(0.2)
# Slowed from the wait's session.new on (before, the wait could not even connect in time).
send = victim._Bidi.send
def send_then_slow(self, method, params):
    n = send(self, method, params)
    if method == "session.new" and s.ident is None:
        s.start()
    return n
victim._Bidi.send = send_then_slow
victim.LATE_S = 1
print(victim.wait_ready(${2 * SLACK}))
if s.is_alive():
    s.join()
print(json.dumps(["slowed", s.ident is not None]))
`,
      90_000 * SLACK,
    );
    assert.equal(gaveUp, '1\n["slowed", true]\n');
    await sh(m.vm, "seed-browser wait 150", { timeoutMs: 170_000 });
    assert.equal(await sh(m.vm, "pgrep -f '[v]ictim.py linger' || true"), "");
    assert.equal(
      await py(m, `
with Victim() as v:
    v.tab()
    print("tab")
`),
      "tab\n",
    );
  });

  test("the helper that a wait leaves stops once the Firefox it served has gone, so a Firefox started again is marked ready", async () => {
    // A wait that gives up before Firefox has answered its session.new hands its connection to the helper, which
    // holds the victim lock until it sees that session: handed one here directly (Firefox is ready, so no session
    // ever opens). Then Firefox restarts, as seed-browser restart does after a start that never finished.
    await sh(m.vm, "seed-browser wait 120", { timeoutMs: 150_000 });
    const old = await firefoxPid(m);
    assert.equal(
      await py(m, `
import victim
lock = victim._lock()
print(victim._linger(victim._Bidi(9222, time.monotonic() + 10), lock, True, 600))
`),
      "True\n",
    );
    try {
      assert.notEqual(await sh(m.vm, "pgrep -f '[v]ictim.py linger' || true"), "", "no helper");
      await sh(m.vm, "seed-browser restart", { timeoutMs: 60_000 });
      assert.notEqual(await firefoxPid(m), old);
      await sh(m.vm, "for i in $(seq 100); do pgrep -f '[v]ictim.py linger' >/dev/null || exit 0; sleep 0.1; done; exit 1", { timeoutMs: 30_000 });
    } finally {
      await sh(m.vm, "pkill -f '[v]ictim.py linger' || true");
    }
    await sh(m.vm, "seed-browser wait 90", { timeoutMs: 120_000 });
    assert.equal(await sh(m.vm, `cat ${READY}`), `${await firefoxPid(m)}\n`);
    assert.equal(
      await py(m, `
with Victim() as v:
    v.tab()
    print("tab")
`),
      "tab\n",
    );
  });

  test("seed-browser stop ends Firefox, and a Victim says so", async () => {
    // Firefox stops during a visit: the Victim says so, and hands no closed socket to a helper.
    assert.equal(
      await py(m, `
import subprocess
with Victim() as v:
    t = v.tab()
    t.goto("http://www.web-test.com/button.html")
    subprocess.run(["/usr/local/bin/seed-browser", "stop"], check=True)
    try:
        t.eval("document.title")
    except VictimError as e:
        print(e)
`),
      `${NOT_RUNNING}\n`,
    );
    assert.equal(await sh(m.vm, "pgrep -f '[v]ictim.py linger' || true"), "");
    assert.equal(await sh(m.vm, "seed-browser status"), "stopped\n");
    assert.equal(await sh(m.vm, "pgrep -x 'firefox-esr|crashhelper' || true"), "");
    assert.equal(await sh(m.vm, `test -e ${READY} || echo gone`), "gone\n");
    assert.equal(
      await py(m, `
try:
    Victim()
except VictimError as e:
    print(e)
`),
      `${NOT_RUNNING}\n`,
    );
  });

  test("a server of seed's that took Firefox's name and port is neither Firefox to seed-browser nor used by its wait or by a Victim", async () => {
    // Firefox is stopped (the test before). seed's own server on 127.0.0.1:9222, named firefox-esr, answers BiDi's
    // session commands as Firefox would.
    await sh(m.vm, "cat > /tmp/fake-bidi.py && chown seed /tmp/fake-bidi.py", { input: FAKE_BIDI });
    await sh(m.vm, [
      "setsid timeout 300 setpriv --reuid=seed --regid=seed --init-groups python3 -I /tmp/fake-bidi.py </dev/null >/tmp/fake-bidi.out 2>&1 &",
      "for i in $(seq 100); do (exec 3<>/dev/tcp/127.0.0.1/9222) 2>/dev/null && exit 0; sleep 0.1; done; cat /tmp/fake-bidi.out; exit 1",
    ].join("\n"));
    try {
      assert.equal(await sh(m.vm, "pgrep -x firefox-esr | wc -l"), "1\n"); // the server, by its name
      assert.equal(await sh(m.vm, "seed-browser status"), "stopped\n");
      // Firefox, started now, cannot listen on the port: its wait says why, and marks nothing.
      await sh(m.vm, "seed-browser start --headless");
      const real = (await sh(m.vm, "for p in $(pgrep -x firefox-esr); do [ \"$(readlink /proc/$p/exe)\" = /usr/lib/firefox-esr/firefox-esr ] && echo $p; done; true")).trim();
      assert.match(real, /^\d+$/);
      const wait = await run(m.vm, "seed-browser wait 30", { timeoutMs: 60_000 });
      assert.deepEqual([wait.exitCode, wait.stderr], [1, "seed-browser: something other than Firefox listens on 127.0.0.1:9222\n"]);
      // The wait that start left ends too, saying so in seed-browser's log (it holds the victim lock while it looks).
      await sh(m.vm, "for i in $(seq 100); do pgrep -f '/victim\\.py wait ' >/dev/null || exit 0; sleep 0.1; done; exit 1");
      assert.equal(await sh(m.vm, "grep -cxF 'seed-browser: something other than Firefox listens on 127.0.0.1:9222' /var/log/seed/seed-browser.log"), "1\n");
      assert.equal(await sh(m.vm, `test -e ${READY} || echo unmarked`), "unmarked\n");
      // A Victim does not use it, with Firefox unmarked or marked.
      assert.equal(
        await py(m, `
import os
for marked in (False, True):
    if marked:
        with open("${READY}", "w") as f:
            f.write("${real}\\n")
    try:
        with Victim() as v:
            v.tab()
            print("used it")
    except VictimError as e:
        print(e)
os.unlink("${READY}")
`),
        `${NOT_FIREFOX}\n${NOT_FIREFOX}\n`,
      );
    } finally {
      await sh(m.vm, `pkill -f '^python3 -I /tmp/fake-bidi\\.py'; seed-browser stop; rm -f ${READY} /tmp/fake-bidi.py /tmp/fake-bidi.out`);
    }
    assert.equal(await sh(m.vm, "seed-browser status"), "stopped\n");
  });

  test("a process that also holds Firefox's listening socket makes a Check refuse Firefox, until it has gone", async () => {
    // Firefox is stopped (the test before). Another process with a copy of Firefox's socket could take a Check's
    // connection in Firefox's place: neither a wait nor a Victim talks to Firefox then.
    await sh(m.vm, "seed-browser start --headless");
    await sh(m.vm, "seed-browser wait 120", { timeoutMs: 180_000 * SLACK });
    const ff = await firefoxPid(m);
    // What firefox_on costs, for victim.py's note: it reads every process's open files.
    const cost = await py(m, `
import victim
t0 = time.monotonic()
for _ in range(5):
    victim.firefox_on(9222)
print(round((time.monotonic() - t0) / 5, 3))
`);
    console.log(`firefox_on: ${cost.trim()} s, ${(await sh(m.vm, "ls /proc | grep -c '^[0-9]'")).trim()} processes`);
    await sh(m.vm, "cat > /tmp/hold-socket.py", { input: HOLD_SOCKET });
    await sh(m.vm, [
      `setsid timeout 300 python3 -I /tmp/hold-socket.py ${ff} </dev/null >/tmp/hold-socket.out 2>&1 &`,
      "for i in $(seq 100); do grep -qx holding /tmp/hold-socket.out && exit 0; sleep 0.1; done; cat /tmp/hold-socket.out; exit 1",
    ].join("\n"));
    try {
      assert.equal(
        await py(m, `
try:
    with Victim() as v:
        v.tab()
        print("used it")
except VictimError as e:
    print(e)
`),
        `${NOT_FIREFOX}\n`,
      );
      // A wait marks nothing while the socket is held (Firefox runs, unmarked).
      await sh(m.vm, `rm -f ${READY}`);
      const wait = await run(m.vm, "seed-browser wait 10", { timeoutMs: 60_000 });
      assert.deepEqual([wait.exitCode, wait.stderr], [1, "seed-browser: something other than Firefox listens on 127.0.0.1:9222\n"]);
    } finally {
      await sh(m.vm, "pkill -f '^python3 -I /tmp/hold-socket\\.py'; for i in $(seq 50); do pgrep -f '^python3 -I /tmp/hold-socket[.]py' >/dev/null || exit 0; sleep 0.1; done; exit 1");
    }
    await sh(m.vm, "seed-browser wait 30", { timeoutMs: 60_000 * SLACK });
    assert.equal(
      await py(m, `
with Victim() as v:
    v.tab()
    print("used it")
`),
      "used it\n",
    );
    await sh(m.vm, `seed-browser stop; rm -f /tmp/hold-socket.py /tmp/hold-socket.out`);
    assert.equal(await sh(m.vm, "seed-browser status"), "stopped\n");
  });

  test("seed-browser start fails when a directory stands where it writes user.js or userChrome.css, and replaces a link there with the file", async () => {
    // Firefox is stopped (the test before). seed plants a directory in place of each file, which a copy into
    // it would leave there: Firefox would start without WebSeed's preferences, or without the stylesheet
    // that hides a Check's victim tabs.
    const P = "/home/seed/.mozilla/webseed";
    for (const file of ["chrome/userChrome.css", "user.js"]) {
      await sh(m.vm, `rm -rf ${P}/${file} && mkdir -p ${P}/${file}/x`, { user: "seed" });
      const r = await run(m.vm, "seed-browser start --headless");
      assert.equal(r.exitCode, 1, `${file}: ${r.stdout}${r.stderr}`);
      assert.match(r.stderr, /^seed-browser: cannot write the profile \/home\/seed\/\.mozilla\/webseed$/m, file);
      assert.equal(await sh(m.vm, "seed-browser status"), "stopped\n", file);
      await sh(m.vm, `rm -rf ${P}/${file}`, { user: "seed" });
    }
    assert.equal(await sh(m.vm, `ls -A ${P} ${P}/chrome | grep -c '^\\.user' || true`), "0\n"); // no temporary file left
    // Links to /dev/null (writes there are lost), for the files and for the name of an earlier temporary file.
    await sh(m.vm, `cd ${P} && ln -sfn /dev/null chrome/userChrome.css && ln -sfn /dev/null user.js && ln -sfn /dev/null user.js.new`, { user: "seed" });
    await sh(m.vm, "seed-browser start --headless");
    try {
      assert.equal(
        await sh(m.vm, `cd ${P} && stat -c '%F %U %a' user.js chrome/userChrome.css`),
        "regular file seed 644\nregular file seed 644\n",
      );
      await sh(m.vm, `cd ${P} && cmp chrome/userChrome.css /usr/local/lib/seed/firefox/userChrome.css && cat /usr/local/lib/seed/firefox/user.js /opt/seed/lab/lib/firefox.js | cmp - user.js`);
    } finally {
      await sh(m.vm, `seed-browser stop; rm -f ${P}/user.js.new`);
    }
  });
});

describe("startLab starts Firefox for a browser lab", { timeout: 900_000 * SLACK }, () => {
  // disk/rootfs over the disk's helpers from the first boot, since setup.sh needs them.
  const mounts: MountsOption = FROM_DISK
    ? {}
    : {
        "/usr/local/lib/seed": { fs: nodeFs(join(ROOTFS, "usr/local/lib/seed")), readOnly: true },
        "/usr/local/bin": { fs: nodeFs(join(ROOTFS, "usr/local/bin")), readOnly: true },
      };

  test("headless, then a Victim gets the lab's page", async () => {
    const lab = await loadLab(join(ROOT, "test", "fixtures", "labs", "browser"));
    const m = await startLab(lab, { mounts });
    try {
      assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
      console.log(`fixture lab: setup ${Math.round(m.setup.ms)} ms, Firefox ready ${Math.round(m.firefoxReadyMs ?? -1)} ms`);
      assert.ok(m.firefoxReadyMs !== undefined && m.firefoxReadyMs < 90_000 * SLACK, `firefoxReadyMs ${m.firefoxReadyMs}`);
      assert.equal(await sh(m.vm, "seed-browser status"), "running\n");
      assert.equal(
        await py(m, `
with Victim() as v:
    t = v.tab()
    t.goto("http://www.fixture-site.com/")
    print(t.eval("document.title"))
    t.eval("document.getElementById('in').value = 'typed'; document.getElementById('go').click()")
    print(t.eval("document.title"))
`),
        "Fixture page\ntyped\n",
      );
    } finally {
      await m.close();
    }
  });

  test("not with browser: false", async () => {
    const lab = await loadLab(join(ROOT, "test", "fixtures", "labs", "browser"));
    const m = await startLab(lab, { mounts, browser: false });
    try {
      assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
      assert.equal(m.firefoxReadyMs, undefined);
      assert.equal(await sh(m.vm, "seed-browser status"), "stopped\n");
    } finally {
      await m.close();
    }
  });
});
