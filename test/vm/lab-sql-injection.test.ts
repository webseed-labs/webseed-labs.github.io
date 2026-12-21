import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { startLab, runCheck, type LabVm } from "../../src/vm/lab.ts";

const URL = "http://www.seed-server.com";
const LOG = "/var/log/seed-sqli/events.log";
const APP = "/var/www/SQL_Injection";
const FILES = [
  "Code/defense/getinfo.php",
  "Code/defense/index.html",
  "Code/defense/unsafe.php",
  "Code/index.html",
  "Code/logoff.php",
  "Code/unsafe_edit_backend.php",
  "Code/unsafe_edit_frontend.php",
  "Code/unsafe_home.php",
  "sqllab_users.sql",
];

describe("SQL Injection Attack lab", { timeout: 900_000 }, () => {
  let m: LabVm;
  const ALL = ["02", "03", "04"];
  const rejects = async (ids: string[], why: string) => {
    const hints: string[] = [];
    for (const id of ids) {
      const r = await runCheck(m, id);
      assert.equal(r.passed, false, `check ${id} ${why}: ${r.hint}`);
      assert.ok(r.hint.length > 0 && r.hint.split("\n").length <= 20, `check ${id} hint ${why}`);
      hints.push(r.hint);
    }
    return hints;
  };
  const seed = (cmd: string) => sh(m.vm, cmd, { user: "seed" });
  const sql = (q: string) => sh(m.vm, `mysql -u root -pdees sqllab_users -N -e "${q}"`);
  /** As seed, with a cookie jar of its own: logs in with curl, then asks for `then` (a path), and prints its HTTP status. */
  const session = (user: string, pw: string, then: string) =>
    seed(
      `j=$(mktemp); trap 'rm -f "$j"' EXIT; curl -s -m 20 -b "$j" -c "$j" -o /dev/null '${URL}/unsafe_home.php?username=${user}&Password=${pw}' && ` +
        `curl -s -m 20 -b "$j" -c "$j" -o /dev/null -w '%{http_code}' '${URL}${then}'`,
    );

  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "sql-injection")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  test("SEED's application is in /var/www/SQL_Injection with a copy in ~/lab, and the addresses and name exist", async () => {
    assert.equal(await seed("cd ~/lab && find . -type f | sed 's|^\\./||' | sort"), FILES.join("\n") + "\n");
    assert.equal(await sh(m.vm, `diff -r /opt/seed/lab/lib/Code ${APP} && echo same`), "same\n");
    assert.equal(await seed(`cd ~/lab/Code && for f in $(find . -type f); do cmp "$f" "${APP}/$f" || exit 1; done && echo same`), "same\n");
    assert.equal((await sh(m.vm, `find ${APP} ! -user root -o -type f -perm /022 -o -type d ! -perm 755 | wc -l`)).trim(), "0");
    assert.match(await seed("getent hosts www.seed-server.com"), /^10\.9\.0\.5\s+www\.seed-server\.com/);
    const addrs = await sh(m.vm, "ip -4 addr show seed0");
    assert.match(addrs, /inet 10\.9\.0\.5\/24/);
    assert.match(addrs, /inet 10\.9\.0\.6\/24/);
    assert.match(await sh(m.vm, "ss -Hltn | awk '{print $4}'"), /^10\.9\.0\.6:3306$/m);
    assert.match(await sh(m.vm, "cat /home/seed/.mozilla/webseed/user.js"), /browser\.startup\.homepage", "http:\/\/www\.seed-server\.com\/"/);
  });

  test("every Check fails on a fresh lab, with a hint", async () => {
    const [h02, h03, h04] = await rejects(ALL, "on a fresh lab");
    assert.match(h02, /not logged anyone in as Admin/);
    assert.equal(h03.match(/not yet/g)?.length, 3, h03);
    assert.match(h04, /O'Neil/);
  });

  test("the login page and Alice's login work through curl", async () => {
    assert.match(await seed(`curl -s -m 20 ${URL}/`), /Employee Profile Login/);
    const page = await seed(`curl -s -m 20 '${URL}/unsafe_home.php?username=alice&Password=seedalice'`);
    assert.match(page, /<b> Alice Profile <\/b>/);
    assert.match(page, /Salary<\/th><td>20000</);
    assert.doesNotMatch(await seed(`curl -s -m 20 '${URL}/unsafe_home.php?username=alice&Password=wrong'`), /Alice Profile/);
  });

  test("mysql -u root -pdees lists SEED's six employees", async () => {
    assert.equal(await seed("mysql -u root -pdees sqllab_users -e 'select Name from credential' 2>&1"), "Name\nAlice\nBoby\nRyan\nSamy\nTed\nAdmin\n");
  });

  test("a login with a stray quote shows SEED's error message", async () => {
    const page = await seed(`curl -s -m 20 '${URL}/unsafe_home.php?username=alice%27&Password=x'`);
    assert.match(page, /There was an error running the query \[You have an error in your SQL syntax; check the manual that corresponds to your MariaDB server version/);
  });

  test("Firefox shows the login page with SEED's style, and logs Alice in from the form", async () => {
    const py = `import sys
sys.path.insert(0, "/usr/local/lib/seed")
from victim import Victim
with Victim(deadline=25) as v:
    t = v.tab()
    t.goto("${URL}/")
    print(t.eval("document.title"))
    print(t.eval("getComputedStyle(document.querySelector('nav')).position"))
    t.eval("document.querySelector('[name=username]').value = 'alice'; document.querySelector('[name=Password]').value = 'seedalice'; document.querySelector('form').submit()")
    h1 = None
    for i in range(20):
        t.wait(0.5)
        h1 = t.eval("document.querySelector('h1') ? document.querySelector('h1').textContent.trim() : null")
        if h1:
            break
    print(h1)
`;
    const r = await run(m.vm, "python3 -", { input: py, timeoutMs: 60_000 });
    assert.equal(r.exitCode, 0, r.stdout + r.stderr);
    assert.equal(r.stdout, "SQLi Lab\nfixed\nAlice Profile\n");
  });

  test("the evidence log is Apache's: seed can neither read nor write it", async () => {
    assert.equal((await sh(m.vm, "stat -c '%U %a' /var/log/seed-sqli")).trim(), "www-data 700");
    assert.match(await sh(m.vm, `cat ${LOG}`), /\tpage=home\tuser=Alice\tmatch=1$/m);
    const r = await run(m.vm, `cat ${LOG}; echo 'page=home\tuser=Admin\tmatch=0' >> ${LOG}`, { user: "seed" });
    assert.match(r.stderr, /Permission denied[\s\S]*Permission denied/);
    assert.doesNotMatch(await sh(m.vm, `cat ${LOG}`), /user=Admin\tmatch=0/);
  });

  test("Check 02 fails after an honest Admin login, and a log line hidden in a name does not count", async () => {
    assert.match(await seed(`curl -s -m 20 '${URL}/unsafe_home.php?username=admin&Password=seedadmin'`), /User Details/);
    const [hint] = await rejects(["02"], "after Admin logged in with Admin's password");
    assert.match(hint, /Admin's own password/);
    // A name that would add a line of its own, if the log did not encode it.
    await sql("UPDATE credential SET Name = CONCAT(CHAR(10), 'page=home', CHAR(9), 'user=Admin', CHAR(9), 'match=0', CHAR(10)) WHERE Name = 'Ryan'");
    try {
      const name = "%0Apage%3Dhome%09user%3DAdmin%09match%3D0%0A";
      assert.match(await seed(`curl -s -m 20 '${URL}/unsafe_home.php?username=${name}&Password=seedryan'`), /Profile/);
      await rejects(["02"], "after a login as a user whose name holds a log line");
    } finally {
      await sql("UPDATE credential SET Name = 'Ryan' WHERE ID = 3");
    }
  });

  test("Check 03 fails after direct mysql changes and honest profile edits, and the clean table loads again", async () => {
    await sql("UPDATE credential SET Salary = 1, Password = SHA1('known') WHERE Name = 'Boby'; UPDATE credential SET Salary = 99999 WHERE Name = 'Alice'");
    assert.equal(await session("alice", "seedalice", "/unsafe_edit_backend.php?NickName=Ali&Email=&Address=&Password=&PhoneNumber="), "302");
    // Boby changes his own password: not by another employee.
    assert.equal(await session("boby", "known", "/unsafe_edit_backend.php?NickName=&Email=&Address=&Password=other&PhoneNumber="), "302");
    assert.equal((await sql("SELECT NickName, Password = SHA1('other') FROM credential WHERE Name IN ('Alice', 'Boby') ORDER BY ID")).trim(), "Ali\t0\n\t1");
    const [hint] = await rejects(["03"], "after direct mysql changes and honest edits");
    assert.equal(hint.match(/not yet/g)?.length, 3, hint);
    await seed("mysql -u root -pdees sqllab_users < ~/lab/sqllab_users.sql");
    assert.equal((await sql("SELECT Name, Salary, NickName = '' FROM credential WHERE Name IN ('Alice', 'Boby') ORDER BY ID")).trim(), "Alice\t20000\t1\nBoby\t30000\t1");
  });

  test("Check 04 fails with SEED's unsafe.php and with a broken one, and removes its employee", async () => {
    await rejects(["04"], "with SEED's unsafe.php");
    assert.equal((await sql("SELECT COUNT(*), SUM(birth = 'WebSeed check') FROM credential")).trim(), "6\t0");
    await sh(m.vm, `cp ${APP}/defense/unsafe.php /tmp/unsafe.php && echo '<?php this is not PHP;' > ${APP}/defense/unsafe.php`);
    try {
      await new Promise((resolve) => setTimeout(resolve, 3000)); // opcache.revalidate_freq is 2 s
      const [hint] = await rejects(["04"], "with a broken unsafe.php");
      assert.match(hint, /HTTP status 500/);
    } finally {
      await sh(m.vm, `cp /tmp/unsafe.php ${APP}/defense/unsafe.php`);
    }
    assert.equal((await sql("SELECT COUNT(*) FROM credential")).trim(), "6");
  });

  test("Apache and MariaDB stay small", async () => {
    const kib = (cmd: string) => sh(m.vm, `ps -C ${cmd} -o rss= | awk '{s+=$1} END{print s}'`).then((s) => Number(s.trim()));
    const apache = await kib("apache2");
    const mariadb = await kib("mariadbd");
    console.log(`apache2 resident: ${apache} KiB in ${(await sh(m.vm, "pgrep -c apache2")).trim()} processes; mariadbd: ${mariadb} KiB`);
    assert.ok(apache < 150_000, `apache2 uses ${apache} KiB`);
    assert.ok(mariadb < 150_000, `mariadbd uses ${mariadb} KiB`);
  });

  test("setup.sh again keeps the services, the log and the student's edit to unsafe.php", async () => {
    await sh(m.vm, `echo '<?php // edited ?>' >> ${APP}/defense/unsafe.php`);
    const pids = (await sh(m.vm, "cat /run/seed/apache2.pid /run/seed/mariadb.pid")).trim();
    const lines = (await sh(m.vm, `wc -l < ${LOG}`)).trim();
    const r = await run(m.vm, `bash /opt/seed/lab/setup.sh && grep -c 'edited' ${APP}/defense/unsafe.php && cat /run/seed/apache2.pid /run/seed/mariadb.pid`, { timeoutMs: 60_000 });
    assert.equal(r.exitCode, 0, r.stdout + r.stderr);
    assert.equal(r.stdout, `1\n${pids}\n`);
    assert.equal((await sh(m.vm, `wc -l < ${LOG}`)).trim(), lines);
    assert.match(await seed(`curl -s -m 20 '${URL}/unsafe_home.php?username=alice&Password=seedalice'`), /Alice Profile/);
  });
});
