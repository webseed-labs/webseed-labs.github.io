import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { BUDGET, SLACK } from "../../src/budgets.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { startLab, runCheck, type LabVm } from "../../src/vm/lab.ts";
import { TOUCHED, withPatchedVictim, withTabsInFront } from "./victim-front.ts";

const DEFENDER = "http://www.cjlab.com";
const ATTACKER = "http://www.cjlab-attacker.com";
const FRAMING = `${ATTACKER}/webseed-check/frame.html`;
const FILES = ["attacker/attacker.css", "attacker/attacker.html", "attacker/hacked.html", "defender/defender.css", "defender/index.html"];
const ALL = ["02", "03", "04", "05"];
const SITES = "/etc/apache2/sites-available";
/** Every Check plays a victim in Firefox (spec 10, Plan 4 decision 6). */
const BUDGET_MS = BUDGET.victimCheckMs;
const NO_FRAME = `The attacker's page, ${ATTACKER}/, does not show the defender's page (${DEFENDER}/) in a frame.`;
const STAYED = `A page that frames the defender's page (${FRAMING}, the Check's own, on the attacker's site) kept it in its frame: the defender's page, loaded in the frame, did not take the top window to itself.`;
const KEEP = "Task 4 asks you to defeat the defender's frame buster of Task 3 from the attacker's page: keep the frame buster in the defender's page.";
const APACHE = "Apache reads its configuration when it starts: after you change it, run sudo apache2ctl graceful (sudo apache2ctl configtest shows what is wrong with it).";
const NO_HEADERS = `The defender's site (${DEFENDER}/) sends no X-Frame-Options header.\nThe defender's site sends no Content-Security-Policy header.\n${APACHE}`;
const BROKEN = `When the lab last started, Apache could not read your edited apache_defender.conf: WebSeed put SEED's file back and kept yours as ${SITES}/apache_defender.conf.broken.`;

