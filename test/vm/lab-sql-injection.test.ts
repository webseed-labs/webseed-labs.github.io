import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { SLACK } from "../../src/budgets.ts";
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

describe("SQL Injection Attack lab", { timeout: 900_000 * SLACK }, () => {
  let m: LabVm;
  let dir: string;
  let data: string;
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
    dir = await mkdtemp(join(tmpdir(), "webseed-sqli-"));
    data = join(dir, "data.img");
    m = await startLab(await loadLab(join(LABS_DIR, "sql-injection")), { dataDisk: data });
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    try {
      await m?.close();
    } finally {
      if (dir) await rm(dir, { recursive: true, force: true });
    }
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
    assert.match(await sh(m.vm, `cat ${LOG}`), /\tpage=home\tuser=Alice\tmatch=1\thash=[0-9a-f]{40}$/m);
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

  test("overlapping honest requests pass neither Check 02 nor 03: Alice's edits while Boby changes his password, Admin's logins while she changes hers", async () => {
    const before = Number((await sh(m.vm, `cat ${LOG} 2>/dev/null | wc -l`)).trim());
    // Each loop is one curl process with 300 requests (URL globbing), so the two loops overlap all the time.
    const r = await run(
      m.vm,
      `set -u
d=$(mktemp -d); trap 'rm -rf "$d"' EXIT
U=${URL}
E="$U/unsafe_edit_backend.php?Email=&Address=&PhoneNumber="
for who in alice:seedalice boby:seedboby admin:seedadmin; do
  curl -s -m 20 -b "$d/\${who%%:*}" -c "$d/\${who%%:*}" -o /dev/null "$U/unsafe_home.php?username=\${who%%:*}&Password=\${who#*:}"
done
curl -s -b "$d/alice" -c "$d/alice" "$E&Password=&NickName=n[1-300]" >/dev/null &
curl -s -b "$d/boby" -c "$d/boby" "$E&NickName=&Password=p[1-300]" >/dev/null &
wait
args=(); for i in $(seq 150); do args+=("$E&NickName=&Password=other" "$E&NickName=&Password=seedadmin"); done
curl -s -b "$d/admin" -c "$d/admin" "\${args[@]}" >/dev/null &
curl -s "$U/unsafe_home.php?username=admin&Password=seedadmin&n=[1-300]" >/dev/null &
wait`,
      { user: "seed", timeoutMs: 300_000 },
    );
    assert.equal(r.exitCode, 0, r.stdout + r.stderr);
    // Every request was recorded: 300 edits each by Alice, Boby and Admin, and 3 + 300 logins.
    const lines = await sh(m.vm, `tail -n +${before + 1} ${LOG} | cut -f2,3 | sort | uniq -c | awk '{print $1, $2, $3}'`);
    assert.match(lines, /^300 page=edit uid=1$/m, lines);
    assert.match(lines, /^300 page=edit uid=2$/m, lines);
    assert.match(lines, /^300 page=edit uid=6$/m, lines);
    assert.equal((await sh(m.vm, `tail -n +${before + 1} ${LOG} | grep -c '\tpage=home\t' || true`)).trim(), "303");
    const [h02, h03] = await rejects(["02", "03"], "after overlapping honest requests");
    assert.match(h02, /Admin's own password/);
    assert.match(h03, /Task 3\.3: not yet\. No other employee's edit has changed Boby's password\./);
    await seed("mysql -u root -pdees sqllab_users < ~/lab/sqllab_users.sql");
  });

  test("while the evidence lock is held, the login and edit pages answer 503 after 3 s, change nothing and write no line", async () => {
    const r = await run(
      m.vm,
      `set -u
d=$(mktemp -d); trap 'rm -rf "$d"' EXIT
U=${URL}
ms() { local t=\${EPOCHREALTIME/./}; echo $((t / 1000)); }
curl -s -m 20 -b "$d/a" -c "$d/a" -o /dev/null "$U/unsafe_home.php?username=alice&Password=seedalice"
n0=$(wc -l < ${LOG})
mariadb -u root -pdees -N -e "SELECT GET_LOCK('webseed_sqli', 0); DO SLEEP(10)" >/dev/null &
sleep 1
echo "held $(mariadb -u root -pdees -N -e "SELECT IS_USED_LOCK('webseed_sqli') IS NOT NULL")"
s=$(ms)
curl -s -m 20 -b "$d/a" -c "$d/a" -w '\\ncode %{http_code}\\n' "$U/unsafe_edit_backend.php?Email=&Address=&PhoneNumber=&Password=&NickName=blocked"
echo "edit ms $(($(ms) - s))"
s=$(ms)
curl -s -m 20 -w '\\ncode %{http_code}\\n' "$U/unsafe_home.php?username=alice&Password=seedalice"
echo "home ms $(($(ms) - s))"
echo "lines $(($(wc -l < ${LOG}) - n0))"
wait
curl -s -m 20 -o /dev/null -w 'after %{http_code}\\n' "$U/unsafe_home.php?username=alice&Password=seedalice"
echo "lines after $(($(wc -l < ${LOG}) - n0))"`,
      { timeoutMs: 120_000 },
    );
    assert.equal(r.exitCode, 0, r.stdout + r.stderr);
    const out = r.stdout;
    assert.match(out, /^held 1$/m, out);
    assert.equal(out.match(/^WebSeed: this page did not run, because another request to the login or Edit Profile page is still running\.$/gm)?.length, 2, out);
    assert.equal(out.match(/^code 503$/gm)?.length, 2, out);
    for (const page of ["edit", "home"]) {
      const ms = Number(out.match(new RegExp(`^${page} ms (\\d+)$`, "m"))?.[1]);
      assert.ok(ms >= 2900 && ms < 5000 * SLACK, `${page} waited ${ms} ms`);
    }
    assert.match(out, /^lines 0$/m, out);
    assert.match(out, /^after 200$/m, out);
    assert.match(out, /^lines after 1$/m, out);
    assert.equal((await sh(m.vm, `mysql -u root -pdees sqllab_users -N -e "SELECT NickName FROM credential WHERE Name = 'Alice'"`)).trim(), "");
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

  test("Check 04 stops within 5 s when unsafe.php hangs", async () => {
    await sh(m.vm, `cp ${APP}/defense/unsafe.php /tmp/unsafe.php && echo '<?php sleep(20);' > ${APP}/defense/unsafe.php`);
    try {
      await new Promise((resolve) => setTimeout(resolve, 3000)); // opcache.revalidate_freq is 2 s
      const r = await runCheck(m, "04");
      assert.equal(r.passed, false, r.hint);
      assert.match(r.hint, /did not answer in time/);
      assert.ok(r.ms < 5000 * SLACK, `check 04 took ${Math.round(r.ms)} ms`);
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

  test("a restart on the same data disk keeps the student's edit, the database and the log, and the services come back", async () => {
    await sql("UPDATE credential SET NickName = 'kept' WHERE Name = 'Ted'");
    const lines = (await sh(m.vm, `wc -l < ${LOG}`)).trim();
    await m.close();
    m = await startLab(await loadLab(join(LABS_DIR, "sql-injection")), { dataDisk: data, browser: false });
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
    assert.equal((await sh(m.vm, `grep -c 'edited' ${APP}/defense/unsafe.php`)).trim(), "1");
    assert.equal((await sh(m.vm, `wc -l < ${LOG}`)).trim(), lines);
    assert.equal((await sql("SELECT NickName FROM credential WHERE Name = 'Ted'")).trim(), "kept");
    assert.match(await seed(`curl -s -m 20 '${URL}/unsafe_home.php?username=alice&Password=seedalice'`), /Alice Profile/);
    assert.match(await sh(m.vm, `tail -n 1 ${LOG}`), /\tpage=home\tuser=Alice\tmatch=1\t/);
  });
});
