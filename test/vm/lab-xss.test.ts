import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { BUDGET, SLACK } from "../../src/budgets.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { startLab, runCheck, type LabVm } from "../../src/vm/lab.ts";
import { TOUCHED, withTabsInFront } from "./victim-front.ts";

const URL = "http://www.seed-server.com";
const ELGG = "/var/www/elgg/vendor/elgg/elgg";
const LOG = "/var/log/seed-xss/actions.log";
const REQUESTS = "/var/log/seed-xss/requests.log";
const FILES = ["apache_csp.conf", "csp/index.html", "csp/phpindex.php", "csp/script_area4.js", "csp/script_area5.js", "csp/script_area6.js", "elgg.sql"];
const NAMES = ["www.seed-server.com", "www.example32a.com", "www.example32b.com", "www.example32c.com", "www.example60.com", "www.example70.com"];
const ALL = ["01", "02", "03", "04", "05", "06", "07"];
/** The victim Checks' budget (spec 10, Plan 4 decision 6). */
const VICTIM_MS = BUDGET.victimCheckMs;
// Firefox's Network Settings, "Manual proxy configuration": what the student may set while Firefox runs.
const PROXY_PREFS = 'user_pref("network.proxy.type", 1);\nuser_pref("network.proxy.http", "10.9.0.1");\nuser_pref("network.proxy.http_port", 5555);\n';
/** Honest use of Elgg as a browser does it (Elgg's own forms and links, nothing named): see the file. */
const HONEST = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "elgg-honest.py"));
const OVERLAP =
  "Someone used Elgg while the Check ran (for example, saved a profile or added a friend), so the Check cannot tell what its own visit did.\nRun the Check again, and do not use Elgg while it runs.";
const NOT_ALICE = "Alice, logged in, opened Samy's profile, but her profile did not change, so the Check did not go on to Boby.";
/** Check 06's first run starts a detached visit (lib/worm.py); a later run reports it. */
const VISITING =
  "Alice and Boby are visiting Elgg, one after the other, in a hidden tab of your Firefox: leave it alone, and do not use Elgg meanwhile. Run this Check again in about a minute.";
const STILL = /^Alice and Boby are still visiting Elgg \(about \d+ s more\): do not use Elgg meanwhile\. Run this Check again after that\.$/;
const CSP_CONF = "/etc/apache2/sites-available/apache_csp.conf";
const BROKEN = `When the lab last started, Apache could not read your edited apache_csp.conf: WebSeed put SEED's file back and kept yours as ${CSP_CONF}.broken.`;
const FRESH_07 =
  "www.example32b.com (item 3): Areas 5 and 6 should show OK.\n  Area 5 shows Failed.\nwww.example32c.com (item 4): Areas 1, 2, 4, 5 and 6 should show OK.\n  Area 2 shows Failed.\n  Area 5 shows Failed.";
const BUSY =
  "The lab's web server was still busy with another request when the Check started (for example, a page still loading in your Firefox, or a form still being sent), so the Check could not tell what that request would change.\nLet your own pages finish loading, do not use the lab's sites while the Check runs, and run the Check again.";

/** The hint for honest use that goes on all through a Check: Apache still busy as the Check starts, or the use in the Check's log. */
const honestHint = (hint: string) => assert.ok(hint === OVERLAP || hint === BUSY, hint);
/**
 * Bash, as seed: logs USER (password PASS) in to Elgg with curl, with the cookie jar $j, and
 * defines tokens PAGE (prints the form tokens of an Elgg page as URL parameters).
 */
const elggLogin = (user: string, pass: string) => `set -u
U=${URL}
j=$(mktemp)
tokens() { curl -s -b "$j" -c "$j" "$U$1" | grep -o 'name="__elgg_t[a-z]*" value="[^"]*"' | sed 's/name="\\([^"]*\\)" value="\\([^"]*\\)"/\\1=\\2/' | sort -u | paste -sd'&'; }
curl -s -o /dev/null -b "$j" -c "$j" --data "$(tokens /login)&username=${user}&password=${pass}" "$U/action/login"
`;