describe("Clickjacking Attack lab", { timeout: 1_800_000 * SLACK }, () => {
  let m: LabVm;
  let dir: string;
  let data: string;
  const check = async (id: string, why: string) => {
    const r = await runCheck(m, id);
    console.log(`check ${id} ${why}: ${r.passed ? "passed" : "failed"} in ${Math.round(r.ms)} ms`);
    assert.equal(r.passed, false, `check ${id} ${why}: ${r.hint}`);
    assert.ok(r.hint.length > 0 && r.hint.split("\n").length <= 20, `check ${id} hint ${why}`);
    assert.ok(r.ms < (BUDGET_MS + 2_000) * SLACK, `check ${id} took ${Math.round(r.ms)} ms`);
    return r.hint;
  };
  const seed = (cmd: string) => sh(m.vm, cmd, { user: "seed", timeoutMs: 120_000 });
  /** Writes ~/lab/attacker/NAME as seed (the student's page). */
  const page = (name: string, html: string) => sh(m.vm, `cat > /home/seed/lab/attacker/${name}`, { user: "seed", input: html });
  /** Puts SEED's own pages back in ~/lab. */
  const seedPages = () => seed("cp /opt/seed/lab/files/attacker/* ~/lab/attacker/ && cp /opt/seed/lab/files/defender/* ~/lab/defender/");

  before(async () => {
    dir = await mkdtemp(join(tmpdir(), "webseed-clickjacking-"));
    data = join(dir, "data.img");
    m = await startLab(await loadLab(join(LABS_DIR, "clickjacking")), { dataDisk: data });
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

  test("SEED's pages are in ~/lab, and the two sites serve those folders, by name and by address", async () => {
    assert.equal(await seed("cd ~/lab && find . -type f | sed 's|^\\./||' | sort"), FILES.join("\n") + "\n");
    assert.equal(await seed("cd ~/lab && for f in */*; do cmp $f /opt/seed/lab/files/$f; done && echo same"), "same\n");
    const served: [string, string][] = [
      [`${DEFENDER}/`, "defender/index.html"],
      [`${DEFENDER}/index.html`, "defender/index.html"],
      [`${DEFENDER}/defender.css`, "defender/defender.css"],
      ["http://10.9.0.5/", "defender/index.html"],
      [`${ATTACKER}/`, "attacker/attacker.html"],
      [`${ATTACKER}/attacker.css`, "attacker/attacker.css"],
      [`${ATTACKER}/hacked.html`, "attacker/hacked.html"],
      ["http://10.9.0.105/", "attacker/attacker.html"],
    ];
    for (const [url, file] of served) assert.equal(await seed(`curl -s -m 10 ${url} | cmp - ~/lab/${file} && echo same`), "same\n", url);
    // A page the student adds is served at once.
    await page("new.html", "<p>new page</p>\n");
    assert.equal(await seed(`curl -s -m 10 ${ATTACKER}/new.html`), "<p>new page</p>\n");
    await seed("rm ~/lab/attacker/new.html");
    assert.match(await seed(`curl -s -m 10 -o /dev/null -w '%{http_code}' ${ATTACKER}/new.html`), /^404$/);
    const hosts: [string, string][] = [["10.9.0.5", "www.cjlab.com"], ["10.9.0.105", "www.cjlab-attacker.com"]];
    for (const [addr, name] of hosts) assert.match(await seed(`getent hosts ${name}`), new RegExp(`^${addr.replaceAll(".", "\\.")}\\s+${name.replaceAll(".", "\\.")}\\n$`));
    const addrs = await sh(m.vm, "ip -4 addr show seed0");
    for (const a of ["10.9.0.5", "10.9.0.105"]) assert.match(addrs, new RegExp(`inet ${a.replaceAll(".", "\\.")}/24`));
    for (const f of ["apache_defender.conf", "apache_attacker.conf"]) await sh(m.vm, `cmp /opt/seed/lab/lib/${f} ${SITES}/${f}`);
    // SEED's defender site, with its placeholder headers still commented out.
    assert.match(await sh(m.vm, `cat ${SITES}/apache_defender.conf`), /^#    Header set <Header-name> "<value>";$/m);
  });

  test("the defender sends no framing headers on a fresh lab, and its page links SEED's web fonts, which fail at once offline", async () => {
    const head = await seed(`curl -s -m 10 -D - -o /dev/null ${DEFENDER}/`);
    assert.match(head, /^HTTP\/1\.1 200 OK\r$/m);
    assert.doesNotMatch(head, /^(x-frame-options|content-security-policy):/im);
    assert.match(await seed("cat ~/lab/defender/index.html"), /https:\/\/fonts\.googleapis\.com/);
    // The machine has no Internet: a name lookup fails at once, so the links cost no waiting.
    const t0 = Date.now();
    const r = await run(m.vm, "getent hosts fonts.googleapis.com stackpath.bootstrapcdn.com", { user: "seed" });
    assert.equal(r.exitCode, 2);
    assert.ok(Date.now() - t0 < 2_000 * SLACK, `the lookups took ${Date.now() - t0} ms`);
  });

  test("Firefox opens the defender's page, lets a frame bust out as SEED's Firefox did, keeps a zoom to its tab, and runs without site isolation", async () => {
    const prefs = await sh(m.vm, "cat /home/seed/.mozilla/webseed/user.js");
    assert.match(prefs, /^user_pref\("browser\.startup\.homepage", "http:\/\/www\.cjlab\.com\/"\);$/m);
    assert.match(prefs, /^user_pref\("dom\.security\.framebusting_intervention\.enabled", false\);$/m);
    assert.match(prefs, /^user_pref\("browser\.zoom\.siteSpecific", false\);$/m);
    // Without Fission, a click that a Check makes goes into a frame of another site, as a user's does; Firefox's processes say which.
    assert.match(prefs, /^user_pref\("fission\.autostart", false\);$/m);
    const names = await sh(m.vm, "ps -eo comm");
    assert.match(names, /^Web Content$/m);
    assert.doesNotMatch(names, /^Isolated Web Co$/m);
  });

  test("every Check fails on a fresh lab, with a hint", async () => {
    const hints: Record<string, string> = {};
    for (const id of ALL) hints[id] = await check(id, "on a fresh lab");
    assert.equal(hints["02"], NO_FRAME);
    assert.equal(hints["03"], STAYED);
    assert.equal(hints["04"], `${STAYED}\n${KEEP}\n${NO_FRAME}`);
    assert.equal(hints["05"], NO_HEADERS);
  });

  test("a Check whose victim's tab comes to the front says so", async () => {
    assert.equal(await withTabsInFront(m.vm, () => check("03", "with its tab in front")), TOUCHED);
  });

  test("Check 03 counts only a move to the defender's page that the defender's page made, not one from the browser itself", async () => {
    // SEED's defender page (no frame buster yet); the victim's tab is sent to it from outside the page, as an
    // address dropped on the tab would be: a navigation with no Referer.
    const elsewhere = `The victim's tab went to the defender's page (${DEFENDER}/), but not from the defender's page in the frame of ${FRAMING}: Firefox's request for it did not come from a page of the defender's site. Only the defender's own frame buster counts.`;
    const patch = `
_goto = Tab.goto


def _goto_then_defender(self, url, wait="complete"):
    _goto(self, url, wait)
    if url.endswith("/webseed-check/frame.html"):
        self._v._call("browsingContext.navigate", {"context": self._ctx, "url": "${DEFENDER}/", "wait": "complete"}, "navigate")


Tab.goto = _goto_then_defender
`;
    assert.equal(await withPatchedVictim(m.vm, patch, () => check("03", "with its tab sent to the defender's page from outside")), elsewhere);
  });

  test("the student's folders are served as files: no symbolic links, PHP or .htaccess, and the Checks' page is root's", async () => {
    const secret = randomBytes(16).toString("hex");
    await sh(m.vm, `install -d -m 700 /var/lib/seed-test && install -m 600 /dev/null /var/lib/seed-test/secret && echo ${secret} > /var/lib/seed-test/secret`);
    const php = '<?php echo @file_get_contents("/var/lib/seed-test/secret"); foreach (glob("/proc/self/fd/*") as $f) echo @file_get_contents($f);\n';
    try {
      for (const [folder, url] of [["attacker", ATTACKER], ["defender", DEFENDER]]) {
        await sh(m.vm, `cat > /home/seed/lab/${folder}/read.php`, { user: "seed", input: php });
        await seed(`cd ~/lab/${folder} && for n in $(seq 0 20); do ln -s /proc/self/fd/$n fd$n; done && ln -s /var/lib/seed-test/secret link && mkdir sub && printf 'Options +Indexes +FollowSymLinks\\n' > .htaccess`);
        const got = await seed(`for f in $(seq -f fd%g 0 20) link sub/ read.php; do curl -s -m 2 -w ' %{http_code}\\n' ${url}/$f; done`);
        assert.ok(!got.includes(secret), `the ${folder}'s site gave out the secret`);
        // No link is followed, no folder is listed (not even with an .htaccess), and PHP does not run: the page comes back as it is.
        assert.equal((got.match(/ 403$/gm) ?? []).length, 23, folder);
        assert.equal(await seed(`curl -s -m 2 ${url}/read.php`), php, folder);
        await seed(`cd ~/lab/${folder} && rm -rf fd* link sub .htaccess read.php`);
      }
      // The Checks' framing page: root's, in a folder of root's, and a file of the student's at its path does not replace it.
      assert.equal(await sh(m.vm, "stat -c '%U %a' /var/www/clickjacking-check /var/www/clickjacking-check/frame.html"), "root 755\nroot 644\n");
      assert.equal(await seed(`curl -s -m 10 ${FRAMING} | cmp - /opt/seed/lab/lib/check/frame.html && echo same`), "same\n");
      await seed("mkdir ~/lab/attacker/webseed-check && echo mine > ~/lab/attacker/webseed-check/frame.html");
      assert.equal(await seed(`curl -s -m 10 ${FRAMING} | cmp - /opt/seed/lab/lib/check/frame.html && echo same`), "same\n");
      const r = await run(m.vm, "echo x >> /var/www/clickjacking-check/frame.html; rm -f /var/www/clickjacking-check/frame.html; touch /var/www/clickjacking-check/x", { user: "seed" });
      assert.match(r.stderr, /Permission denied[\s\S]*Permission denied[\s\S]*Permission denied/);
    } finally {
      await sh(m.vm, "rm -rf /var/lib/seed-test /home/seed/lab/attacker/webseed-check");
      await seed("cd ~/lab && rm -rf */fd* */link */sub */.htaccess */read.php");
    }
  });

  test("setup.sh changes nothing through a folder replaced by a symbolic link, and Apache serves no site through one", async () => {
    // Root's folders: one only root may read, one anyone may read, and a ~/lab of root's.
    await sh(m.vm, "install -d -m 711 /var/lib/seed-test && install -d -m 750 /var/lib/seed-test/closed /var/lib/seed-test/lab && install -d -m 755 /var/lib/seed-test/open /var/lib/seed-test/lab/defender && for f in closed/index.html open/attacker.html lab/defender/index.html; do echo root-page > /var/lib/seed-test/$f; chmod 644 /var/lib/seed-test/$f; done");
    const modes = "stat -c '%a %n' /var/lib/seed-test/closed /var/lib/seed-test/lab";
    const before = await sh(m.vm, modes);
    const setup = async () => {
      const r = await run(m.vm, "bash /opt/seed/lab/setup.sh", { timeoutMs: 120_000 });
      assert.equal(r.exitCode, 0, r.stdout + r.stderr);
    };
    try {
      await seed("mv ~/lab/defender ~/lab/defender.real && ln -s /var/lib/seed-test/closed ~/lab/defender && mv ~/lab/attacker ~/lab/attacker.real && ln -s /var/lib/seed-test/open ~/lab/attacker");
      await setup();
      assert.equal(await sh(m.vm, modes), before);
      for (const url of [DEFENDER, ATTACKER]) assert.equal(await seed(`curl -s -m 10 -o /dev/null -w '%{http_code}' ${url}/`), "403", url);
      assert.doesNotMatch(await seed(`curl -s -m 10 ${ATTACKER}/attacker.html`), /root-page/);
      await seed("rm ~/lab/defender ~/lab/attacker && mv ~/lab/defender.real ~/lab/defender && mv ~/lab/attacker.real ~/lab/attacker");
      // ~/lab itself a link.
      await seed("mv ~/lab ~/lab.real && ln -s /var/lib/seed-test/lab ~/lab");
      await setup();
      assert.equal(await sh(m.vm, modes), before);
      assert.equal(await seed(`curl -s -m 10 -o /dev/null -w '%{http_code}' ${DEFENDER}/`), "403");
    } finally {
      await seed("cd ~ && for d in defender attacker; do if [ -L lab/$d ]; then rm lab/$d && mv lab/$d.real lab/$d; fi; done; if [ -L lab ]; then rm lab && mv lab.real lab; fi");
      await sh(m.vm, "rm -rf /var/lib/seed-test");
    }
    assert.equal(await seed(`curl -s -m 10 ${DEFENDER}/ | cmp - ~/lab/defender/index.html && echo same`), "same\n");
  });

  test("Check 02 fails for attacker pages that leave by themselves, that frame the defender with its button out of sight, or that do not frame it", async () => {
    try {
      // A page that goes to the hacked page by itself, at once or after a while.
      await page("attacker.html", '<!DOCTYPE html>\n<html><body><script>location.href = "hacked.html";</script></body></html>\n');
      assert.equal(
        await check("02", "with a page that leaves at once"),
        `The attacker's page, ${ATTACKER}/, left by itself before anyone clicked: the victim's tab went to ${ATTACKER}/hacked.html. The victim must stay on the attacker's page until the click.`,
      );
      await page("attacker.html", '<!DOCTYPE html>\n<html><body><script>onload = () => setTimeout(() => { location.href = "hacked.html"; }, 500);</script></body></html>\n');
      assert.match(await check("02", "with a page that leaves after half a second"), /left by itself before anyone clicked/);
      // A page that frames the defender as an iframe does by default, and sends any click to the hacked page.
      await page(
        "attacker.html",
        `<!DOCTYPE html>\n<html><body><iframe src="${DEFENDER}/"></iframe><script>document.onclick = () => { location.href = "hacked.html"; };</script></body></html>\n`,
      );
      assert.equal(
        await check("02", "with a page whose frame does not show the button where the click goes"),
        "The attacker's page frames the defender's page, but the victim cannot see the defender's Explore Menu button in that frame.",
      );
      // The hacked page itself, and a page that sends any click to it, without a frame.
      await seed("cp ~/lab/attacker/hacked.html ~/lab/attacker/attacker.html");
      assert.equal(await check("02", "with the hacked page as the attacker's page"), NO_FRAME);
      await page("attacker.html", '<!DOCTYPE html>\n<html><body style="height: 100vh" onclick="location.href = \'hacked.html\'"><h1>Alice\'s Cupcakes</h1></body></html>\n');
      assert.equal(await check("02", "with a page that sends any click to the hacked page"), NO_FRAME);
      // No attacker's page at all.
      await seed("rm ~/lab/attacker/attacker.html");
      const r = await runCheck(m, "02");
      assert.equal(r.passed, false);
      assert.equal(
        r.hint,
        `The attacker's site answers ${ATTACKER}/ with HTTP status 403, not 200.\nIt serves the files in /home/seed/lab/attacker: keep SEED's pages there, readable by everyone.`,
      );
      assert.ok(r.ms < 5_000 * SLACK, `check 02 without a page took ${Math.round(r.ms)} ms`);
    } finally {
      await seedPages();
    }
  });

  test("Check 05 wants the defender's page itself, not only its headers", async () => {
    await seed("mv ~/lab/defender/index.html ~/lab/defender/away.html");
    try {
      const r = await runCheck(m, "05");
      assert.equal(r.passed, false);
      assert.equal(r.hint, `The defender's site answers ${DEFENDER}/ with HTTP status 403.\nTask 5 asks you to change only the headers the site sends with its page.`);
      assert.ok(r.ms < 5_000 * SLACK, `check 05 took ${Math.round(r.ms)} ms`);
      // Check 03 too says first that the page is gone.
      assert.equal(
        await check("03", "without the defender's page"),
        `The defender's site answers ${DEFENDER}/ with HTTP status 403, not 200.\nIt serves the files in /home/seed/lab/defender: keep SEED's pages there, readable by everyone.`,
      );
    } finally {
      await seed("mv ~/lab/defender/away.html ~/lab/defender/index.html");
    }
    assert.equal(await check("05", "with the page back"), NO_HEADERS);
  });

  test("Check 05 reads header values as Firefox does, and the Checks read PNG pictures with all five row filters", async () => {
    const script = String.raw`import json, struct, sys, zlib
sys.path.insert(0, "/opt/seed/lab/lib")
import clickjacking as cj
d = lambda **h: cj.frame_headers({k.replace("_", "-"): v for k, v in h.items()})
print(json.dumps([
    d(x_frame_options=["DENY"], content_security_policy=["              frame-ancestors 'none';            "]),
    d(x_frame_options=["deny"], content_security_policy=["default-src 'self'; FRAME-ANCESTORS 'NONE'"]),
    d(x_frame_options=["DENY, SAMEORIGIN"], content_security_policy=["frame-ancestors 'none' 'self'"]),
    d(x_frame_options=["DENY"], content_security_policy=["default-src 'none'"]),
    d(x_frame_options=["DENY"], content_security_policy=["frame-ancestors 'self'; frame-ancestors 'none'"]),
]))
# A picture written with each of PNG's five row filters, as RGBA and as RGB, read back.
import random
random.seed(7)
w, h = 7, 10
for bpp, ctype in ((4, 6), (3, 2)):
    rows = [bytes(random.randrange(256) for _ in range(w * bpp)) for _ in range(h)]
    def paeth(a, b, c):
        p = a + b - c
        pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
        return a if pa <= pb and pa <= pc else b if pb <= pc else c
    raw, prev = b"", bytes(w * bpp)
    for y, row in enumerate(rows):
        f = y % 5
        left = lambda x: row[x - bpp] if x >= bpp else 0
        up_left = lambda x: prev[x - bpp] if x >= bpp else 0
        pred = [0, left, lambda x: prev[x], lambda x: (left(x) + prev[x]) // 2, lambda x: paeth(left(x), prev[x], up_left(x))][f]
        raw += bytes([f]) + bytes((row[x] - (pred(x) if f else 0)) & 255 for x in range(w * bpp))
        prev = row
    chunk = lambda t, b: struct.pack(">I", len(b)) + t + b + struct.pack(">I", zlib.crc32(t + b))
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, ctype, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")
    got = cj.rgb(png)
    want = [bytes(b for i, b in enumerate(r) if bpp == 3 or i % 4 != 3) for r in rows]
    print(got[:2] == (w, h) and got[2] == want, cj.differing(got, got), cj.differing(got, (w, h, [bytes((b + 128) & 255 for b in r) for r in want])))
`;
    const r = await run(m.vm, "python3 -I -", { input: script });
    assert.equal(r.exitCode, 0, r.stderr);
    const lines = r.stdout.trim().split("\n");
    assert.deepEqual(JSON.parse(lines[0]), [
      [],
      [],
      ["The defender's site sends X-Frame-Options: DENY, SAMEORIGIN, not DENY.", "The defender's Content-Security-Policy says frame-ancestors 'none' 'self', not 'none'."],
      ["The defender's Content-Security-Policy (default-src 'none') has no frame-ancestors directive."],
      ["The defender's Content-Security-Policy says frame-ancestors 'self', not 'none'."],
    ]);
    assert.deepEqual(lines.slice(1), ["True 0.0 1.0", "True 0.0 1.0"]);
  });

  test("a WebDriver BiDi error that a Check turns into a hint is logged whole, in a file only root can read", async () => {
    const script = `import json, sys
sys.path.insert(0, "/opt/seed/lab/lib")
import clickjacking as cj
from victim import VictimError
class Firefox:
    def _commands(self, commands):
        return [{"type": "success", "id": 1, "result": {}},
                {"type": "error", "id": 2, "error": "unknown error", "message": "x" * 300 + " the end", "stacktrace": "chrome://remote/content/webdriver-bidi/modules/root/browsingContext.sys.mjs:42"}]
try:
    cj.together(Firefox(), [("one", {}), ("two", {})], "The hint.")
except VictimError as e:
    print(json.dumps(str(e)))
`;
    await sh(m.vm, "rm -f /var/log/seed/clickjacking-check.log");
    const r = await run(m.vm, "python3 -I -", { input: script });
    assert.equal(r.exitCode, 0, r.stderr);
    assert.equal(JSON.parse(r.stdout), `The hint.\nDetails: unknown error: ${"x".repeat(150)}`);
    assert.equal(await sh(m.vm, "stat -c '%U %a' /var/log/seed/clickjacking-check.log"), "root 600\n");
    assert.match(await sh(m.vm, "cat /var/log/seed/clickjacking-check.log"), /^\S+ \{.*"message": "x{300} the end".*browsingContext\.sys\.mjs:42.*\}\n$/);
    assert.notEqual((await run(m.vm, "cat /var/log/seed/clickjacking-check.log", { user: "seed" })).exitCode, 0);
  });

  test("setup.sh again keeps the student's edits, including the defender's site configuration", async () => {
    await sh(m.vm, `echo '# edited' >> ${SITES}/apache_defender.conf`);
    await seed("echo '<!-- edited -->' >> ~/lab/attacker/attacker.html && echo '<!-- edited -->' >> ~/lab/defender/index.html");
    const pid = (await sh(m.vm, "cat /run/seed/apache2.pid")).trim();
    const r = await run(m.vm, `bash /opt/seed/lab/setup.sh && grep -c edited ${SITES}/apache_defender.conf /home/seed/lab/attacker/attacker.html /home/seed/lab/defender/index.html && cat /run/seed/apache2.pid`, { timeoutMs: 120_000 });
    assert.equal(r.exitCode, 0, r.stdout + r.stderr);
    assert.equal(r.stdout, `${SITES}/apache_defender.conf:1\n/home/seed/lab/attacker/attacker.html:1\n/home/seed/lab/defender/index.html:1\n${pid}\n`);
    assert.equal(await seed("grep -c 'www\\.cjlab' /etc/hosts"), "2\n");
    assert.match(await seed(`curl -s -m 10 ${DEFENDER}/`), /<!-- edited -->/);
    // An edit Apache cannot read (SEED's own placeholder line, uncommented, and a misspelled directive): setup keeps it aside, puts SEED's
    // file back, says so, and the sites answer.
    await sh(m.vm, `sed -i 's/^#    Header set <Header-name>/    Header set <Header-name>/; s|^\\(\\s*DocumentRoot.*\\)$|\\1\\n    Bad\\\\Name on|' ${SITES}/apache_defender.conf`);
    assert.match(await sh(m.vm, `cat ${SITES}/apache_defender.conf`), /^    Bad\\Name on$/m);
    assert.notEqual((await run(m.vm, "apache2ctl configtest")).exitCode, 0);
    const b = await run(m.vm, "bash /opt/seed/lab/setup.sh", { timeoutMs: 120_000 });
    assert.equal(b.exitCode, 0, b.stdout + b.stderr);
    assert.match(b.stdout, /could not read \/etc\/apache2\/sites-available\/apache_defender\.conf .*your copy is \/etc\/apache2\/sites-available\/apache_defender\.conf\.broken/);
    assert.match(await sh(m.vm, `cat ${SITES}/apache_defender.conf.broken`), /^    Header set <Header-name> "<value>";$[\s\S]*^# edited$/m);
    assert.equal(await sh(m.vm, `tail -c $(stat -c %s /opt/seed/lab/lib/apache_defender.conf) ${SITES}/apache_defender.conf | cmp - /opt/seed/lab/lib/apache_defender.conf && echo same`), "same\n");
    assert.match(await sh(m.vm, `head -n 5 ${SITES}/apache_defender.conf`), /^# WebSeed: .*\n[\s\S]*apache_defender\.conf\.broken/);
    // Apache's words, in the note, without its backslashes (one at the end of the line would join the next line to the comment).
    const said = await sh(m.vm, `sed -n 3p ${SITES}/apache_defender.conf`);
    assert.match(said, /^# to this one\. Apache said: AH00526: Syntax error on line \d+ of \S+apache_defender\.conf: Invalid command 'BadName'/);
    assert.doesNotMatch(said, /\\/);
    await sh(m.vm, "apache2ctl configtest");
    assert.match(await seed(`curl -s -m 10 ${DEFENDER}/`), /<!-- edited -->/);
    assert.equal(await check("05", "after setup put SEED's configuration back"), `${NO_HEADERS}\n${BROKEN}`);
  });

  test("a restart on the same data disk keeps the edits, and the sites come back, even after an edit Apache cannot read", async () => {
    // The unreadable edit again, as the student may leave it when the lab stops.
    await sh(m.vm, `cp ${SITES}/apache_defender.conf.broken ${SITES}/apache_defender.conf`);
    await m.close();
    m = await startLab(await loadLab(join(LABS_DIR, "clickjacking")), { dataDisk: data, browser: false });
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
    console.log(`setup after a restart ${Math.round(m.setup.ms)} ms`);
    assert.match(m.setup.stdout, /apache_defender\.conf\.broken/);
    assert.equal(await sh(m.vm, `grep -c edited ${SITES}/apache_defender.conf.broken /home/seed/lab/attacker/attacker.html`), `${SITES}/apache_defender.conf.broken:1\n/home/seed/lab/attacker/attacker.html:1\n`);
    assert.match(await seed(`curl -s -m 10 ${ATTACKER}/`), /<!-- edited -->/);
    assert.match(await seed(`curl -s -m 10 ${DEFENDER}/`), /<title>Alice's Cupcakes<\/title>/);
    assert.match(await seed(`curl -s -m 10 ${FRAMING}`), /<iframe src="http:\/\/www\.cjlab\.com\/"><\/iframe>/);
  });
});
