// The web labs' guest helpers (web.sh, seed-browser, victim.py), on the real
// disk with disk/rootfs over its helpers, so they need no disk rebuild.
// WEBSEED_ROOTFS=disk tests the helpers packed into the disk instead.
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { nodeFs, type MountsOption } from "unkernel/node";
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
const STUCK = "Firefox's remote control was stuck, so Firefox was restarted. Run the Check again in a minute.";
const TIMEOUT = "The browser did not answer in time. Run the Check again.";

const HOME_PREF = 'user_pref("browser.startup.homepage", "http://www.web-test.com/");';
const SITE = {
  "button.html": '<!doctype html><title>before</title><button id="go" style="position:absolute;left:100px;top:100px;width:100px;height:50px" onclick="document.title = \'clicked\'">Go</button>\n',
  "alert.html": '<!doctype html><title>alert</title><script>alert("probe-" + document.cookie.length)</script>\n',
  "version.php": "<?php echo PHP_VERSION;\n",
  "error.php": '<?php $db = new mysqli("10.9.0.6", "seed", "dees", "t"); $r = $db->query("SELEC nothing"); echo $r === false ? "error: " . mysqli_error($db) : "no error";\n',
  "slow.php": '<?php sleep(20); echo "late";\n',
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

/** Runs Python with the victim library imported; returns its stdout. */
async function py(m: Vm, script: string, timeoutMs = 60_000): Promise<string> {
  const r = await run(m.vm, "python3 -", { input: PY + script, timeoutMs });
  if (r.exitCode !== 0) throw new Error(`python exit ${r.exitCode}\n--- stdout ---\n${r.stdout}\n--- stderr ---\n${r.stderr}`);
  return r.stdout;
}

const firefoxPid = async (m: Vm) => (await sh(m.vm, "pgrep -x firefox-esr")).trim();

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
call(1, "session.new", {"capabilities": {}})
print(len(call(2, "browser.getUserContexts")["userContexts"]), len(call(3, "browsingContext.getTree")["contexts"]))
call(4, "session.end")
ws.close()
`;

describe("web.sh, seed-browser and the victim library", { timeout: 900_000 }, () => {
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
              site: SITE,
            },
          },
          readOnly: true,
        },
      },
    });
    if (!FROM_DISK) {
      await sh(m.vm, [
        "rm -rf /usr/local/lib/seed",
        "ln -s /opt/rootfs/usr/local/lib/seed /usr/local/lib/seed",
        "ln -sf /opt/rootfs/usr/local/bin/seed-browser /usr/local/bin/seed-browser",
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
    assert.ok(againMs < 2000, `MariaDB took ${Math.round(againMs)} ms to start again`);
    await sh(m.vm, WEB + "seed_mariadb_db t /opt/seed/lab/lib/t.sql");
    assert.equal(await sh(m.vm, "mysql -u root -pdees -N t -e 'select v from t'"), "webseed-row\n");
    await sh(m.vm, `mysql -u root -pdees t -e "insert into t values ('second')"`);
    await sh(m.vm, WEB + "seed_mariadb_db t /opt/seed/lab/lib/t.sql");
    assert.equal(await sh(m.vm, "mysql -u root -pdees -N t -e 'select count(*) from t'"), "2\n");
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
    // A second call reloads the running Apache.
    const pid = await sh(m.vm, "cat /run/seed/apache2.pid");
    await sh(m.vm, WEB + "seed_apache_php");
    assert.equal(await sh(m.vm, "cat /run/seed/apache2.pid"), pid);
    assert.match(await sh(m.vm, "curl -sf http://www.web-test.com/version.php"), /^8\.4\./);
  });

  test("seed-browser starts Firefox once, with WebSeed's and the lab's preferences", async () => {
    const t0 = performance.now();
    await sh(m.vm, "seed-browser start --headless");
    await sh(m.vm, "seed-browser wait 120", { timeoutMs: 150_000 });
    console.log(`headless Firefox: start to wait done in ${Math.round(performance.now() - t0)} ms`);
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
    await sh(m.vm, "seed-browser start --headless");
    assert.equal(await firefoxPid(m), pid);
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
    // Each Victim ended its session and removed its user contexts and tabs.
    const opened = await py(m, `
t0 = time.monotonic()
with Victim() as v:
    print(round(time.monotonic() - t0, 1))
`);
    assert.ok(Number(opened) < 3, `a new Victim took ${opened} s`);
    assert.equal(await py(m, COUNT_CONTEXTS), contexts);
  });

  test("a session left open makes the next Victim restart Firefox", async () => {
    const before = await firefoxPid(m);
    assert.equal(
      await py(m, `
from websockets.sync.client import connect
ws = connect("ws://127.0.0.1:9222/session", proxy=None)
ws.send(json.dumps({"id": 1, "method": "session.new", "params": {"capabilities": {}}}))
print(json.loads(ws.recv(30))["type"])
ws.close()
try:
    Victim()
except VictimError as e:
    print(e)
`),
      `success\n${STUCK}\n`,
    );
    await sh(m.vm, "seed-browser wait 120", { timeoutMs: 150_000 });
    assert.notEqual(await firefoxPid(m), before);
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
    const [hint, took] = (
      await py(m, `
t0 = time.monotonic()
try:
    with Victim(deadline=3) as v:
        v.tab().goto("http://www.web-test.com/slow.php")
    print("loaded")
except VictimError as e:
    print(e)
print(time.monotonic() - t0)
`)
    ).split("\n");
    assert.equal(hint, TIMEOUT);
    assert.ok(Number(took) < 5, `took ${took} s`);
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
    await sh(m.vm, WEB + [
      "grep -qF www.seed-server.com /etc/hosts || echo '10.9.0.5 www.seed-server.com' >>/etc/hosts",
      "seed_mariadb_db elgg_seed /opt/seed-elgg/elgg.sql",
      "seed_elgg_site /opt/seed-elgg",
      "seed_apache_php",
    ].join("; "), { timeoutMs: 120_000 });
    assert.equal(await sh(m.vm, "stat -c %U /var/elgg-data /var/elgg-data/1"), "www-data\nwww-data\n");
    assert.equal(await sh(m.vm, "cmp /opt/seed-elgg/settings.php /var/www/elgg/elgg-config/settings.php && readlink /etc/apache2/sites-enabled/apache_elgg.conf"), "../sites-available/apache_elgg.conf\n");
    assert.equal(await sh(m.vm, "curl -s -o /dev/null -w '%{http_code}' http://www.seed-server.com/", { timeoutMs: 120_000 }), "200");
    const [users, refused, page, took] = (
      await py(m, `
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
print(round(time.monotonic() - t0, 1))
`)
    ).split("\n");
    console.log(`Elgg login and a victim visit to a profile: ${took} s`);
    assert.equal(users, '[["49", "admin"], ["56", "alice"], ["57", "boby"], ["58", "charlie"], ["59", "samy"]]');
    assert.equal(refused, "Elgg did not log alice in");
    assert.equal(page, "Samy : Elgg For SEED Labs True");
  });

  test("seed-browser stop ends Firefox, and a Victim says so", async () => {
    await sh(m.vm, "seed-browser stop");
    assert.equal(await sh(m.vm, "seed-browser status"), "stopped\n");
    assert.equal(await sh(m.vm, "pgrep -x 'firefox-esr|crashhelper' || true"), "");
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
});

describe("startLab starts Firefox for a browser lab", { timeout: 900_000 }, () => {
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
      assert.ok(m.firefoxReadyMs !== undefined && m.firefoxReadyMs < 90_000, `firefoxReadyMs ${m.firefoxReadyMs}`);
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
