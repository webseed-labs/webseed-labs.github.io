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
const ATTACKER = "http://www.attacker32.com";
const ELGG = "/var/www/elgg/vendor/elgg/elgg";
const CSRF_PHP = `${ELGG}/engine/classes/Elgg/Security/Csrf.php`;
const LOG = "/var/log/seed-csrf/actions.log";
const REQUESTS = "/var/log/seed-csrf/requests.log";
const FILES = ["attacker/addfriend.html", "attacker/editprofile.html", "attacker/index.html", "attacker/testing.html", "elgg.sql"];
const ALL = ["02", "03", "04"];
/** The victim Checks' budget (spec 10, Plan 4 decision 6); Check 04 has the usual 5 s. */
const BUDGET_MS: Record<string, number> = { "02": BUDGET.victimCheckMs, "03": BUDGET.victimCheckMs, "04": BUDGET.checkMs };
/** Honest use of Elgg as a browser does it (Elgg's own forms and links, nothing named): see the file. */
const HONEST = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "elgg-honest.py"));
/** SQL that names SEED's users by user name: @alice, @samy. */
const AS = "SET @alice = (SELECT entity_guid FROM elgg_metadata WHERE name = 'username' AND value = 'alice'); SET @samy = (SELECT entity_guid FROM elgg_metadata WHERE name = 'username' AND value = 'samy');";
const FRIENDS = "SELECT count(*) FROM elgg_entity_relationships WHERE relationship = 'friend' AND ((guid_one = @alice AND guid_two = @samy) OR (guid_one = @samy AND guid_two = @alice))";
const NOT_FRIEND = "Alice, logged in, opened http://www.attacker32.com/addfriend.html, but Samy is not her friend afterwards.";
const NOT_HERO = 'Alice, logged in, opened http://www.attacker32.com/editprofile.html, but her brief description does not say "Samy is my Hero" afterwards.';
const STILL_OFF =
  "Elgg accepted a change to Alice's profile sent without the secret token and timestamp (__elgg_token and __elgg_ts), so its countermeasure is still off.\nPHP uses a changed file within two seconds: if you have just changed one, run the Check again.";
const OVERLAP =
  "Someone used Elgg while the Check ran (for example, added a friend or saved a profile), so the Check cannot tell what its own visit did.\nRun the Check again, and do not use Elgg while it runs.";
const BUSY =
  "The lab's web server was still busy with another request when the Check started (for example, a page still loading in your Firefox, or a form still being sent), so the Check could not tell what that request would change.\nLet your own pages finish loading, do not use the lab's sites while the Check runs, and run the Check again.";
/** The hint for honest use that goes on all through a Check: Apache still busy as the Check starts, or the use in the Check's log. */
const honestHint = (hint: string) => assert.ok(hint === OVERLAP || hint === BUSY, hint);
const NO_COOKIE = "An Elgg action reached the site without a session cookie while the Check ran, so Elgg did not know it came from Alice.";
/** A page for the attacker's site that sends Elgg an action that does nothing (none of Elgg's), from an image. */
const probe = (attrs = "") => `<html><body><img ${attrs} src="${URL}/action/webseed/probe" width="1" height="1"></body></html>\n`;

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

