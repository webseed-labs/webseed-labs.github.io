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

- `lab.json`: title as SEED's handout names the lab; `seed` is the lab's page on seedsecuritylabs.org (`https://seedsecuritylabs.org/Labs_20.04/<Crypto|Software|Networking>/<SEED directory>/`); `vm` is `{ "memoryMiB": 512, "cpus": 2, "browser": false }` for crypto and software labs and `1024` MiB for network labs; one task per top-level SEED task, its id SEED's task number as two digits (`"01"`), its title SEED's heading, with SEED's subtasks (1.A, 2.1, …) as headings inside the task file; `check: true` only where `checks/<id>.sh` exists. Every default terminal has `welcome` lines: what the tab is for (its machine and address) and where to start, with commands in backticks, never an answer. Host names match `^[a-z][a-z0-9-]{0,11}$`.
- `intro.md`: what the student does, where the files are (`~/lab`), the hosts and their addresses, the tools, and one lab-wide `> **Differs from SEED:** …` box.
- `tasks/NN-slug.md`: the task body adapted from SEED's handout, keeping its steps, commands, numbering and questions. Commands are shown in fenced blocks with the prompt of the machine they run on (`$` for `seed@VM`, `root@victim:~#` in a host). Questions for the lab report stay as questions ("Explain in your report …"). A task that differs from SEED has its own "Differs from SEED" box. SEED's figures are left out unless essential; describe them in text instead. Images, if any, are files in the lab, never on other sites.
- `files/`: the student's files from SEED, with arm64 and GCC 14 fixes marked `WebSeed:`. `seed_lab_files` copies them to `/home/seed/lab` on the first boot and makes files that start with `#!` executable.
- `service/` and `build.sh`: source of the lab's servers and the script that compiles them into `prebuilt/` at site build time (the first boot never compiles: compiling under emulation would blow the setup budget). `build.sh` runs as root in a build guest with the lab at `/opt/seed/lab-src` and the output directory as `$1`.
- `setup.sh`: bash with `set -euo pipefail`; sources `/usr/local/lib/seed/lab.sh`; calls `seed_lab_files`; creates addresses (`seed_addr`) or hosts (`seed_lan`, `seed_host`), gives routers their second interface (`seed_link`); installs prebuilt programs (`seed_install`); starts services once per boot (`seed_daemon`); waits for them (`seed_wait_tcp`); adds SEED's host names to `/etc/hosts` idempotently. It must be idempotent (the smoke test runs it twice and after a restart) and meet the setup budget. It exits 0 only when the lab is ready.
- Per-host files: `ip netns exec` (which `seedsh`, `seed_daemon` and host terminals use) mounts `/etc/netns/<host>/<file>` over `/etc/<file>` for that host. Use it when a host needs its own `hosts` or `resolv.conf`. Everything else is one file system shared by all hosts: give a host's servers their own paths, such as `/srv/<host>/`.
- `checks/NN.sh` and `lib/`: a Check runs as root with a 30 s timeout. Exit 0 means passed; otherwise its first 20 lines are the hint. It tests the outcome the task asks for (a file's content, a server's log, a host's state), never how the student got there, and its hint says what is missing without saying how to do it. Every Check must fail on a fresh lab (the smoke test enforces this).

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
