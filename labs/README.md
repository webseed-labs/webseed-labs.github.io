# Lab packages

Each directory is one lab (spec section 6). The labs are adapted from [SEED Labs](https://seedsecuritylabs.org/) by Wenliang Du, licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), and these adaptations are under the same licence.

Files in `files/` and `service/` come from <https://github.com/seed-labs/seed-labs> at commit `8b961448e7929ff175ded62d9b557a3dcb9c9510` (the `Labsetup-arm` directory of each lab). Changes made for WebSeed are marked with `WebSeed:` comments. The task instructions in `tasks/` and `intro.md` are adapted from SEED's handouts.

`secret-key-encryption/files/pic_shapes.bmp` is WebSeed's own.

## Adding a lab

### Sources

SEED's repository at the pinned commit, read-only, for copying files from:

```sh
git clone -q --template= --filter=blob:none --no-checkout https://github.com/seed-labs/seed-labs.git out/seed-labs-8b96144
git -C out/seed-labs-8b96144 sparse-checkout set --no-cone '/category-crypto/' '/category-software/' '/category-network/' '/category-web/' '/common-files/' '/lab-setup/'
git -C out/seed-labs-8b96144 checkout -q 8b961448e7929ff175ded62d9b557a3dcb9c9510
```

It is downloaded data: copy files out of it, but never run, build or source anything inside it. `common-files/` holds LaTeX parts several handouts include, and `lab-setup/` the files of SEED's shared Docker images (the DNS labs' BIND configurations). Each lab there has its LaTeX handout (`<Lab>.tex`) and `Labsetup-arm/` (use it when it exists) or `Labsetup/`.

### Files

A lab is `labs/<id>/` (spec section 6):

- `lab.json`: title as SEED's handout names the lab; `seed` is the lab's page on seedsecuritylabs.org (`https://seedsecuritylabs.org/Labs_20.04/<Crypto|Software|Networking>/<SEED directory>/`); `vm` is `{ "memoryMiB": 512, "cpus": 2, "browser": false }` for crypto and software labs and `1024` MiB for network labs; one task per top-level SEED task, its id SEED's task number as two digits (`"01"`), its title SEED's heading, with SEED's subtasks (1.A, 2.1, …) as headings inside the task file (`###` or deeper in a guided lab, whose step heading is the `h2`); `check: true` only where `checks/<id>.sh` exists. `goal`: one plain sentence, at most 160 characters, saying what the student achieves (required). Every default terminal has `welcome` lines: what the tab is for (its machine and address) and where to start, with commands in backticks, never an answer. Host names match `^[a-z][a-z0-9-]{0,11}$`.
- `learn.md` (required): the Concepts step (guided instructions spec 3.1): the lab's overview, three to five short `###` sections on the ideas it relies on, one figure, `### Key terms` and `### Check yourself` with three to five `question` blocks; 600 to 1000 words; no answers to the lab. Every lab has one, so every task needs a `goal`.
- `intro.md`: the Lab environment step: where the files are (`~/lab`), the hosts and their addresses, accounts, the tools, how the Checks behave, and one lab-wide `> **Differs from SEED:** …` box. Its headings are `###` or deeper; the lab's overview is in `learn.md`.
- `figures/<name>.svg`: a guided lab's figures, inlined into the page. Only plain drawing passes the build (spec 3.4): no colours, styles, scripts or links; colours come from the stylesheet's figure classes (`.node`, `.region`, `.flow`, `.head`, …).
- `tasks/NN-slug.md`: the task body adapted from SEED's handout, keeping its steps, commands, numbering and questions. Commands are shown in fenced blocks with the prompt of the machine they run on (`$` for `seed@VM`, `root@victim:~#` in a host). A block with no language whose first line starts with `$ ` is a command block (guided instructions spec 3.3): the page shows it in the terminal's colours, with Copy and Paste in terminal, which take only the lines after a prompt. Tag a block `console` when its prompts include root's `# `. A command continues on the next line after a trailing `\`, or on lines starting with bash's `> ` prompt (a quoted script spread over lines); write an aside after a command as two spaces then `// …` or `<- …`; every other line is output. Questions for the lab report stay as questions ("Explain in your report …"). A task that differs from SEED has its own "Differs from SEED" box. SEED's figures are left out unless essential; describe them in text instead. Images, if any, are files in the lab, never on other sites.
- Markdown conventions (spec 3.3): `> **Questions:** …` (the task's questions for the report), `> **Check:** …` (what the task's Check does, shown in its Check box; once, in a task with a Check), `> **Note:** …` (a practical note) and `> **Differs from SEED:** …` (folded in a guided lab, so it holds only differences from SEED). A bulleted list whose every item is `**term**: meaning` (two items or more) renders as term cards; use it for `### Key terms`. An ordered list renders as numbered steps. A self-check question is a fenced block:

  ```question
  The question?
  ---
  The answer.
  ```