describe("Cross-Site Request Forgery Attack lab", { timeout: 1_800_000 * SLACK }, () => {
  let m: LabVm;
  let dir: string;
  let data: string;
  const check = async (id: string, why: string) => {
    const r = await runCheck(m, id);
    console.log(`check ${id} ${why}: ${r.passed ? "passed" : "failed"} in ${Math.round(r.ms)} ms`);
    assert.equal(r.passed, false, `check ${id} ${why}: ${r.hint}`);
    assert.ok(r.hint.length > 0 && r.hint.split("\n").length <= 20, `check ${id} hint ${why}`);
    assert.ok(r.ms < (BUDGET_MS[id] + 2_000) * SLACK, `check ${id} took ${Math.round(r.ms)} ms`);
    return r.hint;
  };
  const seed = (cmd: string) => sh(m.vm, cmd, { user: "seed", timeoutMs: 120_000 });
  const sql = (q: string) => sh(m.vm, "mysql -u root -pdees elgg_seed -N", { input: AS + q });
  /** Writes ~/lab/attacker/NAME as seed (the student's page). */
  const page = (name: string, html: string) => sh(m.vm, `cat > /home/seed/lab/attacker/${name}`, { user: "seed", input: html });
  /** Puts SEED's own skeleton pages back in ~/lab/attacker. */
  const skeletons = () => seed("cp /opt/seed/lab/files/attacker/*.html ~/lab/attacker/");
  /** Starts a bash script as seed in the background for at most `s` seconds; returns a function that stops it. */
  const background = async (name: string, script: string, s: number) => {
    await sh(m.vm, `cat > /tmp/${name}.sh && chown seed /tmp/${name}.sh`, { input: script });
    await sh(m.vm, `setsid timeout ${s} setpriv --reuid=seed --regid=seed --init-groups bash /tmp/${name}.sh </dev/null >/tmp/${name}.out 2>&1 & echo $! >/tmp/${name}.pid`);
    return () => sh(m.vm, `pkill -s $(cat /tmp/${name}.pid) 2>/dev/null; sleep 0.5; cat /tmp/${name}.out`);
  };
  /** Waits (at most 60 s) until the background script NAME has printed the line LINE. */
  const waitFor = (name: string, line: string) =>
    sh(m.vm, `for i in $(seq 120); do grep -qxF '${line}' /tmp/${name}.out && exit 0; sleep 0.5; done; cat /tmp/${name}.out; exit 1`);

  before(async () => {
    dir = await mkdtemp(join(tmpdir(), "webseed-csrf-"));
    data = join(dir, "data.img");
    m = await startLab(await loadLab(join(LABS_DIR, "csrf")), { dataDisk: data });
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

  test("SEED's attacker pages are in ~/lab/attacker, and the attacker's site serves that folder; SEED's Elgg and defence files are where its Dockerfile puts them", async () => {
    assert.equal(await seed("cd ~/lab && find . -type f | sed 's|^\\./||' | sort"), FILES.join("\n") + "\n");
    for (const name of ["index.html", "addfriend.html", "editprofile.html", "testing.html"]) {
      assert.equal(await seed(`curl -s -m 10 ${ATTACKER}/${name} | cmp - ~/lab/attacker/${name} && echo same`), "same\n", name);
    }
    // A page the student adds is served at once.
    await page("new.html", "<p>new page</p>\n");
    assert.equal(await seed(`curl -s -m 10 ${ATTACKER}/new.html`), "<p>new page</p>\n");
    await seed("rm ~/lab/attacker/new.html");
    assert.match(await seed(`curl -s -m 10 -o /dev/null -w '%{http_code}' ${ATTACKER}/new.html`), /^404$/);
    // It answers to its address too.
    assert.equal(await seed("curl -s -m 10 http://10.9.0.105/ | cmp - ~/lab/attacker/index.html && echo same"), "same\n");
    const placed = [
      ["elgg/Csrf.php", CSRF_PHP],
      ["elgg/ajax.js", `${ELGG}/views/default/core/js/ajax.js`],
      ["settings.php", "/var/www/elgg/elgg-config/settings.php"],
      ["apache_elgg.conf", "/etc/apache2/sites-available/apache_elgg.conf"],
      ["apache_defense.conf", "/etc/apache2/sites-available/apache_defense.conf"],
      ["apache_attacker.conf", "/etc/apache2/sites-available/apache_attacker.conf"],
    ];
    for (const [from, to] of placed) await sh(m.vm, `cmp /opt/seed/lab/lib/${from} ${to}`);
    assert.equal(await sh(m.vm, "diff -r /opt/seed/lab/lib/defense /var/www/defense && echo same"), "same\n");
    assert.equal((await sh(m.vm, "find /var/www/defense ! -user root -o -type f -perm /022 | wc -l")).trim(), "0");
    // SEED's Csrf.php turns the countermeasure off.
    assert.match(await sh(m.vm, `cat ${CSRF_PHP}`), /public function validate\(Request \$request\) \{\n\t\treturn; \/\/ Added for SEED Labs/);
    const hosts: [string, string][] = [["10.9.0.5", "www.seed-server.com"], ["10.9.0.5", "www.example32.com"], ["10.9.0.105", "www.attacker32.com"]];
    for (const [addr, name] of hosts) assert.match(await seed(`getent hosts ${name}`), new RegExp(`^${addr.replaceAll(".", "\\.")}\\s+${name.replaceAll(".", "\\.")}`));
    const addrs = await sh(m.vm, "ip -4 addr show seed0");
    for (const a of ["10.9.0.5", "10.9.0.6", "10.9.0.105"]) assert.match(addrs, new RegExp(`inet ${a.replaceAll(".", "\\.")}/24`));
    assert.match(await sh(m.vm, "ss -Hltn | awk '{print $4}'"), /^10\.9\.0\.6:3306$/m);
    const prefs = await sh(m.vm, "cat /home/seed/.mozilla/webseed/user.js");
    assert.match(prefs, /browser\.startup\.homepage", "http:\/\/www\.seed-server\.com\/"/);
    assert.match(prefs, /^user_pref\("network\.cookie\.cookieBehavior", 0\);$/m);
    assert.match(prefs, /^user_pref\("devtools\.netmonitor\.persistlog", true\);$/m); // Task 1: the login request stays in the list
    // What Checks 02 and 03 reset: SEED's database has no friendships and no profile data.
    assert.equal(await sql("SELECT (SELECT count(*) FROM elgg_annotations) + (SELECT count(*) FROM elgg_entity_relationships WHERE relationship = 'friend')"), "0\n");
  });

  test("every Check fails on a fresh lab, with a hint; 04 because SEED's Csrf.php turns the countermeasure off", async () => {
    const hints: Record<string, string> = {};
    for (const id of ALL) hints[id] = await check(id, "on a fresh lab");
    assert.equal(hints["02"], NOT_FRIEND);
    assert.equal(hints["03"], NOT_HERO);
    assert.equal(hints["04"], STILL_OFF);
    assert.equal(await sql("SELECT value FROM elgg_metadata WHERE entity_guid = @alice AND name = 'name'"), "Alice\n");
    // Check 03 removes its made-up brief description again.
    assert.equal(await sql("SELECT (SELECT count(*) FROM elgg_annotations WHERE entity_guid = @alice) + (SELECT count(*) FROM elgg_metadata WHERE entity_guid = @alice AND name = 'briefdescription')"), "0\n");
  });

  test("a Check whose victim's tab comes to the front says so", async () => {
    assert.equal(await withTabsInFront(m.vm, () => check("02", "with its tab in front")), TOUCHED);
  });

  test("Elgg's pages and Alice's login work through curl, and SEED's users are in the database", async () => {
    assert.match(await seed(`curl -s -m 20 ${URL}/`), /<title>Elgg For SEED Labs<\/title>/);
    assert.match(await seed(`curl -s -m 20 ${URL}/login`), /name="__elgg_token"/);
    const home = await seed(`${elggLogin("alice", "seedalice")}curl -s -b "$j" -c "$j" "$U/"`);
    assert.match(home, /\/action\/logout/);
    assert.match(home, /"username":"alice"/);
    assert.equal(await seed(`mysql -u root -pdees elgg_seed -N -e "SELECT value FROM elgg_metadata WHERE name = 'username' ORDER BY value"`), "admin\nalice\nboby\ncharlie\nsamy\n");
  });

  test("the defence site sets SEED's three cookies and shows the cookies it is sent; both testing pages are SEED's", async () => {
    const head = await seed("curl -s -m 10 -D - -o /dev/null http://www.example32.com/");
    assert.match(head, /^Set-Cookie: cookie-normal=aaaaaa\r$/m);
    assert.match(head, /^Set-Cookie: cookie-lax=bbbbbb; SameSite=Lax\r$/m);
    assert.match(head, /^Set-Cookie: cookie-strict=cccccc; SameSite=Strict\r$/m);
    const all = await seed("curl -s -m 10 -b 'cookie-normal=aaaaaa; cookie-lax=bbbbbb; cookie-strict=cccccc' http://www.example32.com/showcookies.php");
    assert.match(all, /<li><h3>cookie-normal=aaaaaa<\/h3><\/li>\n<li><h3>cookie-lax=bbbbbb<\/h3><\/li>\n<li><h3>cookie-strict=cccccc<\/h3><\/li>/);
    assert.match(all, /same-site /);
    assert.match(await seed("curl -s -m 10 -b 'cookie-normal=aaaaaa' http://www.example32.com/showcookies.php"), /cross-site /);
    assert.equal(await seed("curl -s -m 10 http://www.example32.com/testing.html | cmp - /var/www/defense/testing.html && echo same"), "same\n");
    // The two testing pages differ only in their background colour, as the handout says.
    assert.equal(await seed("diff /var/www/defense/testing.html ~/lab/attacker/testing.html | grep -c background-color"), "2\n");
  });

  test("a victim tab sends Elgg's session cookie with a cross-site image on the attacker's site (Firefox accepts all cookies)", async () => {
    await page("probe.html", probe());
    try {
      const py = `import sys, time
sys.path.insert(0, "/usr/local/lib/seed")
from victim import Victim
from elgg import login
with Victim(deadline=25) as v:
    t = v.tab()
    cookie = login("alice", "seedalice", timeout=v.left())
    t.set_cookie("www.seed-server.com", "Elgg", cookie)
    t.goto("${ATTACKER}/probe.html")
    t.wait(2)
print(cookie)
`;
      const r = await run(m.vm, "python3 -", { input: py, timeoutMs: 60_000 });
      assert.equal(r.exitCode, 0, r.stdout + r.stderr);
      const cookie = r.stdout.trim();
      assert.match(cookie, /^[0-9a-f]{32}$/);
      assert.match(await sh(m.vm, `cat ${LOG}`), new RegExp(`^\\d+\\twww\\.seed-server\\.com\\t302\\t${cookie}\\t-\\tGET /action/webseed/probe HTTP/1\\.1$`, "m"));
      // The request log has it from its start, with its cookie, and its end.
      const started = (await sh(m.vm, `cat ${REQUESTS}`)).match(new RegExp(`^\\+([^|]+)\\|GET /action/webseed/probe HTTP/1\\.1\\|.*\\|Cookie:Elgg=${cookie}(\\||$)`, "m"));
      assert.ok(started, "the probe's start in the request log");
      assert.match(await sh(m.vm, `cat ${REQUESTS}`), new RegExp(`^-${started[1]}$`, "m"));
    } finally {
      await seed("rm -f ~/lab/attacker/probe.html");
    }
  });

  test("the Checks' logs are root's: seed can neither read nor write them, not even through the attacker's site", async () => {
    assert.equal(
      await sh(m.vm, `stat -c '%U %a' /var/log/seed-csrf ${REQUESTS} ${LOG}`),
      "root 700\nroot 600\nroot 600\n",
    );
    assert.match(await sh(m.vm, `cat ${LOG}`), /^\d+\twww\.seed-server\.com\t302\t[0-9a-f]{32}\t-\tPOST \/action\/login HTTP\/1\.1$/m);
    assert.match(await sh(m.vm, `cat ${REQUESTS}`), /^\+[^|]+\|POST \/action\/login HTTP\/1\.1\|/m);
    for (const f of [LOG, REQUESTS]) {
      const r = await run(m.vm, `cat ${f}; echo x >> ${f}`, { user: "seed" });
      assert.match(r.stderr, /Permission denied[\s\S]*Permission denied/, f);
    }
    // A cookie in both logs; then, in ~/lab/attacker, links to them and to each file Apache has open, and a PHP page that reads them all.
    const secret = randomBytes(16).toString("hex");
    await sh(m.vm, `curl -s -o /dev/null -b 'Elgg=${secret}' ${URL}/action/webseed/probe`);
    assert.equal((await sh(m.vm, `cat ${LOG} ${REQUESTS} | grep -c ${secret}`)).trim(), "2");
    const php = `<?php foreach (glob("/proc/self/fd/*") as $f) echo @file_get_contents($f); echo @file_get_contents("${LOG}"), @file_get_contents("${REQUESTS}");\n`;
    await page("read.php", php);
    await seed(`cd ~/lab/attacker && for n in $(seq 0 40); do ln -s /proc/self/fd/$n fd$n; done && ln -s ${LOG} actions && ln -s ${REQUESTS} requests`);
    try {
      const got = await seed(`for f in $(seq -f fd%g 0 40) actions requests read.php; do curl -s -m 2 -w ' %{http_code}\\n' ${ATTACKER}/$f; done`);
      assert.ok(!got.includes(secret), "the attacker's site gave out a log");
      // No link is followed, and PHP does not run there: the page comes back as it is.
      assert.equal((got.match(/ 403$/gm) ?? []).length, 43);
      assert.equal(await seed(`curl -s -m 2 ${ATTACKER}/read.php`), php);
    } finally {
      await seed("cd ~/lab/attacker && rm -f fd* actions requests read.php");
    }
  });

  test("Checks 02 and 03 reset what they read: the expected changes made directly in the database do not pass them", async () => {
    await sql("INSERT INTO elgg_entity_relationships (guid_one, relationship, guid_two, time_created) VALUES (@alice, 'friend', @samy, UNIX_TIMESTAMP()), (@samy, 'friend', @alice, UNIX_TIMESTAMP())");
    assert.equal(await check("02", "after Alice and Samy became friends in the database"), NOT_FRIEND);
    assert.equal(await sql(FRIENDS), "0\n");
    const set = (field: string, value: string) =>
      sql(`INSERT INTO elgg_annotations (entity_guid, name, value, value_type, owner_guid, access_id, time_created) VALUES (@alice, 'profile:${field}', '${value}', 'text', @alice, 2, UNIX_TIMESTAMP())`);
    await set("briefdescription", "Samy is my Hero");
    await set("location", "changed in the database");
    await sql("UPDATE elgg_metadata SET value = 'Alice Changed' WHERE entity_guid = @alice AND name = 'name'");
    assert.equal(await check("03", "after Alice's profile was changed in the database"), NOT_HERO);
    // Her profile emptied (the Check removes its own made-up brief description at the end too); her name back.
    assert.equal(await sql("SELECT (SELECT count(*) FROM elgg_annotations WHERE entity_guid = @alice) + (SELECT count(*) FROM elgg_metadata WHERE entity_guid = @alice AND name IN ('briefdescription', 'location'))"), "0\n");
    assert.equal(await sql("SELECT value FROM elgg_metadata WHERE entity_guid = @alice AND name = 'name'"), "Alice\n");
  });

  test("a page that sends Elgg some other action as Alice, while someone uses Elgg honestly, passes neither 02 nor 03", async () => {
    await sh(m.vm, "cat > /tmp/honest.py && chmod 644 /tmp/honest.py", { input: HONEST });
    await page("addfriend.html", probe());
    await page("editprofile.html", probe());
    try {
      // The page's request alone: an action from the victim's session that changes nothing.
      assert.equal(await check("02", "with a page that sends another action"), NOT_FRIEND);
      // As Alice: Add friend on Samy's profile, again and again (Elgg refuses it while they are friends).
      let stop = await background("add-friend", "python3 /tmp/honest.py alice seedalice link /profile/samy add-friend", 60);
      try {
        honestHint(await check("02", "while Alice adds Samy as a friend herself"));
      } finally {
        assert.match(await stop(), /^link 200$/m);
      }
      assert.equal(await sql(`${FRIENDS} AND guid_one = @alice`), "1\n");
      // As Alice: Edit Profile, with the handout's words in her brief description, saved again and again.
      stop = await background("edit-alice", "python3 /tmp/honest.py alice seedalice form /profile/alice/edit briefdescription 'Samy is my Hero'", 60);
      try {
        honestHint(await check("03", "while Alice writes the words in her own profile"));
      } finally {
        assert.match(await stop(), /^form 200$/m);
      }
      assert.equal(await sql("SELECT value FROM elgg_annotations WHERE entity_guid = @alice AND name = 'profile:briefdescription'"), "Samy is my Hero\n");
    } finally {
      await skeletons();
    }
  });

  test("an honest Add friend that starts after Check 02's reset fails it", async () => {
    await sh(m.vm, "cat > /tmp/honest.py && chmod 644 /tmp/honest.py", { input: HONEST });
    await page("addfriend.html", probe());
    await sql("INSERT IGNORE INTO elgg_entity_relationships (guid_one, relationship, guid_two, time_created) VALUES (@alice, 'friend', @samy, UNIX_TIMESTAMP())");
    try {
      // As Alice, logged in before the Check: once Samy is no longer her friend (the Check's reset), Add
      // friend on his profile.
      const stop = await background("re-add", "python3 /tmp/honest.py alice seedalice after /profile/samy 'elgg-menu-item-remove-friend hidden' link /profile/samy add-friend", 90);
      try {
        await waitFor("re-add", "logged in");
        assert.equal(await check("02", "while Alice adds Samy again once the Check has removed him"), OVERLAP);
      } finally {
        await sh(m.vm, "for i in $(seq 60); do grep -q '^link ' /tmp/re-add.out && break; sleep 0.5; done");
        assert.match(await stop(), /^link 200$/m);
      }
      assert.equal(await sql(`${FRIENDS} AND guid_one = @alice`), "1\n");
    } finally {
      await skeletons();
      await sql("DELETE FROM elgg_entity_relationships WHERE relationship = 'friend'");
    }
  });

  test("an honest save that has written the words but is still running when Check 03 reads fails it", async () => {
    await sh(m.vm, "cat > /tmp/honest.py && chmod 644 /tmp/honest.py", { input: HONEST });
    await page("editprofile.html", probe());
    // Elgg stores her brief description first, then each tag (in its own row): with 60 tags, the request
    // runs on for seconds after the words are in the database.
    const tags = Array.from({ length: 60 }, (_, i) => `tag${i + 1}`).join(", ");
    try {
      // As Alice, logged in before the Check starts, and once the Check has put its made-up text on her
      // profile (so after its visit started): one save of her Edit Profile form, with the words in her
      // brief description and the tags.
      const stop = await background(
        "slow-save",
        `python3 /tmp/honest.py alice seedalice after /profile/alice 'WebSeed check' form /profile/alice/edit briefdescription 'Samy is my Hero' interests '${tags}'`,
        90,
      );
      try {
        await waitFor("slow-save", "logged in");
        assert.equal(await check("03", "while Alice's own slow save runs"), OVERLAP);
      } finally {
        await sh(m.vm, "for i in $(seq 120); do grep -q '^form ' /tmp/slow-save.out && break; sleep 0.5; done");
        assert.match(await stop(), /^form 200$/m);
      }
      assert.equal(await sql("SELECT count(*) FROM elgg_annotations WHERE entity_guid = @alice AND name = 'profile:interests'"), "60\n");
      assert.equal(await sql("SELECT value FROM elgg_annotations WHERE entity_guid = @alice AND name = 'profile:briefdescription'"), "Samy is my Hero\n");
    } finally {
      await skeletons();
    }
  });

  test("an honest save whose request started before Check 03 and is still arriving fails it, also after 5 MiB of other requests", async () => {
    await sh(m.vm, "cat > /tmp/honest.py && chmod 644 /tmp/honest.py", { input: HONEST });
    await page("editprofile.html", probe());
    try {
      // As Alice: her Edit Profile form with the words in her brief description, public. The request's
      // headers and the start of its body go first; then 5 MiB of requests with big headers to the
      // machine's default site (the request log grows by more than that); then, once the Check has put
      // its made-up text on her profile (after its reset), the rest of the body.
      const stop = await background(
        "held-save",
        "python3 /tmp/honest.py alice seedalice after /profile/alice 'WebSeed check' slow 5 form /profile/alice/edit briefdescription 'Samy is my Hero' 'accesslevel[briefdescription]' 2",
        90,
      );
      try {
        await waitFor("held-save", "padded");
        assert.equal(await check("03", "while Alice's own save, started before it, is still arriving"), BUSY);
      } finally {
        // The Check stopped before its reset, so the made-up text never came and the save never ended
        // (its body, cut short, holds padding only).
        assert.doesNotMatch(await stop(), /^form /m);
      }
    } finally {
      await skeletons();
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
      const pages = auto + (await seed("curl -s -m 5 http://127.0.0.1/server-status; curl -s -m 5 http://10.9.0.5/server-status"));
      assert.match(pages, /Apache Server Status/);
      assert.ok(!pages.includes(path.slice(-16)), "the status page shows the held request's URL");
      assert.doesNotMatch(pages, /seed-server|HTTP\/1\./);
    } finally {
      await stop();
    }
  });

  test("the Checks read the request log however a request is written, from the line their mark cuts on, and only so much of it", async () => {
    // The lab's csrf.py on a log made up here, written as mod_log_forensic writes it ("|", ":" and "%"
    // escaped as %XX). Before the mark: an action that never ended (its worker died), then a line the
    // mark cuts (Apache was writing it); then, once Apache is idle, the mark.
    const script = String.raw`import json, sys, time
sys.path.insert(0, "/opt/seed/lab/lib")
import csrf
csrf.REQUESTS = "/tmp/webseed-requests.log"
with open(csrf.REQUESTS, "w") as f:
    f.write("+0:0:0|POST /action/webseed/x HTTP/1.1|Host:www.seed-server.com|Cookie:Elgg=orphan\n")
    f.write("+7|POST /action/profile/edit HTTP/1.1|Host:www.seed-server.com|Cookie:Elgg=cut")
start = time.monotonic()
mark = csrf.log_mark(lambda: 20.0)
waited = time.monotonic() - start
with open(csrf.REQUESTS, "a") as f:
    f.write("\n" + "\n".join([
        "+1|GET /%2561ction/webseed/x?y=1 HTTP/1.1|Host:www.seed-server.com|Cookie:Elgg=mine",
        "-1",
        "+2|GET /index.php?__elgg_uri=%2561%2563tion/x HTTP/1.1|Host:www.seed-server.com|Cookie:El%2567g=theirs",
        "+3|GET /profile/alice HTTP/1.1|Host:www.seed-server.com|Cookie:Elgg=theirs",
        "+4|POST /anything HTTP/1.1|Host:WWW.Seed-Server.com%3a80",
        "+5|POST /x HTTP/1.1|Host:www.attacker32.com",
        "+6|GET http%3a//www.seed-server.com/ACTION/y HTTP/1.1|Host:www.attacker32.com|Cookie:elggperm=p",
        "+8|POST /action/profile/edit HTTP/1.1|Host:www.seed-server.com|Cookie:Elgg=unfinished",
    ]))
log = csrf.actions(mark)
some = [r for r in log if r.id in ("1", "5")]
# The next read goes on from the unfinished line.
with open(csrf.REQUESTS, "a") as f:
    f.write("\n+9|POST /action/webseed/y HTTP/1.1|Host:www.seed-server.com|Cookie:Elgg=later\n")
later = [r.id for r in csrf.actions(mark)]
# More than READ_CAP bytes after the mark: the Check fails with the busy hint.
csrf.READ_CAP = 100
try:
    csrf.actions(mark)
    capped = None
except RuntimeError as e:
    capped = str(e) == csrf.BUSY
print(json.dumps({
    "later": later,
    "capped": capped,
    "waited": waited < 1.5,
    "ids": [r.id for r in log],
    "hosts": [r.host for r in log],
    "all": [csrf.acted(log, "mine"), csrf.acted(log, "theirs"), csrf.others(log, {"mine"}), csrf.anonymous(log)],
    "some": [csrf.acted(some, "mine"), csrf.others(some, {"mine"}), csrf.anonymous(some)],
}))
`;
    const r = await run(m.vm, "python3 -I -; s=$?; rm -f /tmp/webseed-requests.log; exit $s", { input: script });
    assert.equal(r.exitCode, 0, r.stderr);
    assert.deepEqual(JSON.parse(r.stdout), {
      // The action that never ended does not count, and the Check does not wait for it.
      waited: true,
      // The cut line counts (7). Not 3 (a page, not an action), nor yet 8 (its line not yet ended).
      ids: ["7", "1", "2", "4", "5", "6"],
      hosts: ["www.seed-server.com", "www.seed-server.com", "www.seed-server.com", "www.seed-server.com", "www.attacker32.com", "www.seed-server.com"],
      later: ["7", "1", "2", "4", "5", "6", "8", "9"],
      capped: true,
      all: [true, true, true, true],
      some: [true, false, false],
    });
  });

  test("Checks 02 and 03 say when Elgg got an action with no session cookie, or the page is missing", async () => {
    await page("addfriend.html", probe('crossorigin="anonymous"'));
    try {
      assert.equal(await check("02", "with a page whose request carries no cookie"), `${NOT_FRIEND}\n${NO_COOKIE}`);
      assert.match(await sh(m.vm, `tail -n 3 ${LOG}`), /\t302\t-\t-\tGET \/action\/webseed\/probe HTTP\/1\.1$/m);
      await seed("rm ~/lab/attacker/addfriend.html ~/lab/attacker/editprofile.html");
      for (const [id, name] of [["02", "addfriend.html"], ["03", "editprofile.html"]]) {
        const r = await runCheck(m, id);
        assert.equal(r.passed, false);
        assert.equal(
          r.hint,
          `The attacker's site answers ${ATTACKER}/${name} with HTTP status 404, not 200.\nIt serves the files in /home/seed/lab/attacker: put ${name} there, readable by everyone.`,
        );
        assert.ok(r.ms < 5_000 * SLACK, `check ${id} without its page took ${Math.round(r.ms)} ms`);
      }
    } finally {
      await skeletons();
    }
  });

  test("Check 04 puts Alice's display name back, and fails for a countermeasure that also turns down Elgg's own forms, or does not check the token", async () => {
    await sql("UPDATE elgg_metadata SET value = 'Alice \\\\ O''Neil \"x\"' WHERE entity_guid = @alice AND name = 'name'");
    assert.equal(await check("04", "with Alice renamed"), STILL_OFF);
    assert.equal(await sql("SELECT value FROM elgg_metadata WHERE entity_guid = @alice AND name = 'name'"), "Alice \\\\ O'Neil \"x\"\n");
    await sql("UPDATE elgg_metadata SET value = 'Alice' WHERE entity_guid = @alice AND name = 'name'");
    await sh(m.vm, `cp ${CSRF_PHP} /tmp/Csrf.php`);
    const validate = async (line: string) => {
      await sh(m.vm, `cp /tmp/Csrf.php ${CSRF_PHP} && sed -i 's|^\\t\\treturn; // Added for SEED Labs.*$|\\t\\t${line}|' ${CSRF_PHP} && grep -c 'webseed test' ${CSRF_PHP} && sleep 2.5`);
    };
    try {
      // Every action turned down, even Elgg's login form.
      await validate("throw new CsrfException(\"webseed test\");");
      assert.equal(
        await check("04", "with every action turned down"),
        "Elgg did not log Alice in through its login form (password seedalice), which sends the form's tokens, so the Check cannot test her profile.\nElgg must still take requests that carry the right tokens.\nIf you changed Elgg's files, look for PHP errors: sudo tail /var/log/apache2/error.log",
      );
      // Every action with a guid turned down, tokens or not.
      await validate("if (\\$request->getParam(\"guid\") !== null) { throw new CsrfException(\"webseed test\"); }");
      assert.equal(
        await check("04", "with profile edits turned down"),
        "Elgg turned down a change to Alice's profile sent with her own valid __elgg_token and __elgg_ts too, so the site no longer works for her.\nTurn the countermeasure on so that Elgg still takes requests that carry the right tokens.",
      );
      // The tokens wanted, but not checked.
      await validate("if (!\\$request->getParam(\"__elgg_token\") or !\\$request->getParam(\"__elgg_ts\")) { throw new CsrfException(\"webseed test\"); } return;");
      assert.equal(
        await check("04", "with the tokens wanted but not checked"),
        "Elgg accepted a change to Alice's profile sent with a made-up __elgg_token (and her own __elgg_ts), so its countermeasure does not check the secret token.\nPHP uses a changed file within two seconds: if you have just changed one, run the Check again.",
      );
    } finally {
      await sh(m.vm, `cp /tmp/Csrf.php ${CSRF_PHP} && sleep 2.5`);
    }
    assert.equal(await sql("SELECT value FROM elgg_metadata WHERE entity_guid = @alice AND name = 'name'"), "Alice\n");
    assert.equal(await check("04", "with SEED's Csrf.php back"), STILL_OFF);
  });

  test("loading ~/lab/elgg.sql again, as the introduction says, gives back SEED's clean database", async () => {
    await sql("INSERT INTO elgg_entity_relationships (guid_one, relationship, guid_two, time_created) VALUES (@alice, 'friend', @samy, UNIX_TIMESTAMP())");
    await sql("INSERT INTO elgg_annotations (entity_guid, name, value, value_type, owner_guid, access_id, time_created) VALUES (@samy, 'profile:location', 'kept?', 'text', @samy, 2, UNIX_TIMESTAMP())");
    await seed("mysql -u root -pdees elgg_seed < ~/lab/elgg.sql");
    assert.equal(await sql("SELECT (SELECT count(*) FROM elgg_annotations) + (SELECT count(*) FROM elgg_entity_relationships WHERE relationship = 'friend')"), "0\n");
    assert.match(await seed(`${elggLogin("samy", "seedsamy")}curl -s -b "$j" -c "$j" "$U/profile/samy"`), /"username":"samy"/);
    assert.equal(await check("02", "after the database was loaded again"), NOT_FRIEND);
  });

  test("setup.sh again keeps the services and the student's edits", async () => {
    await sh(m.vm, `echo '// edited' >> ${CSRF_PHP} && echo '<?php // edited ?>' >> /var/www/defense/index.php`);
    await seed("echo '<!-- edited -->' >> ~/lab/attacker/addfriend.html");
    const pids = (await sh(m.vm, "cat /run/seed/apache2.pid /run/seed/mariadb.pid")).trim();
    const r = await run(m.vm, `bash /opt/seed/lab/setup.sh && grep -c edited ${CSRF_PHP} /var/www/defense/index.php /home/seed/lab/attacker/addfriend.html && cat /run/seed/apache2.pid /run/seed/mariadb.pid`, { timeoutMs: 120_000 });
    assert.equal(r.exitCode, 0, r.stdout + r.stderr);
    assert.equal(r.stdout, `${CSRF_PHP}:1\n/var/www/defense/index.php:1\n/home/seed/lab/attacker/addfriend.html:1\n${pids}\n`);
    assert.match(await seed(`curl -s -m 20 ${URL}/profile/samy`), /<title>Samy : Elgg For SEED Labs<\/title>/);
    assert.match(await seed(`curl -s -m 10 ${ATTACKER}/addfriend.html`), /<!-- edited -->/);
  });

  test("a restart on the same data disk keeps the database and the edits, and the services come back", async () => {
    await sql("UPDATE elgg_metadata SET value = 'Charlie Kept' WHERE value = 'Charlie' AND name = 'name'");
    await m.close();
    m = await startLab(await loadLab(join(LABS_DIR, "csrf")), { dataDisk: data, browser: false });
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
    console.log(`setup after a restart ${Math.round(m.setup.ms)} ms`);
    assert.equal(await sh(m.vm, `grep -c edited ${CSRF_PHP} /var/www/defense/index.php /home/seed/lab/attacker/addfriend.html`), `${CSRF_PHP}:1\n/var/www/defense/index.php:1\n/home/seed/lab/attacker/addfriend.html:1\n`);
    assert.match(await seed(`curl -s -m 20 ${URL}/members`), /Charlie Kept/);
    assert.match(await seed(`curl -s -m 10 ${ATTACKER}/addfriend.html`), /<!-- edited -->/);
    assert.match(await seed("curl -s -m 10 -D - -o /dev/null http://www.example32.com/"), /cookie-strict=cccccc; SameSite=Strict/);
  });
});