describe("Cross-Site Scripting Attack lab", { timeout: 1_800_000 * SLACK }, () => {
  let m: LabVm;
  let dir: string;
  let data: string;
  const check = async (id: string, why: string) => {
    const r = await runCheck(m, id);
    console.log(`check ${id} ${why}: ${r.passed ? "passed" : "failed"} in ${Math.round(r.ms)} ms`);
    assert.equal(r.passed, false, `check ${id} ${why}: ${r.hint}`);
    assert.ok(r.hint.length > 0 && r.hint.split("\n").length <= 20, `check ${id} hint ${why}`);
    assert.ok(r.ms < (VICTIM_MS + 2_000) * SLACK, `check ${id} took ${Math.round(r.ms)} ms`);
    return r.hint;
  };
  /**
   * Check 06 in its two phases: the hint of the run that reports the visit (or of the first run, when the visit
   * ended within it). With `visits`, the first run must have started a visit.
   */
  const check06 = async (why: string, visits = false) => {
    const first = await check("06", `${why}, phase 1`);
    if (visits) assert.equal(first, VISITING);
    if (first !== VISITING) return first;
    const t0 = Date.now();
    for (;;) {
      await new Promise((resolve) => setTimeout(resolve, 5_000));
      const hint = await check("06", `${why}, during the visit`);
      if (!STILL.test(hint)) {
        console.log(`check 06 ${why}: the visit was reported ${Math.round((Date.now() - t0) / 1000)} s after phase 1`);
        return hint;
      }
      assert.ok(Date.now() - t0 < 90_000 * SLACK, "the visit did not end within 90 s");
    }
  };
  const seed = (cmd: string) => sh(m.vm, cmd, { user: "seed", timeoutMs: 120_000 });
  const sql = (q: string) => sh(m.vm, `mysql -u root -pdees elgg_seed -N -e "${q}"`);
  /** Starts a bash script as seed in the background for at most `s` seconds; returns a function that stops it. */
  const background = async (name: string, script: string, s: number) => {
    await sh(m.vm, `cat > /tmp/${name}.sh && chown seed /tmp/${name}.sh`, { input: script });
    await sh(m.vm, `setsid timeout ${s} setpriv --reuid=seed --regid=seed --init-groups bash /tmp/${name}.sh </dev/null >/tmp/${name}.out 2>&1 & echo $! >/tmp/${name}.pid`);
    return () => sh(m.vm, `pkill -s $(cat /tmp/${name}.pid) 2>/dev/null; sleep 0.5; cat /tmp/${name}.out`);
  };
  /** Waits (at most 60 s) until the background script NAME has printed the line LINE. */
  const waitFor = (name: string, line: string) =>
    sh(m.vm, `for i in $(seq 120); do grep -qxF '${line}' /tmp/${name}.out && exit 0; sleep 0.5; done; cat /tmp/${name}.out; exit 1`);
  /** Puts, in Samy's brief description, an image that sends Elgg an action that does nothing (none of Elgg's). */
  const probe = () =>
    sql("INSERT INTO elgg_annotations (entity_guid, name, value, value_type, owner_guid, access_id, time_created) VALUES (59, 'profile:briefdescription', '<img src=http://www.seed-server.com/action/webseed/probe width=1 height=1>', 'text', 59, 2, UNIX_TIMESTAMP())");

  before(async () => {
    dir = await mkdtemp(join(tmpdir(), "webseed-xss-"));
    data = join(dir, "data.img");
    m = await startLab(await loadLab(join(LABS_DIR, "xss")), { dataDisk: data });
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

  test("SEED's CSP files are in ~/lab and live in /etc/apache2 and /var/www/csp; SEED's Elgg files are where its Dockerfile puts them", async () => {
    assert.equal(await seed("cd ~/lab && find . -type f | sed 's|^\\./||' | sort"), FILES.join("\n") + "\n");
    assert.equal(await sh(m.vm, "cmp /opt/seed/lab/lib/apache_csp.conf /etc/apache2/sites-available/apache_csp.conf && diff -r /opt/seed/lab/lib/csp /var/www/csp && echo same"), "same\n");
    assert.equal((await sh(m.vm, "find /var/www/csp ! -user root -o -type f -perm /022 | wc -l")).trim(), "0");
    const placed = [
      ["elgg/input.php", `${ELGG}/engine/lib/input.php`],
      ["elgg/dropdown.php", `${ELGG}/views/default/output/dropdown.php`],
      ["elgg/text.php", `${ELGG}/views/default/output/text.php`],
      ["elgg/url.php", `${ELGG}/views/default/output/url.php`],
      ["elgg/ajax.js", `${ELGG}/views/default/core/js/ajax.js`],
      ["settings.php", "/var/www/elgg/elgg-config/settings.php"],
      ["apache_elgg.conf", "/etc/apache2/sites-available/apache_elgg.conf"],
    ];
    for (const [from, to] of placed) await sh(m.vm, `cmp /opt/seed/lab/lib/${from} ${to}`);
    for (const name of NAMES) assert.match(await seed(`getent hosts ${name}`), new RegExp(`^10\\.9\\.0\\.5\\s+${name.replaceAll(".", "\\.")}`));
    const addrs = await sh(m.vm, "ip -4 addr show seed0");
    for (const a of ["10.9.0.1", "10.9.0.5", "10.9.0.6"]) assert.match(addrs, new RegExp(`inet ${a.replaceAll(".", "\\.")}/24`));
    assert.match(await sh(m.vm, "ss -Hltn | awk '{print $4}'"), /^10\.9\.0\.6:3306$/m);
    assert.match(await sh(m.vm, "cat /home/seed/.mozilla/webseed/user.js"), /browser\.startup\.homepage", "http:\/\/www\.seed-server\.com\/"/);
  });

  test("every Check fails on a fresh lab, with a hint", async () => {
    const hints: Record<string, string> = {};
    for (const id of ALL) hints[id] = id === "06" ? await check06("on a fresh lab", true) : await check(id, "on a fresh lab");
    for (const id of ["01", "02"]) assert.equal(hints[id], "Alice, logged in, opened Samy's profile, but no alert window appeared.");
    assert.match(hints["03"], /^Nothing was listening on port 5555 at 10\.9\.0\.1, so the Check listened there itself while Alice, logged in, opened Samy's profile\.\nNo request with her cookie reached 10\.9\.0\.1:5555\.$/);
    assert.equal(hints["04"], "Alice, logged in, opened Samy's profile, but Samy is not her friend afterwards.");
    assert.equal(hints["05"], "Alice, logged in, opened Samy's profile, but her profile did not change.");
    assert.equal(hints["06"], NOT_ALICE);
    assert.equal(hints["07"], FRESH_07);
  });

  test("a Check whose victim's tab comes to the front says so; Check 06's visit stops at once", async () => {
    for (const id of ["01", "04"]) assert.equal(await withTabsInFront(m.vm, () => check(id, "with its tab in front")), TOUCHED);
    // The detached visit has loaded victim.py, with the patch, by the time the first run returns.
    assert.equal(await withTabsInFront(m.vm, () => check("06", "with its tab in front, phase 1")), VISITING);
    const t0 = Date.now();
    for (;;) {
      await new Promise((resolve) => setTimeout(resolve, 2_000));
      const hint = await check("06", "with its tab in front, during the visit");
      if (!STILL.test(hint)) {
        assert.equal(hint, TOUCHED);
        break;
      }
    }
    assert.ok(Date.now() - t0 < 20_000 * SLACK, `the visit with its tab in front was reported ${Math.round((Date.now() - t0) / 1000)} s after phase 1`);
  });

  test("Elgg's pages and Alice's login work through curl, and SEED's users are in the database", async () => {
    assert.match(await seed(`curl -s -m 20 ${URL}/`), /<title>Elgg For SEED Labs<\/title>/);
    assert.match(await seed(`curl -s -m 20 ${URL}/login`), /name="__elgg_token"/);
    const page = await seed(`${elggLogin("alice", "seedalice")}curl -s -b "$j" -c "$j" "$U/"`);
    assert.match(page, /\/action\/logout/);
    assert.match(page, /"username":"alice"/);
    assert.equal(await seed(`mysql -u root -pdees elgg_seed -N -e "SELECT entity_guid, value FROM elgg_metadata WHERE name = 'username' ORDER BY entity_guid"`), "49\tadmin\n56\talice\n57\tboby\n58\tcharlie\n59\tsamy\n");
    // What Check 06 empties: SEED's database has no profile data and no widgets for Alice or Boby.
    assert.equal(await sql("SELECT (SELECT count(*) FROM elgg_annotations) + (SELECT count(*) FROM elgg_entities WHERE subtype = 'widget' AND owner_guid IN (56, 57))"), "0\n");
  });

  test("SEED's filter changes are in: a marker stored in Samy's brief description shows on his profile unescaped", async () => {
    await sql("INSERT INTO elgg_annotations (entity_guid, name, value, value_type, owner_guid, access_id, time_created) VALUES (59, 'profile:briefdescription', '<b id=webseed>marker-7</b>', 'text', 59, 2, UNIX_TIMESTAMP())");
    try {
      assert.match(await seed(`curl -s -m 20 ${URL}/profile/samy`), /<span class=""><b id=webseed>marker-7<\/b><\/span>/);
    } finally {
      await sql("DELETE FROM elgg_annotations WHERE entity_guid = 59 AND name = 'profile:briefdescription'");
    }
  });

  test("a victim tab with the cookie of Alice's login is logged in as Alice on Samy's profile", async () => {
    const py = `import sys
sys.path.insert(0, "/usr/local/lib/seed")
from victim import Victim
from elgg import login
with Victim(deadline=25) as v:
    t = v.tab()
    t.set_cookie("www.seed-server.com", "Elgg", login("alice", "seedalice", timeout=v.left()))
    t.goto("${URL}/profile/samy")
    print(t.eval("document.title"), t.eval("elgg.session.user.username"), t.eval("typeof elgg.security.token.__elgg_token"))
`;
    const r = await run(m.vm, "python3 -", { input: py, timeoutMs: 60_000 });
    assert.equal(r.exitCode, 0, r.stdout + r.stderr);
    assert.equal(r.stdout, "Samy : Elgg For SEED Labs alice string\n");
  });

  test("the CSP sites send SEED's pages with SEED's headers", async () => {
    const head = (site: string, path = "/") => seed(`curl -s -m 10 -D - -o /dev/null http://${site}${path}`);
    assert.doesNotMatch(await head("www.example32a.com"), /Content-Security-Policy/i);
    assert.match(await head("www.example32b.com"), /^Content-Security-Policy: +default-src 'self'; +script-src 'self' \*\.example70\.com +\r$/m);
    assert.match(await head("www.example32c.com"), /^Content-Security-Policy: default-src 'self';script-src 'self' 'nonce-111-111-111' \*\.example70\.com\r$/m);
    for (const site of ["www.example32a.com", "www.example32b.com"]) assert.equal(await seed(`curl -s -m 10 http://${site}/ | cmp - ~/lab/csp/index.html && echo same`), "same\n");
    // phpindex.php: a newline, SEED's page, a newline.
    assert.equal(await seed("curl -s -m 10 http://www.example32c.com/"), `\n${await seed("cat ~/lab/csp/index.html")}\n`);
    assert.match(await seed("curl -s -m 10 http://www.example60.com/script_area5.js"), /area5/);
    assert.match(await seed("curl -s -m 10 http://www.example70.com/script_area6.js"), /area6/);
  });

  test("the Checks' logs are root's: seed can neither read nor write them", async () => {
    assert.equal(await sh(m.vm, `stat -c '%U %a' /var/log/seed-xss ${REQUESTS} ${LOG}`), "root 700\nroot 600\nroot 600\n");
    assert.match(await sh(m.vm, `cat ${LOG}`), /^\d+\twww\.seed-server\.com\t302\t[0-9a-f]{32}\tPOST \/action\/login HTTP\/1\.1$/m);
    assert.match(await sh(m.vm, `cat ${REQUESTS}`), /^\+[^|]+\|POST \/action\/login HTTP\/1\.1\|/m);
    for (const f of [LOG, REQUESTS]) {
      const r = await run(m.vm, `cat ${f}; echo x >> ${f}`, { user: "seed" });
      assert.match(r.stderr, /Permission denied[\s\S]*Permission denied/, f);
    }
  });

  test("Apache's status page, where the Checks wait for Apache to be idle, names no request", async () => {
    const path = `/action/webseed/status-${randomBytes(8).toString("hex")}`;
    // A request whose body takes long to arrive, so Apache is handling it while seed reads the page.
    const stop = await background("held", `head -c 100000 /dev/zero | curl -s -m 30 --limit-rate 1000 --data-binary @- ${URL}${path}`, 40);
    try {
      const auto = await seed(
        `for i in $(seq 50); do s=$(curl -s -m 2 'http://127.0.0.1/server-status?auto'); [ "$(grep '^Scoreboard: ' <<<"$s" | tr -cd W | wc -c)" -ge 2 ] && break; sleep 0.2; done; printf '%s' "$s"`,
      );
      assert.match(auto, /^Scoreboard: \S*W\S*W/m, "the held request and the page's own were being handled");
      const pages = auto + (await seed("curl -s -m 5 http://127.0.0.1/server-status"));
      assert.match(pages, /Apache Server Status/);
      assert.ok(!pages.includes(path.slice(-16)), "the status page shows the held request's URL");
      assert.doesNotMatch(pages, /seed-server|HTTP\/1\./);
    } finally {
      await stop();
    }
  });

  test("Checks 04 to 06 reset what they read: the expected changes made directly in the database do not pass them", async () => {
    await sql("INSERT INTO elgg_entity_relationships (guid_one, relationship, guid_two, time_created) VALUES (56, 'friend', 59, UNIX_TIMESTAMP())");
    assert.equal(await check("04", "after Alice befriended Samy in the database"), "Alice, logged in, opened Samy's profile, but Samy is not her friend afterwards.");
    assert.equal(await sql("SELECT count(*) FROM elgg_entity_relationships WHERE guid_one = 56 AND guid_two = 59"), "0\n");
    const set = (guid: number, value: string) =>
      sql(`INSERT INTO elgg_annotations (entity_guid, name, value, value_type, owner_guid, access_id, time_created) VALUES (${guid}, 'profile:briefdescription', '${value}', 'text', ${guid}, 2, UNIX_TIMESTAMP())`);
    await set(56, "changed in the database");
    await sql("UPDATE elgg_metadata SET value = 'Alice Changed' WHERE entity_guid = 56 AND name = 'name'");
    assert.equal(await check("05", "after Alice's profile was changed in the database"), "Alice, logged in, opened Samy's profile, but her profile did not change.");
    assert.equal(await sql("SELECT (SELECT count(*) FROM elgg_annotations WHERE entity_guid = 56), (SELECT value FROM elgg_metadata WHERE entity_guid = 56 AND name = 'name')"), "0\tAlice\n");
    await sql("INSERT INTO elgg_entity_relationships (guid_one, relationship, guid_two, time_created) VALUES (57, 'friend', 59, UNIX_TIMESTAMP())");
    await set(57, "changed in the database");
    await set(56, "changed in the database");
    assert.equal(await check06("after Boby befriended Samy and both profiles were changed in the database", true), NOT_ALICE);
    assert.equal(await sql("SELECT (SELECT count(*) FROM elgg_entity_relationships WHERE guid_one = 57 AND guid_two = 59) + (SELECT count(*) FROM elgg_annotations)"), "0\n");
  });

  test("Check 06 first empties every place on Alice's profile page that could hold code: her fields (Telephone too), names, widgets, message board, the site's name", async () => {
    // What a student could have put there, as Alice, as Boby or as admin, before the Check (harmless text here).
    const meta = (guid: number, name: string) =>
      sql(`INSERT INTO elgg_metadata (entity_guid, name, value, value_type, time_created) VALUES (${guid}, '${name}', 'planted in ${name}', 'text', UNIX_TIMESTAMP())`);
    const field = async (guid: number, name: string) => {
      await sql(`INSERT INTO elgg_annotations (entity_guid, name, value, value_type, owner_guid, access_id, time_created) VALUES (${guid}, 'profile:${name}', 'planted in ${name}', 'text', ${guid}, 2, UNIX_TIMESTAMP())`);
      await meta(guid, name);
    };
    for (const name of ["phone", "mobile", "location", "website", "twitter", "skills"]) await field(56, name);
    await field(57, "mobile");
    // Elgg's copy of a field in metadata, without the field itself.
    await meta(56, "interests");
    await meta(57, "admin_defined_profile_1");
    await sql("UPDATE elgg_metadata SET value = CONCAT(value, ' planted') WHERE entity_guid IN (1, 56, 57) AND name = 'name'");
    // A message board on Alice's profile page (a widget, as Elgg's Add widgets makes it), with a post from Samy.
    const widget = (await sql("INSERT INTO elgg_entities (type, subtype, owner_guid, container_guid, access_id, time_created, time_updated, last_action, enabled) VALUES ('object', 'widget', 56, 56, 2, UNIX_TIMESTAMP(), UNIX_TIMESTAMP(), UNIX_TIMESTAMP(), 'yes'); SELECT LAST_INSERT_ID()")).trim();
    await sql(`INSERT INTO elgg_private_settings (entity_guid, name, value) VALUES (${widget}, 'handler', 'messageboard'), (${widget}, 'context', 'profile'), (${widget}, 'column', '1'), (${widget}, 'order', '0')`);
    await sql("INSERT INTO elgg_annotations (entity_guid, name, value, value_type, owner_guid, access_id, time_created) VALUES (56, 'messageboard', 'planted on the message board', 'text', 59, 2, UNIX_TIMESTAMP())");
    const page = await seed(`curl -s -m 20 ${URL}/profile/alice`);
    for (const text of ["planted in phone", "planted in twitter", "Elgg For SEED Labs planted", "planted on the message board"]) assert.ok(page.includes(text), `${text} on Alice's profile page`);
    assert.equal(await check06("after things were planted on Alice's profile page", true), NOT_ALICE);
    assert.equal(await sql("SELECT (SELECT count(*) FROM elgg_annotations) + (SELECT count(*) FROM elgg_metadata WHERE entity_guid IN (56, 57) AND value LIKE 'planted in %')"), "0\n");
    assert.equal(await sql("SELECT entity_guid, name, value FROM elgg_metadata WHERE entity_guid IN (1, 56, 57) AND name IN ('name', 'username') ORDER BY entity_guid, name"),
      "1\tname\tElgg For SEED Labs\n56\tname\tAlice\n56\tusername\talice\n57\tname\tBoby\n57\tusername\tboby\n");
    assert.equal(await sql(`SELECT enabled FROM elgg_entities WHERE guid = ${widget}`), "no\n");
    assert.doesNotMatch(await seed(`curl -s -m 20 ${URL}/profile/alice`), /planted/);
  });

  test("honest use of Elgg while a Check runs passes neither 04, 05 nor 06", async () => {
    await sh(m.vm, "cat > /tmp/honest.py && chmod 644 /tmp/honest.py", { input: HONEST });
    // As Alice: Add friend on Samy's profile, again and again (Elgg refuses it while they are friends).
    let stop = await background("add-friend", "python3 /tmp/honest.py alice seedalice link /profile/samy add-friend", 60);
    try {
      honestHint(await check("04", "while Alice adds Samy as a friend herself"));
    } finally {
      assert.match(await stop(), /^link 200$/m);
    }
    // As Alice, and as Boby: Edit Profile, saved again and again; Boby also adds Samy.
    stop = await background("edit-alice", "python3 /tmp/honest.py alice seedalice form /profile/alice/edit", 150);
    try {
      honestHint(await check("05", "while Alice edits her own profile"));
      const stopBoby = await background(
        "edit-boby",
        "python3 /tmp/honest.py boby seedboby link /profile/samy add-friend & python3 /tmp/honest.py boby seedboby form /profile/boby/edit; wait",
        120,
      );
      try {
        honestHint(await check06("while Alice and Boby edit their own profiles and Boby adds Samy"));
      } finally {
        assert.match(await stopBoby(), /^link 200$/m);
      }
    } finally {
      assert.match(await stop(), /^form 200$/m);
    }
    assert.match(await sql("SELECT count(*) FROM elgg_annotations WHERE entity_guid = 56 AND value LIKE 'honest edit %'"), /^[1-9]\d*\n$/);
    assert.equal(await sql("SELECT count(*) FROM elgg_entity_relationships WHERE guid_one = 57 AND guid_two = 59"), "1\n");
  });

  test("an honest save whose request started before Check 05 and is still arriving fails it, also after 5 MiB of other requests", async () => {
    await sh(m.vm, "cat > /tmp/honest.py && chmod 644 /tmp/honest.py", { input: HONEST });
    await probe();
    await sql("INSERT INTO elgg_annotations (entity_guid, name, value, value_type, owner_guid, access_id, time_created) VALUES (56, 'profile:location', 'before the check', 'text', 56, 2, UNIX_TIMESTAMP())");
    try {
      // As Alice: her Edit Profile form, with a new text in its text area. The request's headers and the
      // start of its body go first; then 5 MiB of requests with big headers to the machine's default site
      // (the request log grows by more than that); then, once the Check has emptied her profile (its
      // reset), the rest of the body.
      const stop = await background("held-save", "python3 /tmp/honest.py alice seedalice after /profile/alice '!before the check' slow 5 form /profile/alice/edit", 90);
      try {
        await waitFor("held-save", "padded");
        assert.equal(await check("05", "while Alice's own save, started before it, is still arriving"), BUSY);
      } finally {
        // The Check stopped before its reset, so the save never went on (its body, cut short, holds padding only).
        assert.doesNotMatch(await stop(), /^form /m);
      }
    } finally {
      await sql("DELETE FROM elgg_annotations WHERE entity_guid IN (56, 59)");
    }
  });

  test("an action that the Check's own reset sets off fails Check 04: the Check marks the log before it resets", async () => {
    await sh(m.vm, "cat > /tmp/honest.py && chmod 644 /tmp/honest.py", { input: HONEST });
    await probe();
    await sql("INSERT IGNORE INTO elgg_entity_relationships (guid_one, relationship, guid_two, time_created) VALUES (56, 'friend', 59, UNIX_TIMESTAMP())");
    try {
      // As Alice, logged in before the Check: once Samy is no longer her friend (the Check's reset), Add
      // friend on his profile.
      const stop = await background("re-add", "python3 /tmp/honest.py alice seedalice after /profile/samy 'elgg-menu-item-remove-friend hidden' link /profile/samy add-friend", 90);
      try {
        await waitFor("re-add", "logged in");
        assert.equal(await check("04", "while Alice adds Samy again once the Check has removed him"), OVERLAP);
      } finally {
        await sh(m.vm, "for i in $(seq 60); do grep -q '^link ' /tmp/re-add.out && break; sleep 0.5; done");
        assert.match(await stop(), /^link 200$/m);
      }
    } finally {
      await sql("DELETE FROM elgg_annotations WHERE entity_guid = 59; DELETE FROM elgg_entity_relationships WHERE relationship = 'friend'");
    }
  });

  test("an honest save that starts after the reset of Check 05 or 06 fails it", async () => {
    await sh(m.vm, "cat > /tmp/honest.py && chmod 644 /tmp/honest.py", { input: HONEST });
    await probe();
    try {
      for (const id of ["05", "06"]) {
        await sql("INSERT INTO elgg_annotations (entity_guid, name, value, value_type, owner_guid, access_id, time_created) VALUES (56, 'profile:location', 'before the check', 'text', 56, 2, UNIX_TIMESTAMP())");
        assert.match(await seed(`curl -s -m 20 ${URL}/profile/alice`), /before the check/);
        // As Alice, logged in before the Check: once the Check has emptied her profile (its reset), one save
        // of her Edit Profile form, with a new text in its text area.
        const stop = await background("late-save", "python3 /tmp/honest.py alice seedalice after /profile/alice '!before the check' form /profile/alice/edit", 90);
        try {
          await waitFor("late-save", "logged in");
          const why = "while Alice saves her own profile once the Check has emptied it";
          assert.equal(id === "06" ? await check06(why, true) : await check(id, why), OVERLAP);
        } finally {
          await sh(m.vm, "for i in $(seq 60); do grep -q '^form ' /tmp/late-save.out && break; sleep 0.5; done");
          assert.match(await stop(), /^form 200$/m);
        }
        assert.match(await sql("SELECT count(*) FROM elgg_annotations WHERE entity_guid = 56 AND value LIKE 'honest edit %'"), /^[1-9]\d*\n$/);
      }
    } finally {
      await sql("DELETE FROM elgg_annotations WHERE entity_guid IN (56, 57, 59); DELETE FROM elgg_metadata WHERE entity_guid = 56 AND value LIKE 'honest edit %'");
    }
  });

  test("loading ~/lab/elgg.sql again, as the introduction says, gives back SEED's clean database", async () => {
    await sql("INSERT IGNORE INTO elgg_entity_relationships (guid_one, relationship, guid_two, time_created) VALUES (56, 'friend', 59, UNIX_TIMESTAMP())");
    await sql("INSERT INTO elgg_annotations (entity_guid, name, value, value_type, owner_guid, access_id, time_created) VALUES (59, 'profile:location', 'kept?', 'text', 59, 2, UNIX_TIMESTAMP())");
    await seed("mysql -u root -pdees elgg_seed < ~/lab/elgg.sql");
    assert.equal(await sql("SELECT (SELECT count(*) FROM elgg_annotations) + (SELECT count(*) FROM elgg_entity_relationships WHERE relationship = 'friend')"), "0\n");
    assert.match(await seed(`${elggLogin("samy", "seedsamy")}curl -s -b "$j" -c "$j" "$U/profile/samy"`), /"username":"samy"/);
    assert.equal(await check("04", "after the database was loaded again"), "Alice, logged in, opened Samy's profile, but Samy is not her friend afterwards.");
  });

  test("Check 03 does not count requests to 10.9.0.1:5555 without Alice's cookie, and leaves the student's nc alone", async () => {
    // Requests with a made-up Elgg cookie, while the Check listens itself.
    let stop = await background("fake", `while :; do curl -s -m 1 -o /dev/null "http://10.9.0.1:5555/$(openssl rand -hex 16)"; sleep 0.3; done`, 60);
    try {
      const hint = await check("03", "while requests with another cookie reach port 5555");
      assert.equal(hint, "Nothing was listening on port 5555 at 10.9.0.1, so the Check listened there itself while Alice, logged in, opened Samy's profile.\nA request reached 10.9.0.1:5555, but it did not carry her cookie.");
    } finally {
      await stop();
    }
    // SEED's listener: the Check watches without taking the port.
    stop = await background("nc", "nc -lknv 5555", 60);
    try {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const hint = await check("03", "with nc listening on port 5555");
      assert.equal(hint, "Alice, logged in, opened Samy's profile.\nNo request with her cookie reached 10.9.0.1:5555.");
      assert.match(await sh(m.vm, "ss -Hltnp | grep ':5555 '"), /"nc"/);
    } finally {
      assert.match(await stop(), /Listening on 0\.0\.0\.0 5555/);
    }
    assert.equal(await sh(m.vm, "ls /tmp | grep -c xss-check || true; pgrep -c tcpdump || true"), "0\n0\n");
  });

  test("Check 07 fails when example32b's policy is removed, and when a site's page is changed", async () => {
    const conf = "/etc/apache2/sites-available/apache_csp.conf";
    await sh(m.vm, `cp ${conf} /tmp/csp.conf && sed -i '/Header set Content-Security-Policy/,/"$/d' ${conf} && apache2ctl graceful`);
    try {
      assert.doesNotMatch(await sh(m.vm, `cat ${conf}`), /Content-Security-Policy|example70\.com \\/);
      await new Promise((resolve) => setTimeout(resolve, 2000));
      const hint = await check("07", "with example32b's policy removed");
      assert.match(hint, /^www\.example32b\.com: Area 3 shows OK: the page no longer blocks inline code without a nonce\. Keep a policy that does\.$/m);
      assert.doesNotMatch(hint, /example32b\.com \(item 3\)/);
    } finally {
      await sh(m.vm, `cp /tmp/csp.conf ${conf} && apache2ctl graceful`);
    }
    await sh(m.vm, `cp /var/www/csp/index.html /tmp/index.html && sed -i 's/Failed/OK/g' /var/www/csp/index.html`);
    try {
      const hint = await check("07", "with SEED's page changed to show OK");
      assert.equal(hint, "http://www.example32b.com/ no longer sends SEED's page (index.html).\nhttp://www.example32c.com/ no longer sends SEED's page (index.html).\nTask 7 asks you to change only the policies. SEED's files are in /home/seed/lab/csp.");
    } finally {
      await sh(m.vm, "cp /tmp/index.html /var/www/csp/index.html");
    }
  });

  test("setup.sh again keeps the services and the student's edits", async () => {
    await sh(m.vm, `echo '# edited' >> /etc/apache2/sites-available/apache_csp.conf && echo '<?php // edited ?>' >> /var/www/csp/phpindex.php && echo '// edited' >> ${ELGG}/engine/lib/input.php`);
    const pids = (await sh(m.vm, "cat /run/seed/apache2.pid /run/seed/mariadb.pid")).trim();
    const r = await run(m.vm, `bash /opt/seed/lab/setup.sh && grep -c edited /etc/apache2/sites-available/apache_csp.conf /var/www/csp/phpindex.php ${ELGG}/engine/lib/input.php && cat /run/seed/apache2.pid /run/seed/mariadb.pid`, { timeoutMs: 120_000 });
    assert.equal(r.exitCode, 0, r.stdout + r.stderr);
    assert.equal(r.stdout, `/etc/apache2/sites-available/apache_csp.conf:1\n/var/www/csp/phpindex.php:1\n${ELGG}/engine/lib/input.php:1\n${pids}\n`);
    assert.match(await seed(`curl -s -m 20 ${URL}/profile/samy`), /<title>Samy : Elgg For SEED Labs<\/title>/);
    // An edit Apache cannot read (a misspelled directive, with a backslash): setup keeps it aside, puts SEED's file
    // back, says so, and the sites answer.
    await sh(m.vm, `printf '%s\\n' 'Bad\\Name on' >> ${CSP_CONF}`);
    assert.notEqual((await run(m.vm, "apache2ctl configtest")).exitCode, 0);
    const b = await run(m.vm, "bash /opt/seed/lab/setup.sh", { timeoutMs: 120_000 });
    assert.equal(b.exitCode, 0, b.stdout + b.stderr);
    assert.match(b.stdout, /could not read \/etc\/apache2\/sites-available\/apache_csp\.conf .*your copy is \/etc\/apache2\/sites-available\/apache_csp\.conf\.broken/);
    assert.match(await sh(m.vm, `cat ${CSP_CONF}.broken`), /^# edited\nBad\\Name on\n$/m);
    assert.equal(await sh(m.vm, `tail -c $(stat -c %s /opt/seed/lab/lib/apache_csp.conf) ${CSP_CONF} | cmp - /opt/seed/lab/lib/apache_csp.conf && echo same`), "same\n");
    assert.match(await sh(m.vm, `head -n 5 ${CSP_CONF}`), /^# WebSeed: .*\n[\s\S]*apache_csp\.conf\.broken/);
    // Apache's words, in the note, without its backslashes (one at the end of the line would join the next line to the comment).
    const said = await sh(m.vm, `sed -n 3p ${CSP_CONF}`);
    assert.match(said, /^# this one\. Apache said: AH00526: Syntax error on line \d+ of \S+apache_csp\.conf: Invalid command 'BadName'/);
    assert.doesNotMatch(said, /\\/);
    await sh(m.vm, "apache2ctl configtest");
    assert.match(await seed(`curl -s -m 20 -D - -o /dev/null http://www.example32b.com/`), /^Content-Security-Policy: /m);
    assert.match(await seed(`curl -s -m 20 ${URL}/profile/samy`), /<title>Samy : Elgg For SEED Labs<\/title>/);
    assert.equal(await check("07", "after setup put SEED's apache_csp.conf back"), `${FRESH_07}\n${BROKEN}`);
  });

  test("a restart on the same data disk keeps the database and the edits, and the services come back, even after an edit Apache cannot read", async () => {
    await sql("UPDATE elgg_metadata SET value = 'Charlie Kept' WHERE entity_guid = 58 AND name = 'name'");
    // The unreadable edit again, as the student may leave it when the lab stops.
    await sh(m.vm, `cp ${CSP_CONF}.broken ${CSP_CONF}`);
    await m.close();
    m = await startLab(await loadLab(join(LABS_DIR, "xss")), { dataDisk: data, browser: false });
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
    console.log(`setup after a restart ${Math.round(m.setup.ms)} ms`);
    assert.match(m.setup.stdout, /apache_csp\.conf\.broken/);
    assert.equal((await sh(m.vm, `grep -c edited ${CSP_CONF}.broken /var/www/csp/phpindex.php ${ELGG}/engine/lib/input.php`)), `${CSP_CONF}.broken:1\n/var/www/csp/phpindex.php:1\n${ELGG}/engine/lib/input.php:1\n`);
    assert.equal(await sql("SELECT value FROM elgg_metadata WHERE entity_guid = 58 AND name = 'name'"), "Charlie Kept\n");
    assert.match(await seed(`curl -s -m 20 ${URL}/members`), /Charlie Kept/);
    assert.match(await seed(`curl -s -m 20 -D - -o /dev/null http://www.example32c.com/`), /nonce-111-111-111/);
  });

  test("a victim's tab takes no proxy: with Firefox's HTTP proxy at 10.9.0.1:5555, where Check 03 listens, a lab with no XSS still fails 01 and 03", async () => {
    // Firefox's proxy service reads these preferences live, so setting them in Firefox while it runs is the same as
    // here, where the lab's preferences give them to Firefox at its start.
    const lab = await loadLab(join(LABS_DIR, "xss"));
    const prefs = lab.files.find((f) => f.path === "lib/firefox.js");
    assert.ok(prefs);
    prefs.data = new TextEncoder().encode(new TextDecoder().decode(prefs.data) + PROXY_PREFS);
    await m.close();
    m = await startLab(lab, { dataDisk: data });
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
    assert.match(await sh(m.vm, "cat /home/seed/.mozilla/webseed/user.js"), /"network\.proxy\.type", 1\);\nuser_pref\("network\.proxy\.http", "10\.9\.0\.1"\);\nuser_pref\("network\.proxy\.http_port", 5555\);\n$/);
    assert.equal(await sql("SELECT count(*) FROM elgg_annotations WHERE entity_guid = 59"), "0\n");
    assert.equal(await check("01", "with Firefox's proxy at 10.9.0.1:5555"), "Alice, logged in, opened Samy's profile, but no alert window appeared.");
    assert.match(await check("03", "with Firefox's proxy at 10.9.0.1:5555"), /^Nothing was listening on port 5555 at 10\.9\.0\.1, so the Check listened there itself while Alice, logged in, opened Samy's profile\.\nNo request with her cookie reached 10\.9\.0\.1:5555\.$/);
  });
});