- `help/NN.md` (optional, but all tasks or none): a task's hints and answer for self-study (`docs/superpowers/specs/2026-12-25-webseed-hints-and-answers-design.md`). Exactly `### Hint 1`, an optional `### Hint 2`, then `### Answer`, each non-empty, nothing before the first; `####` and deeper structure the answer. Hint 1 is a nudge, Hint 2 the approach in words (a command may be named in inline code, but no code block — a hint must not become the answer, and names no final value, payload or key). The answer gives the steps (command blocks, and in an answer also file and Firefox blocks), then `**What you should see:**`, then `**Questions:**` with short answers to the task's report Questions. It uses the same Markdown as a task file, plus two answer-only forms: a file block ```` ```c file=task7.c ```` (gets **Save to the lab**, which writes `~/lab/answers/<name>` as seed; names unique across the lab), and, in a web lab, a Firefox payload ```` ```html firefox ```` (gets **Copy for Firefox**). No figures, no `question` blocks, no `> **Check:**` note. Help files are **public** and written for students from the private reference solution, never copied from it. The build writes them to one `help-<hash>.json` the page fetches on demand. A VM test, `test/vm/help-<id>.test.ts`, runs each answer and checks its outcome.
- `files/`: the student's files from SEED, with arm64 and GCC 14 fixes marked `WebSeed:`. `seed_lab_files` copies them to `/home/seed/lab` on the first boot and makes files that start with `#!` executable.
- `service/` and `build.sh`: source of the lab's servers and the script that compiles them into `prebuilt/` at site build time (the first boot never compiles: compiling under emulation would blow the setup budget). `build.sh` runs as root in a build guest with the lab at `/opt/seed/lab-src` and the output directory as `$1`. It must give the same result every time: a secret or a certificate that students' saved work depends on is a file in `service/`, never made there (`test/lab-secrets.test.ts`).
- `setup.sh`: bash with `set -euo pipefail`; sources `/usr/local/lib/seed/lab.sh`; calls `seed_lab_files`; creates addresses (`seed_addr`) or hosts (`seed_lan`, `seed_host`), gives routers their second interface (`seed_link`); installs prebuilt programs (`seed_install`); starts services once per boot (`seed_daemon`); waits for them (`seed_wait_tcp`); adds SEED's host names to `/etc/hosts` idempotently. It must be idempotent (the smoke test runs it twice and after a restart) and meet the setup budget. A machine can stop at any moment, so what it makes only once is made under another name and renamed with `seed_keep`, or marked done with `seed_done`: both put it on the disk first (`test/vm/persistence.test.ts`). It exits 0 only when the lab is ready.
- Per-host files: `ip netns exec` (which `seedsh`, `seed_daemon` and host terminals use) mounts `/etc/netns/<host>/<file>` over `/etc/<file>` for that host. Use it when a host needs its own `hosts` or `resolv.conf`. Everything else is one file system shared by all hosts: give a host's servers their own paths, such as `/srv/<host>/`.
- `checks/NN.sh` and `lib/`: a Check runs as root with a 45 s timeout. Exit 0 means passed; otherwise its first 20 lines are the hint. It tests the outcome the task asks for (a file's content, a server's log, a host's state), never how the student got there, and its hint says what is missing without saying how to do it. Every Check must fail on a fresh lab (the smoke test enforces this).

### Web labs

A web lab (category `web`, `vm: { "memoryMiB": 2048, "cpus": 2, "browser": true }`) runs SEED's servers as plain processes and the student's Firefox ESR in the lab machine, shown in the page's Browser tab.

- `setup.sh` sources `/usr/local/lib/seed/web.sh` after `lab.sh`. Its helpers are idempotent, like `lab.sh`'s:
  - `seed_mariadb ADDR`: MariaDB on `ADDR:3306` (make the address first with `seed_addr`), with SEED's accounts: `root` and `seed`, password `dees`, all privileges, over the socket and over TCP.
  - `seed_mariadb_db NAME FILE`: database `NAME` from SEED's SQL file, imported the first time only.
  - `seed_apache_php`: Apache on the prefork MPM with PHP 8.4 (the disk's Apache is on the event MPM, without PHP), small enough for the memory budget. PHP's errors go to `/var/log/apache2/error.log`, and `mysqli` reports errors as PHP 7 did, as SEED's code expects. Call it after the lab's sites are enabled; when Apache already runs, it reloads it.
  - `seed_elgg_site LIBDIR`: SEED's Elgg 3.3 (on the disk at `/var/www/elgg`) with the lab's `settings.php` and `apache_elgg.conf` from `LIBDIR`, and the data root `/var/elgg-data` from `LIBDIR/elgg_data.zip` the first time. The lab copies its own changed Elgg files from SEED's `Labsetup-arm/image_www/`, imports `elgg.sql` with `seed_mariadb_db elgg_seed …`, then calls `seed_apache_php`.
- `setup.sh` ends by warming the site: one `curl -s -o /dev/null` of each page a victim Check visits (`http://www.seed-server.com/profile/samy`). Elgg builds its caches on the first request, and a victim Check's first visit after setup took 13.5 to 17.8 s of the 25 s it then had (login included) on a cold site, 6 to 7.5 s on a warm one.
- Firefox is not started by `setup.sh`: the page starts it when setup has finished, as `seed` with the profile `/home/seed/.mozilla/webseed` (`seed-browser start|stop|restart|wait|status`, as root). Each start writes the profile's `user.js`: WebSeed's preferences (offline and quiet), then the lab's `lib/firefox.js`, so the lab's lines win; and `chrome/userChrome.css`, which hides victim tabs. Each is written to a new file and renamed into place, so a directory there fails the start, and a link there is replaced. Put the lab's home page there (`user_pref("browser.startup.homepage", "http://www.seed-server.com/");`) and any preference the handout asks students to set, with a "Differs from SEED" note, since a preference in `user.js` overrides the student's `about:config` at the next start. `start` leaves a `seed-browser wait` running that writes `/run/seed/firefox-ready` once Firefox can take a Check's session (about 30 s after a first start); until then a victim Check says Firefox is still starting, without touching it. A `start` while Firefox runs unmarked starts such a wait again; its output, and any other output of `seed-browser` as root, goes to `/var/log/seed/seed-browser.log`.
- A Check that needs a victim (a user who visits a page) uses `/usr/local/lib/seed/victim.py`: one WebDriver BiDi session in the student's own Firefox, in a background tab with its own cookie jar. Write the Python in `checks/NN.sh` itself, as below: a Check whose file contains `from victim import` gets the victim Checks' time budget (40 s) in `test/vm/budgets.test.ts`, every other Check 5 s.

  ```bash
  #!/bin/bash
  # A victim Check: Alice, logged in, visits Samy's profile; the Check then reads the database.
  exec python3 -I - <<'PY'
  import sys
  import time
  START = time.monotonic()  # the Check's time counts from here
  sys.path.insert(0, "/usr/local/lib/seed")
  from victim import Victim, VictimError
  from elgg import login, sql

  # The Check ends within 39.5 s of its start: the 40 s budget, less a margin for Python's start and the last lines.
  BUDGET = 39.5
  FRIEND = "FROM elgg_entity_relationships WHERE guid_one = 56 AND relationship = 'friend' AND guid_two = 59"
  try:
      # The block returns by then, its session ended: every slow call in it takes timeout=v.left().
      with Victim(deadline=BUDGET - (time.monotonic() - START)) as v:
          sql(f"DELETE {FRIEND}", timeout=v.left())  # reset what the Check reads
          tab = v.tab()
          tab.set_cookie("www.seed-server.com", "Elgg", login("alice", "seedalice", timeout=v.left()))
          tab.goto("http://www.seed-server.com/profile/samy")
          tab.wait(2)
          friends = sql(f"SELECT count(*) {FRIEND}", timeout=v.left())
          v.untouched()  # fails if the victim's tab came to the front: the student could have acted there
  except (VictimError, RuntimeError) as e:
      print(e)  # a hint for the student
      sys.exit(1)
  if friends != [["1"]]:
      print("Alice visited Samy's profile, but Samy is not her friend.")
      sys.exit(1)
  PY
  ```

  The `with` block returns within the Victim's deadline, provided everything slow in it takes `timeout=v.left()`, and its session is ended: each Victim call stops early enough to leave time for the cleanup (up to 3 s), and `v.left()` is the time left for calls, so pass it as the `timeout` of every other slow call in the block (`elgg.login`, `elgg.sql`, whose default timeouts are 10 and 20 s). If the block's own code runs past that, the cleanup still takes its reserved time from then on. If Firefox itself stops answering, the Victim still returns by its deadline, and a detached helper keeps its connection open until Firefox has ended the session, for up to 60 s and only while that Firefox runs (meanwhile another Check finds the browser busy); after that, the next Check finds the session left open and restarts Firefox ("stuck"). Count the deadline from the Check's start, as above: a victim Check ends within 39.5 s of its start, within its 40 s budget and the page's 45 s. Python's start before `START` takes a few hundredths of a second, and the imports after it (the first `Victim()` imports `websockets`) count in the deadline, so this Check ended 39.5 s after it was started in the worst case, with the site and Firefox both hanging (measured from the host, as the budget tests time Checks). The labs' own `deadline()` functions (`xss.py`, `csrf.py`, `clickjacking.py`, `rebinding.py`) do the same.

  `Tab` also has `cookies(domain)`, `eval(js)`, `click(x, y)`, `wait(seconds)` (lets the page's scripts run, bounded by the deadline) and `prompts`, the alerts and other prompts the tab or its frames opened (each is accepted). `v.tabs(n)` makes n tabs side by side. Every victim tab's user context has no proxy (`proxy={"proxyType": "direct"}`), whatever Firefox's own proxy settings say, since the student can change those while Firefox runs; `v.tab(proxy={...})` gives a tab a proxy of its own instead. The Victim talks only to Firefox: before it connects, it checks that what listens on `127.0.0.1:9222` is Firefox's main process (seed's, running Firefox's own program) and that no other process has that socket open, and fails with a hint if anything else listens there or holds it (the hint asks the student to stop that program and restart Firefox). A Check that needs more of WebDriver BiDi than `Tab` offers sends commands itself: `v.call(method, params, hint)` returns a command's result (an error raises `hint`), `v.command(method, params)` Firefox's whole answer, `v.commands([(method, params), ...])` the answers to commands sent at once; `tab.ctx` is a tab's browsing context, `v.top_of(ctx)` the tab a frame is in, and `v.watch(fn)` calls `fn(event)` with every event Firefox sends, after the Victim's own handling (subscribe with `v.call("session.subscribe", ...)`). Clickjacking's and DNS Rebinding's Checks do. A victim's tab is a background tab in the student's Firefox window that the tab strip does not show (WebSeed's `userChrome.css` hides every tab of a user context), but the student could still reach it (with Ctrl+Tab, say) and act as the victim by hand: each page in it tells the Victim when it is in front, the Victim also reads that itself every 0.5 s while the Check waits (in `tab.wait()`), and `v.untouched()` raises a `VictimError` with a hint that says so once one has been. It also fails once another top-level tab has opened in a victim's user context, with the victim's cookies: a copy of the tab, one reopened after it was closed, or a pop-up of its page (each has its own hint); and once any tab has had developer tools of their own (`about:devtools-toolbox`, which can work in a hidden tab) while the Victim ran, from each tab's address as it opens, loads or closes, and at each read. The toolbox that F12 opens in the student's own tab, docked or in a window, is no tab and does not count. `v.touched` is true once `untouched()` would fail, so that a long visit can stop at once. Call it before the Check reports a pass, as the last line of the `with` block (it then also reads whether each tab is in front at that moment) or, where a Check decides after the block, there. Every error is a `VictimError` whose message is a hint for the student (a second line, `Details:`, is for teachers); `elgg.login()` and `elgg.sql()` raise `RuntimeError` the same way. Firefox does not answer an `eval` whose promise is still pending when the page navigates away: that call ends at the deadline, so let a page navigate with `tab.wait()` instead. One victim runs at a time; a Check that finds Firefox not running, starting, busy or stuck says so and asks the student to run it again (when Firefox runs but is not marked ready, it also starts a `seed-browser wait`, in case the one `start` left has given up). `elgg.login()` logs in with `urllib` (faster than a victim on Elgg's login page), and `elgg.sql()` reads the database. A Check resets the state it reads (a profile field, a friendship) before its victim visit, so earlier visits and the student's own clicks cannot pass it.
- A visit that needs more than 40 s runs in two phases: the Check starts a detached visit (`python3 -I <lib>.py visit ID` in a session of its own, with its own `Victim(deadline=…)`) that writes its state and result under `/var/lib/seed/<lab>/` (root, mode 700), and says "run this Check again in about a minute"; the next run reports a result under 10 minutes old, once. DNS Rebinding's Check 3 (`lib/rebinding.py`, 60 s) and XSS's Check 6 (`lib/worm.py`, 50 s) do this, through `/usr/local/lib/seed/twophase.py` (`twophase.Check(name, __file__, visit_s=…, deadline=…, visiting=…, still=…)`: its `check()` is the Check, its `visit(id, body)` the detached visit, and its text says the rest), and stop their visit as soon as `v.touched` is true.
- A Check that needs no victim uses `curl` from the Check (as root).

### Tests

- `test/vm/lab-<id>.test.ts` (public): the student's files are present; SEED's programs build and run as the handout says; every service answers at its handout address; each Check rejects plausible wrong outcomes. A public test never makes a real lab's Check pass.
- `solutions/<id>/` and `solutions/test/<id>.test.ts` (private repository): a reference solution for every task that has a Check, and for every task whose outcome the handout states, run in the lab machine; the test asserts each Check fails before and passes after. Commit them with `git -C solutions`.
- Every lab is also covered by `test/vm/labs-smoke.test.ts`, `test/vm/budgets.test.ts`, `test/labs-content.test.ts` and the site build, with no changes needed.

Run them (outside the sandbox; VM tests take minutes):

```sh
node scripts/build-labs.ts
node --test --test-concurrency=1 test/vm/lab-<id>.test.ts
node --test --test-concurrency=1 --test-name-pattern='<id>' test/vm/labs-smoke.test.ts test/vm/budgets.test.ts
node --test --test-concurrency=1 solutions/test/<id>.test.ts
node --test test/*.test.ts
```

### Status

`faithful` means SEED's tasks unchanged (setup differences are fine, and noted); `adapted` means a task was changed or removed, and its box says why. A lab that cannot run as plain processes and namespaces within the budgets is not added; it goes in spec section 9's "Dropped" table with the reason.

### Procedure

1. **Measure first.** If the lab's task in the plan names a risk, try it before writing anything else, with a throwaway script in the lab machine (`startLab` from `src/vm/lab.ts`, or `bootVm` and `sh` from `src/vm/boot.ts`). If it fails and no change within the rules fixes it, drop the lab: move its row in spec section 9 to the "Dropped" table with the measured reason, commit only that (`docs: drop <lab>: <reason>`), and stop.
2. **Import SEED's files** with `cp` from the local copy into `files/`, `service/` or `lib/`. Fix what GCC 14 or Debian 13 needs, each fix marked `WebSeed:`.
3. **Write** `lab.json`, `setup.sh`, `build.sh` if there is compiled code, `checks/`, `intro.md` and `tasks/`.
4. **Write the public test** `test/vm/lab-<id>.test.ts`, and the reference solutions and their test in `solutions/`.
5. **Run** the commands above until all pass, including the smoke and budget tests for this lab.
6. **Update spec section 9**: the lab's row (status, hosts, and a short note on anything students see differently), and section 5.4 if you found a new Debian 13 or kernel difference.
7. **Commit** in this repository (`feat(labs): <SEED's lab title>`, no answers in the message) and in `solutions/`.
