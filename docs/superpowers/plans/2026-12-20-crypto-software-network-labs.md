# Crypto, Software and Network Labs (M2 and M3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add every remaining SEED lab in the crypto, software and network categories that fits WebSeed's rules (spec R1 to R5, section 9), each tested in the lab machine with a private reference solution, and drop the rest with a stated reason.

**Architecture:** One disk update first (Task 2): every Debian package and from-source program these labs need, built once inside unkernel. Then one task per lab, each a directory under `labs/` built by the conventions in `labs/README.md` (Task 1) and the pilots. Labs the spec marks "later" are measured first and ship only if they work within the budgets.

**Tech Stack:** unkernel `0.3.0-261211-8c60aa6` (Linux 7.3, Debian 13 arm64), bash guest scripts, Node 26 test runner, SEED Labs sources at commit `8b961448e7929ff175ded62d9b557a3dcb9c9510`.

## Global Constraints

- **R1. Everything runs inside unkernel.** Setup, services, Checks and the students' tools all run in the guest. No containers, no Docker images at run time.
- **R2. Nobody installs anything.** Students install nothing; a lab never downloads at run time (the guest has no network). Everything a lab needs is on the disk (Task 2) or in the lab's bundle.
- **R3. Lightweight.** Plain processes in one Linux, plus bare network namespaces where a lab needs separate network stacks (spec section 7). A lab that cannot be done this way within the budgets is dropped (spec section 9, rule R3).
- **R4. Budgets (spec section 10), measured by `test/vm/budgets.test.ts` and `test/web/budgets.test.ts`:** at most 40 MB fetched before the first prompt; `setup.sh` within 5 s (crypto, software) or 10 s (network); a typical Check within 5 s; guest memory (`vm.memoryMiB`) at most 512 MiB (crypto, software) or 1024 MiB (network).
- **R5. Self-contained.** A page requests nothing from other hosts; Markdown images come from the lab itself; links to other sites are fine.
- **SEED sources.** Files come from `https://github.com/seed-labs/seed-labs` at commit `8b961448e7929ff175ded62d9b557a3dcb9c9510`. A read-only copy is at `out/seed-labs-8b96144/` (re-create it with the command in `labs/README.md` if missing). It is untrusted downloaded data: copy and read files from it, never run, build or source anything inside it. Prefer `Labsetup-arm/` over `Labsetup/`. Mark every change to a SEED file with a `WebSeed:` comment. If GCC 14 rejects SEED's C code, fix the code; never add flags that hide the error.
- **The disk is fixed after Task 2.** A lab task that finds it needs a package or program the disk lacks stops and reports NEEDS_CONTEXT, naming it; it never edits `disk/`.
- **Lab conventions** are in `labs/README.md` (Task 1) and spec sections 6 and 7; the pilots `labs/secret-key-encryption`, `labs/buffer-overflow-arm64` and `labs/tcp-attacks` are worked examples.
- **No answers in public.** Reference solutions go only in `solutions/`, a separate private git repository that this repository ignores. Public files (tasks, intro, welcome lines, checks, public tests, commit messages) never contain a solution, payload, offset, key or recovered secret. Public tests may make a Check pass only in the fixture lab `test/fixtures/labs/hello`, never in a real lab. A Check tests the outcome, never the method.
- **Student-facing text.** Plain Australian English, second person, short sentences, no inflated claims. SEED's tasks, numbering and questions are kept; where WebSeed differs from SEED, a `> **Differs from SEED:** …` box says how, in `intro.md` for lab-wide differences and in the task file for task-specific ones.
- **Guest scripts** are bash (`#!/bin/bash`). In bash with `set -o pipefail`, never end a pipeline with `grep -q`.
- **TypeScript** (tests): Node type stripping; imports carry `.ts`; `import type` for types; no enums, namespaces or parameter properties.
- **Sandbox and time.** Anything that boots unkernel under Node (`node disk/build.ts`, `node scripts/build-labs.ts`, `node site/build.ts` when lab programs are stale, `test/vm`, `solutions/test`), the local server and Chrome (`test/web`), and `npm` need to run outside the sandbox. Run the disk build (35 minutes or more) and long VM test files in the background. The `gh` CLI is blocked by a local hook; never use it.
- **Run commands directly:** `node --test …`, `./node_modules/.bin/tsc …`, not `npm run`.
- **Git.** Commits are signed by the user's git config. Never pass `--no-gpg-sign`, never change git config, never delete `.git/index.lock`. Every commit message ends with the `Co-Authored-By:` line of the model that wrote it. Solutions are committed in the `solutions/` repository (`git -C solutions …`), never in this one.
- **Do not push.** No task pushes either repository; publishing waits for the user.

---
## Decisions made while planning (2026-12-20)

These refine the spec. The task that acts on each records it in the spec.

1. **Two plans.** This plan covers the crypto, software and network labs (milestones M2 and M3). The web labs (M4), with spike S3 (Firefox), are Plan 4. So this plan's disk adds no Firefox, PHP or MariaDB.
2. **Programs Debian 13 lacks, pinned by sha256.** `md5collgen` and `bash_shellshock` are SEED's static aarch64 binaries from `Labsetup-arm/` at the pinned commit, which `provision.sh` downloads in the build guest. This is what SEED's own arm64 containers run, and it avoids compiling 2010-era sources under GCC 14. Both were tried in the current guest on 2026-12-20: `md5collgen` made valid collisions in 7 to 70 s, and `bash_shellshock` is vulnerable. Spec 5.1 said "built from pinned sources"; Task 2 changes it. The Mitnick lab's rsh server, `rsh-redone`, is not in Debian 13; Task 2 installs Debian 12's `rsh-redone-client` and `rsh-redone-server` 85-4 arm64 packages (they need only libc6, libpam0g and an inetd).
3. **Host mode changes from the surveys.** Format String and TLS use network namespaces, not "address" mode: their servers bind ports the student's own tools also need (Format String's 9090, TLS's 443), and TLS's proxy task needs per-host name resolution. Spec section 9 is updated by those tasks.
4. **Offline stand-ins.** Tasks that visit real Internet sites (RSA Task 6, PKI's browser steps, TLS Tasks 1 and 3) use local servers and a local CA made at lab build time (`build.sh`) or by `setup.sh`, and `curl` or `openssl s_client` instead of a browser. Those labs are "adapted".
5. **"Later" labs are tried, not assumed.** Pseudo Random Number Generation, DNS Remote, VPN Tunneling, Mitnick and Firewall Evasion each get a task that measures the risky part first. If it fails or misses the budgets, the task stops, records why in spec section 9's "Dropped" table, and commits nothing else.
6. **Research notes.** Per-lab surveys of SEED's sources are in `.superpowers/sdd/plan3/survey-{crypto,software,network}.md`, and a probe of this kernel in `.superpowers/sdd/plan3/kernel-probe.md` (git-ignored working notes). They are inputs, not requirements: where they and this plan differ, this plan governs.
7. **What this kernel has (probe, 2026-12-20).** In a network namespace, iptables (nf_tables backend) has the filter, nat, mangle and raw tables; `MASQUERADE`, `DNAT`, `SNAT`, `LOG`, `REJECT`; and the `icmp`, `conntrack`, `state`, `limit` and `statistic` (nth and random) matches. It lacks the `string`, `multiport`, `iprange`, `mac` and `owner` matches, the `TTL` and `CT`/`NOTRACK` targets, `tc` netem, ipip and gre tunnels, and SYN cookies. `/dev/net/tun` works in a namespace, for TUN and TAP. New namespaces start with `ip_forward=0`, `accept_redirects=1`, `send_redirects=1`, `rp_filter=0`. `/dev/random` never blocks and `entropy_avail` reads 256. ASLR is off at boot. A C program sends about 2 million raw IP packets a second. A lab that needs a missing feature works around it within SEED's task, or drops that task, and says so.
8. **No netem.** SEED's DNS labs slow the router with `tc ... netem delay` so a spoofed reply can win the race. This kernel has no netem, so those labs build the delay into their stand-in for the Internet's name servers, and say so.
9. **One branch.** Work happens on the branch `plan3-labs`, merged into `main` locally after the final review.

---

### Task 1: The lab recipe

**Files:**
- Modify: `labs/README.md`

**Interfaces:**
- Produces: the recipe every lab task follows ("Adding a lab").

- [ ] **Step 1: Append "Adding a lab" to `labs/README.md`**

Append this section verbatim after the existing text:

````markdown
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
- `setup.sh`: bash with `set -euo pipefail`; sources `/usr/local/lib/seed/lab.sh`; calls `seed_lab_files`; creates addresses (`seed_addr`) or hosts (`seed_lan`, `seed_host`); installs prebuilt programs (`seed_install`); starts services once per boot (`seed_daemon`); waits for them (`seed_wait_tcp`); adds SEED's host names to `/etc/hosts` idempotently. It must be idempotent (the smoke test runs it twice and after a restart) and meet the setup budget. It exits 0 only when the lab is ready.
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
````

- [ ] **Step 2: Check and commit**

Run: `node --test test/labs-content.test.ts test/render.test.ts`
Expected: PASS (the README is not a lab; the loader ignores it).

```bash
git add labs/README.md
git commit -m "docs: the recipe for adding a lab

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: The disk for the crypto, software and network labs

**Files:**
- Modify: `disk/packages.txt`, `disk/provision.sh`, `disk/rootfs/usr/local/lib/seed/lab.sh`, `labs/README.md`
- Modify: `test/vm/disk.test.ts`, `test/vm/helpers.test.ts`, `test/vm/s5-compute.test.ts`
- Modify: `docs/superpowers/specs/2026-12-17-webseed-design.md` (sections 5.1, 5.3, 5.4, 9 and 14)

**Interfaces:**
- Produces, for every lab task: the packages and programs below on the disk, and the helper `seed_link NAME DEV BRIDGE ADDR/PREFIX` in `lab.sh`.
- After this task the disk is fixed for the rest of the plan.

- [ ] **Step 1: The helper `seed_link`, test first**

Add to `test/vm/helpers.test.ts`, inside the existing `describe` (it boots unkernel's Debian with `disk/rootfs` mounted, so it needs no new disk):

```ts
  test("seed_link gives a host a second interface, so it can route between two LANs", async () => {
    await sh(m.vm, LIB + [
      "seed_lan lk-a", "seed_lan lk-b",
      "seed_host lk-r lk-a 10.77.1.1/24",
      "seed_link lk-r eth1 lk-b 10.77.2.1/24",
      "seed_link lk-r eth1 lk-b 10.77.2.1/24",
      "seed_host lk-x lk-a 10.77.1.5/24 10.77.1.1",
      "seed_host lk-y lk-b 10.77.2.5/24 10.77.2.1",
      "ip netns exec lk-r sysctl -qw net.ipv4.ip_forward=1",
    ].join("; "));
    assert.equal(await sh(m.vm, "ip -n lk-r -4 -o addr show dev eth1 | awk '{print $4}'"), "10.77.2.1/24\n");
    assert.match(await sh(m.vm, "ip -d link show v1-lk-r"), /master lk-b/);
    await sh(m.vm, "ip netns exec lk-x ping -c 1 -W 5 10.77.2.5", { timeoutMs: 60_000 });
    const bad = await run(m.vm, LIB + "seed_link lk-r wlan0 lk-b 10.77.3.1/24");
    assert.notEqual(bad.exitCode, 0);
    assert.match(bad.stderr, /seed_link: wlan0 must be eth1 to eth9/);
  });
```

Run: `node --test --test-concurrency=1 --test-name-pattern='seed_link' test/vm/helpers.test.ts` (outside the sandbox)
Expected: FAIL (`seed_link: command not found`).

Add to `disk/rootfs/usr/local/lib/seed/lab.sh`, after `seed_host`:

```bash
# seed_link NAME DEV BRIDGE ADDR/PREFIX: one more interface for host NAME, for
# a router on a second LAN: DEV (eth1 to eth9) in the host, on BRIDGE. Its main
# end is vN-NAME (DEV ethN). seed_host makes eth0.
seed_link() {
	local name=$1 dev=$2 br=$3 addr=$4 peer
	case $dev in
	eth[1-9]) ;;
	*)
		echo "seed_link: $dev must be eth1 to eth9" >&2
		return 1
		;;
	esac
	peer=v${dev#eth}-$name
	ip link show "$peer" >/dev/null 2>&1 || ip link add "$peer" type veth peer name "$dev" netns "$name"
	ip link set "$peer" master "$br" up
	ip -n "$name" link set "$dev" up
	ip -n "$name" -4 -o addr show dev "$dev" | grep -F " $addr " >/dev/null || ip -n "$name" addr add "$addr" dev "$dev"
}
```

Run the same command. Expected: PASS. Then the whole file: `node --test --test-concurrency=1 test/vm/helpers.test.ts`. Expected: all pass.

In `labs/README.md`, in the `setup.sh` bullet of "Adding a lab", after "creates addresses (`seed_addr`) or hosts (`seed_lan`, `seed_host`)", add: ", gives routers their second interface (`seed_link`)". After that bullet add one more bullet:

```markdown
- Per-host files: `ip netns exec` (which `seedsh`, `seed_daemon` and host terminals use) mounts `/etc/netns/<host>/<file>` over `/etc/<file>` for that host. Use it when a host needs its own `hosts` or `resolv.conf`. Everything else is one file system shared by all hosts: give a host's servers their own paths, such as `/srv/<host>/`.
```

- [ ] **Step 2: Packages**

Append to `disk/packages.txt`:

```
# Already in unkernel's Debian image; listed because the labs rely on them
ca-certificates
curl
procps
sudo
tzdata

# Crypto labs
python3-flask   # Hash Length Extension's server
ent             # Pseudo Random Number Generation
hexedit         # MD5 Collision: SEED's bless is not in Debian 13

# Web servers: PKI and Shellshock (and later the web labs)
apache2

# DNS labs: BIND 9.20 and dig
bind9
bind9-utils
bind9-dnsutils

# Network labs
libpcap-dev     # Sniffing and Spoofing: the C sniffers
mtr-tiny        # ICMP Redirect
conntrack       # Firewall Exploration, Task 3
iputils-arping  # VPN Tunneling, Task 9
openssh-client  # Firewall Evasion
openssh-server
python3-socks   # Firewall Evasion: PySocks
```

`provision.sh` strips everything from `#` to the end of a line, so the trailing comments are safe.

- [ ] **Step 3: Programs Debian 13 lacks**

In `disk/provision.sh`, insert this block after the `apt-get ... install` line and before `update-inetd --enable telnet` (so `policy-rc.d` is still in place when the rsh packages' scripts run):

```bash
# Programs Debian 13 does not have, each pinned by its sha256:
# - SEED's own static arm64 builds, from SEED's repository at the commit the
#   labs come from: md5collgen (MD5 Collision) and the Shellshock-vulnerable
#   bash 4.3 (Shellshock), at the paths SEED's handouts use.
# - rsh-redone 85-4 (Mitnick), from Debian 12, because Debian 13 dropped it.
#   Its packages come from the same snapshot.debian.org date as the rest.
seed_commit=8b961448e7929ff175ded62d9b557a3dcb9c9510
fetch() { # URL SHA256 FILE
	curl -fsSL --retry 5 -o "$3" "$1"
	echo "$2  $3" | sha256sum -c --quiet - || {
		echo "provision: $1 does not match its sha256" >&2
		exit 1
	}
}
dl=$(mktemp -d)
fetch "https://raw.githubusercontent.com/seed-labs/seed-labs/$seed_commit/category-crypto/Crypto_MD5_Collision/Labsetup-arm/md5collgen" \
	695cb15c167b89f566bba67ad6e9ff19c6d8ed30639099b346db309c54795f74 "$dl/md5collgen"
fetch "https://raw.githubusercontent.com/seed-labs/seed-labs/$seed_commit/category-software/Shellshock/Labsetup-arm/image_www/bash_shellshock" \
	948ad02d04396a8928545f3d18b392b78e34d96bdf23594f5a751a7fd160a650 "$dl/bash_shellshock"
install -m 0755 "$dl/md5collgen" /usr/local/bin/md5collgen
install -m 0755 "$dl/bash_shellshock" /usr/bin/bash_shellshock
rsh=https://snapshot.debian.org/archive/debian/$snapshot/pool/main/r/rsh-redone
fetch "$rsh/rsh-redone-client_85-4_arm64.deb" c3576cd49f26d8e02381f10f494befd4e9fc3a3a3a3432a9c580053435bf46cc "$dl/rsh-redone-client.deb"
fetch "$rsh/rsh-redone-server_85-4_arm64.deb" 22afeb60bba3fa705f79bf627c40a48ca205541ff5143d5454ae031c956609cc "$dl/rsh-redone-server.deb"
dpkg -i "$dl/rsh-redone-client.deb" "$dl/rsh-redone-server.deb"
rm -rf "$dl"
```

After the existing `update-inetd --enable telnet` line add:

```bash
# rsh-redone-server adds rshd and rlogind to inetd.conf. Only the Mitnick lab
# wants them, and its setup.sh runs an inetd with its own configuration.
update-inetd --disable shell
update-inetd --disable login
```

Before the long build, check the two snapshot URLs exist for the image's snapshot date. Read the date from unkernel's Debian image (as `provision.sh` does, from `/etc/apt/sources.list.d/debian.sources` in a guest booted with `bootVm({ distro: await debianImage() })`), then:

```bash
curl -fsSI "https://snapshot.debian.org/archive/debian/<DATE>/pool/main/r/rsh-redone/rsh-redone-server_85-4_arm64.deb" | head -n 1
```

Expected: `HTTP/2 200` (or a 3xx redirect that `curl -L` follows to a 200). If it is 404, report NEEDS_CONTEXT with the date.

- [ ] **Step 4: Disk tests, first failing on the old disk**

In `test/vm/disk.test.ts`:

1. Add a test after "has the tools the pilot labs use":

```ts
  test("has the tools the crypto, software and network labs use", async () => {
    await sh(m.vm, "for c in apache2ctl a2enmod a2ensite named named-checkconf rndc dig ent hexedit mtr conntrack arping ssh sshd rsh md5collgen bash_shellshock curl sudo watch sysctl; do command -v $c >/dev/null || { echo missing $c; exit 1; }; done");
    await sh(m.vm, "test -x /usr/sbin/in.rshd && test -x /bin/bash_shellshock");
    await sh(m.vm, "python3 -c 'import flask, socks'", { timeoutMs: 180_000 });
    await sh(m.vm, "test -e /usr/share/zoneinfo/America/New_York && test -d /etc/ssl/certs");
    await sh(m.vm, [
      "cd /tmp",
      "printf '#include <pcap.h>\\nint main(void) { return pcap_lib_version() ? 0 : 1; }\\n' > p.c",
      "gcc -o p p.c -lpcap && ./p",
    ].join(" && "), { timeoutMs: 180_000 });
    assert.equal(
      (await sh(m.vm, "sha256sum /usr/local/bin/md5collgen /usr/bin/bash_shellshock | cut -d' ' -f1")),
      "695cb15c167b89f566bba67ad6e9ff19c6d8ed30639099b346db309c54795f74\n948ad02d04396a8928545f3d18b392b78e34d96bdf23594f5a751a7fd160a650\n",
    );
  });

  test("bash_shellshock is vulnerable to Shellshock, and Debian's bash is not", async () => {
    const probe = (bash: string) => `env x='() { :;}; echo VULNERABLE' ${bash} -c 'echo ran'`;
    assert.equal(await sh(m.vm, probe("/bin/bash_shellshock")), "VULNERABLE\nran\n");
    assert.equal(await sh(m.vm, probe("/bin/bash")), "ran\n");
  });
```

2. In "starts no services at boot", also assert that none of `apache2`, `named` and `sshd` runs (`pgrep -x apache2 || pgrep -x named || pgrep -x sshd || true` prints nothing), and that `/etc/inetd.conf` has no enabled `shell` or `login` line:

```ts
    assert.equal(await sh(m.vm, "pgrep -x apache2 || pgrep -x named || pgrep -x sshd || true"), "");
    assert.doesNotMatch(await sh(m.vm, "cat /etc/inetd.conf"), /^(shell|login)\s/m);
```

In `test/vm/s5-compute.test.ts` add a test, using that file's existing machine (or its boot pattern if it has none shared), that times `md5collgen` three times on a fresh 64-byte prefix each, logs each time with `console.log`, checks each pair has the same `md5sum` and different bytes, and asserts each run is under 300 s (spec S5: under 5 minutes). Give it a timeout of 1,200,000 ms.

Run on the current disk: `node --test --test-concurrency=1 test/vm/disk.test.ts`
Expected: FAIL in the two new tests (missing `apache2ctl`; no `/bin/bash_shellshock`).

- [ ] **Step 5: Build the disk and run every VM test**

Outside the sandbox, in the background (it takes 35 minutes or more), and wait for it with the Monitor tool (an until-loop on the log) rather than polling:

```bash
node disk/build.ts > out/disk-build.log 2>&1
```

Expected at the end of the log: the new `disk.json` id and size. Then, outside the sandbox:

```bash
node scripts/build-labs.ts
node --test --test-concurrency=1 test/vm/*.test.ts
node --test --test-concurrency=1 solutions/test/*.test.ts
node --test test/*.test.ts
```

Expected: all pass. The pilots' tests prove the new packages broke nothing. Note the `md5collgen` times the S5 test printed.

- [ ] **Step 6: The spec**

In `docs/superpowers/specs/2026-12-17-webseed-design.md`:

- **5.1 Contents.** Replace the package bullets with the groups now in `packages.txt` (keep "apache2 with mod_ssl, php, mariadb-server" and "firefox-esr" as "later, with the web labs (M4)"). Replace the "Programs that `provision.sh` builds inside the guest from pinned sources" bullet with: SEED's own static arm64 `md5collgen` (installed as `/usr/local/bin/md5collgen`) and Shellshock-vulnerable bash 4.3 (`/bin/bash_shellshock`), downloaded from SEED's repository at the pinned commit; and Debian 12's `rsh-redone` 85-4, because Debian 13 has no rsh server; each pinned by sha256. In the "SEED's lab data" bullet, say that the DNS labs' BIND configurations and zone files come from SEED's repository (`lab-setup/ubuntu20.04-docker-images/seed-dns-arm/`) in the labs' own bundles, so only the web labs' data (Elgg, SQL Injection) remains to come from SEED's images.
- **5.3 Size.** Add a sentence with the new size, id and date.
- **5.4.** Add a paragraph "Found while planning the crypto, software and network labs (2026-12-20):" with: SEED's `bless` is not in Debian 13 (`hexedit` instead); Debian 13 has no rsh server (Debian 12's `rsh-redone`); `dnsutils` is now `bind9-dnsutils`; and the kernel facts in this plan's decision 7, in plain sentences.
- **9.** MD5 Collision's note: "`md5collgen` takes 7 to 70 s per collision in the guest (S5)", replaced by the figures you measured.
- **14.** S5's result: add the three `md5collgen` times, and change "partial pass" to "pass" if all were under 5 minutes.

- [ ] **Step 7: Commit**

```bash
git add disk/ labs/README.md test/vm/disk.test.ts test/vm/helpers.test.ts test/vm/s5-compute.test.ts docs/superpowers/specs/2026-12-17-webseed-design.md
git commit -m "feat(disk): packages and programs for the crypto, software and network labs

Co-Authored-By: <your model's line>"
```

---

## Lab tasks

Every lab task below follows `labs/README.md`, "Adding a lab" (Task 1, with Task 2's additions), including its Procedure. Each lists what is specific to its lab. In every lab task:

- **Files:** create `labs/<id>/` (`lab.json`, `intro.md`, `tasks/`, `setup.sh`, and as needed `files/`, `service/`, `build.sh`, `checks/`, `lib/`); create `test/vm/lab-<id>.test.ts`; create `solutions/<id>/` and `solutions/test/<id>.test.ts` in the private repository; modify spec section 9 (the lab's row) and, if needed, 5.4.
- **Interfaces:** consumes Task 2's disk and the `lab.sh` helpers (`seed_lab_files`, `seed_install`, `seed_in`, `seed_addr`, `seed_lan`, `seed_host`, `seed_link`, `seed_daemon`, `seed_wait_tcp`), `startLab` and `runCheck` from `src/vm/lab.ts`, and `putSolutions` and `waitCheck` from `solutions/test/helpers.ts`. Produces nothing later tasks use, except where a task says so.
- **SEED's handout** is `out/seed-labs-8b96144/<category>/<dir>/<dir>.tex`; read it in full first.

---

### Task 3: Lab: MD5 Collision

- **Lab:** `md5-collision`, crypto, faithful, no hosts. SEED dir `category-crypto/Crypto_MD5_Collision`.
- **From SEED:** nothing to copy: `md5collgen` is on the disk (Task 2). `files/` is not needed.
- **Terminals:** one, `seed@VM`. Welcome lines: `~/lab` is the work folder; `md5collgen` is installed; view files with `hexedit` or `xxd`; the generic instructions/Check/Export line.
- **Tasks:** one per SEED task (four). Checks:
  - `01`: some two different regular files under `~/lab` (any depth up to 3) have the same MD5. Hint names what is missing ("no two different files in ~/lab have the same MD5 hash yet").
  - `03`: some two different ELF executables under `~/lab` have the same MD5, and running them (as `seed`, 5 s each, with no input) prints different output.
  - `02` and `04`: no Check (`02` is an observation; `04`'s outcome cannot be told apart from `03`'s).
- **Differs from SEED** (in `intro.md`): `hexedit` instead of `bless` (no desktop); `md5collgen` takes up to a minute or two in the browser (give the times Task 2 measured).
- **Public test:** `md5collgen` makes a collision for a 64-byte prefix in `/tmp`; with that pair in `/tmp`, Checks `01` and `03` still fail (they look only in `~/lab`); Check `01` fails for two identical files and for two files with different hashes in `~/lab`; Check `03` fails for two colliding non-ELF files. The handout's C program for Task 3 compiles with GCC 14 (copy its listing into the test).
- **Solutions:** Tasks 1, 3 and 4 (Task 4's pair also passes Check `03`).

---

### Task 4: Lab: RSA Public-Key Encryption and Signature

- **Lab:** `rsa`, crypto, **adapted** (Task 6 uses a local server), address mode. SEED dir `category-crypto/Crypto_RSA`.
- **From SEED:** `Labsetup/bn_sample.c` and `Labsetup/Makefile` into `files/`.
- **Task 6's server.** `build.sh` makes, into `prebuilt/`, a three-level RSA chain with SHA-256 signatures: a root CA, an intermediate CA, and a server certificate for `www.example.org` (RSA 2048, valid for 3650 days, as real sites' chains look). `setup.sh` gives the server the address `10.9.0.80` (`seed_addr 10.9.0.80/24`), adds `10.9.0.80 www.example.org` to `/etc/hosts`, and runs `openssl s_server` on `10.9.0.80:443` with the server certificate and the intermediate as its chain (`seed_daemon`, then `seed_wait_tcp - 443 10.9.0.80`). So the handout's `openssl s_client -connect www.example.org:443 -showcerts` works unchanged.
- **Terminals:** one, `seed@VM`. Welcome: `cd ~/lab && make` builds `bn_sample`; Task 6's site is `www.example.org`.
- **Tasks:** six. Checks `01` to `04`, each reading an answer file the task text names: `~/lab/task1.txt` (the private key `d`), `~/lab/task2.txt` (the ciphertext), `~/lab/task3.txt` (the plaintext, as text), `~/lab/task4.txt` (the signature of the first message the handout gives). A hex answer is normalised (case, an optional `0x`, whitespace) before comparing. The check compares a SHA-256 of the normalised answer with a SHA-256 stored in the check script, never the answer itself. Tasks `05` and `06`: no Check.
- **Differs from SEED** (in Task 6's file): the server is a local stand-in, because the lab machine has no Internet; its chain has the same structure as a real site's. The answer files of Tasks 1 to 4 are WebSeed's addition, so Check can test them.
- **Public test:** `bn_sample` builds with the Makefile and runs; `openssl s_client -connect www.example.org:443 -showcerts` returns two certificates, and the server's verifies against the root with the intermediate; each Check rejects an empty file, a wrong value and a value with the wrong format.
- **Solutions:** Tasks 1 to 6 (Task 6: the manual signature check passes for the lab's certificate).

---

### Task 5: Lab: Hash Length Extension Attack

- **Lab:** `hash-length-extension`, crypto, faithful, address mode. SEED dir `category-crypto/Crypto_Hash_Length_Ext`.
- **Measure first:** with Debian 13's Flask 3.1, SEED's app accepts a length-extension request whose query has raw `%80` and `%00` bytes (send a hand-made forged request from a throwaway script). If Werkzeug rejects it, fix it in a WebSeed launcher, not in `lab.py` (students edit `lab.py` in Task 4).
- **From SEED:** `Labsetup-arm/image_flask/app/` into `files/image_flask/app/` (the students' copy: they read `LabHome/key.txt` and edit `www/lab.py`, as in SEED). Ignore the old `Code/` folder.
- **Server.** `10.9.0.80 www.seedlab-hashlen.com` in `/etc/hosts`, `seed_addr 10.9.0.80/24`. The Flask app runs as root from `/home/seed/lab/image_flask/app` (its `LabHome/` is relative to the working directory), on `10.9.0.80:80`, under `seed_daemon`, started by a small launcher in `lib/` that imports SEED's app unchanged and adds an `after_request` hook. The hook appends one line per request to a root-only log (`/var/log/seed/hashlen-requests.log`): the status, the raw query string, and whether the response body contains the content of `LabHome/secret.txt`. `setup.sh` installs `lib/restart-server` as `/usr/local/bin/restart-server` (`seed_install`), which restarts the server with the student's edited code; Task 4's text tells students to run `sudo restart-server` where SEED rebuilds the container.
- **Terminals:** one, `seed@VM`. Welcome: the server is `www.seedlab-hashlen.com`; its files are in `~/lab/image_flask/app`; `sudo restart-server` after editing.
- **Tasks:** four. Checks:
  - `03`: the request log has a request whose query contains `download=secret.txt` and a `%80` byte (padding), and whose response contained the secret.
  - `04`: the running server uses HMAC: the check, which reads the key from `LabHome/key.txt`, sends one request with a `sha256(key:message)` MAC, which must be refused, and one with an HMAC-SHA256 MAC, which must be accepted.
  - `01` and `02`: no Check.
- **Differs from SEED:** `sudo restart-server` instead of rebuilding the container.
- **Public test:** the server answers the handout's Task 1 request built with a correct MAC (computed in the test from `key.txt`), and refuses a wrong MAC; `length_ext.c` from the handout compiles against OpenSSL 3.5 (warnings allowed); Check `03` fails after a benign request; Check `04` fails with the unchanged `lab.py`; `restart-server` brings the server back within the setup budget.
- **Solutions:** Tasks 1, 3 and 4.

---

### Task 6: Lab: Padding Oracle Attack

- **Lab:** `padding-oracle`, crypto, faithful, address mode. SEED dir `category-crypto/Crypto_Padding_Oracle`.
- **From SEED:** `Labsetup-arm/manual_attack.py` into `files/`; `Container_Building/*` (the oracle sources) into `service/`. Fix `server.cpp`'s `execl` call, which lacks its terminating null pointer (`WebSeed:` comment).
- **Level 2's secret.** SEED keeps its real secret out of the repository. WebSeed's `build.sh` makes its own at build time: a random English-like sentence or a random token, at least 32 bytes, passed to SEED's `make` as `SECRET`, and writes only its SHA-256 to `prebuilt/level2.sha256`. The secret itself is in no file of this repository.
- **Server.** `seed_addr 10.9.0.80/24`; SEED's `server` (built by `build.sh` into `prebuilt/`, installed by `setup.sh`) runs as root under `seed_daemon` in the directory holding `padding_oracle_L1` and `padding_oracle_L2`, listening on ports 5000 and 6000; `seed_wait_tcp` for both.
- **Terminals:** one, `seed@VM`. Welcome: Level 1 is `nc 10.9.0.80 5000`, Level 2 `nc 10.9.0.80 6000`; `~/lab/manual_attack.py` is the starting point.
- **Tasks:** three. Check `03`: `~/lab/level2.txt` holds Level 2's plaintext (as text, a trailing newline ignored; the padding bytes removed); its SHA-256 equals `prebuilt/level2.sha256`. Task 3's text names the file. `01` and `02`: no Check.
- **Public test:** both ports answer as the handout shows (a ciphertext on connect; a valid-padding response for the original ciphertext and an invalid one for a flipped last byte); Check `03` fails for an empty file and for a wrong sentence.
- **Solutions:** Tasks 2 and 3 (Task 3 recovers the whole Level 2 plaintext through the oracle). Time the Level 2 attack and record it in the report; if it takes more than 10 minutes, note it in Task 3's text.

---

### Task 7: Lab: Public-Key Infrastructure (PKI)

- **Lab:** `pki`, crypto, **adapted**, address mode. SEED dir `category-crypto/Crypto_PKI`.
- **Measure first:** `openssl req -x509 -newkey rsa:4096` (Task 1) in the guest; record the time. If over a minute, say so in Task 1's text.
- **From SEED:** `Labsetup-arm/image_www/` files: the Apache site `bank32_apache_ssl.conf`, `index.html`, `index_red.html` and `certs/` (bank32 certificate and key, ModelCA). They go in `service/` (installed by `setup.sh` where SEED's Dockerfile puts them: `/etc/apache2/sites-available/`, `/var/www/bank32/`, `/certs/`), and a copy of the site file in `files/` for students to read. `Labsetup-arm/volumes/` is the students' work folder: `~/lab/volumes`.
- **Server.** `seed_addr 10.9.0.80/24`; `/etc/hosts`: `10.9.0.80 www.bank32.com`. `setup.sh` enables `ssl` and the bank32 site (`a2enmod`, `a2ensite`) and keeps Apache small (`mpm_event` with `StartServers 1` and a low `MaxRequestWorkers`), but does not start Apache: as in SEED, students start it (`service apache2 start`, or `apache2ctl start`) and type the key's passphrase. Check that `service apache2 start` works without systemd; if it does not, the task text uses `apache2ctl start`.
- **Terminals:** one, `seed@VM`. Welcome: work in `~/lab/volumes`; Apache serves `www.bank32.com`, start it with the handout's command.
- **Tasks:** six. Checks:
  - `01`: a `ca.crt` under `~/lab` is a self-signed certificate with `CA:TRUE`.
  - `02`: a `server.csr` under `~/lab` has a subject alternative name with at least three DNS names.
  - `03`: a `server.crt` under `~/lab` verifies against the student's `ca.crt` and has those names.
  - `04`: Apache, on `10.9.0.80:443`, serves for the first name in `server.crt` a certificate that verifies against the student's `ca.crt` with that host name (`openssl s_client -servername ... -CAfile ... -verify_hostname ... -verify_return_error`).
  - `06`: the same for `www.example.com`: the served certificate verifies against the student's CA for that name.
  - `05`: no Check.
- **Differs from SEED:** no browser. Students use `curl` and `openssl s_client`; "trust the CA" is `curl --cacert ca.crt`, or adding it to `/usr/local/share/ca-certificates` and running `update-ca-certificates`. Task 5 uses `www.example.com` mapped in `/etc/hosts`, since there is no real site to impersonate.
- **Public test:** after `apache2ctl start` with the passphrase (`dees`, from SEED's `certs/README.txt`), `curl --cacert` with ModelCA gets the green page from `https://www.bank32.com`; each Check fails on a fresh lab and for a certificate signed by ModelCA instead of the student's CA.
- **Solutions:** Tasks 1 to 6.

---

### Task 8: Lab: Transport Layer Security (TLS)

- **Lab:** `tls`, crypto, **adapted**, **netns** (decision 3). SEED dir `category-crypto/Crypto_TLS`.
- **From SEED:** `Labsetup-arm/volumes/` (`handshake.py`, `server.py`, `client-certs/`, `server-certs/`, `README.txt`) into `files/volumes/`. The shipped `server.py` listens on 4433 with `mycert.*`, while the handout's listing uses 443 and `server.*`: make the file match the handout and mark it `WebSeed:`.
- **Machines.** `seed_lan seednet 10.9.0.1/24` (the main namespace is SEED's VM, the victim of Task 3); hosts `client` `10.9.0.5`, `server` `10.9.0.43` and `proxy` `10.9.0.143`, each with a default route via `10.9.0.1`. The real web sites the handout visits are local stand-ins in the main namespace: `www.example.com` and `www.example.org` on `seed_addr` addresses of your choice outside `10.9.0.0/24`, each an `openssl s_server -www` (or a small Python HTTPS server) with its own certificate, signed by two different root CAs made by `build.sh`. `setup.sh` adds both roots to the system's trust store (`/usr/local/share/ca-certificates`, `update-ca-certificates`), so `/etc/ssl/certs` holds them as Task 1.b expects, and names the sites in `/etc/hosts`. `/etc/netns/proxy/hosts` gives the proxy its own name table for Task 3. For Task 3's second scenario (a real site with a login), a third stand-in, `www.example.net`, serves a login form over HTTPS.
- **Terminals:** `seed@VM`, `client`, `server`, `proxy`.
- **Tasks:** three (SEED's Tasks 1, 2 and 3, with their subtasks as headings). Checks:
  - `01`: `~/lab/volumes/client-certs` holds hash-named links or copies with which `openssl s_client -CApath` verifies both stand-in sites.
  - `02`: a TLS server answers on `10.9.0.43:443` with a certificate that verifies, for a name in its subject alternative name, against a CA certificate the student made (a `CA:TRUE` certificate under `~/lab`).
  - `03`: through the proxy (`curl --resolve <name>:443:10.9.0.143` with the student's CA), the stand-in site's page comes back.
- **Differs from SEED:** stand-in sites instead of the Internet; `curl` and `tcpdump` instead of a browser and Wireshark; netns hosts.
- **Public test:** `handshake.py` completes against both stand-ins from `client`; `/etc/ssl/certs` has both roots; the proxy host resolves names on its own; each Check fails on a fresh lab.
- **Solutions:** Tasks 1.b, 2.a to 2.c and 3.

---

### Task 9: Lab: Pseudo Random Number Generation

- **Lab:** `random-number`, crypto, **adapted**, no hosts. SEED dir `category-crypto/Crypto_Random_Number` (no `Labsetup`).
- **Time zone.** The handout's times are New York time (`date -d "2018-04-15 15:00:00" +%s` gives 1523818800). `setup.sh` sets the lab machine's zone to `America/New_York` (`/etc/localtime`, `/etc/timezone`), so Task 2's window is the handout's.
- **From the handout:** put its two listings in `files/` (the key generator of Task 1 and the `/dev/urandom` reader of Task 5), with GCC 14 fixes marked `WebSeed:`.
- **Terminals:** one, `seed@VM`.
- **Tasks:** five. Check `02`: `~/lab/key.txt` holds the key Task 2 finds (hex, normalised as in the RSA lab), compared by SHA-256. Other tasks: no Check.
- **Tasks 3 and 4 are rewritten.** Since Linux 5.6, `/dev/random` does not block once the pool is ready, and since 5.18 `entropy_avail` always reads 256 (the probe confirmed both here). Keep SEED's commands, then say what students will see instead and why, with a "Differs from SEED" box, and ask the questions that still apply (what a server that read `/dev/random` would have risked on an old kernel). Do not invent claims beyond this; link the kernel's `random(4)` manual page.
- **Public test:** the machine's zone is New York (`date -d "2018-04-15 15:00:00" +%s` prints `1523818800`); `ent` runs on 1 MB of `/dev/urandom`; both listings compile; Check `02` fails for an empty and a wrong key.
- **Solutions:** Task 2 (search the window in C or Python) and Task 5.

---

### Task 10: Lab: Environment Variable and Set-UID Program

- **Lab:** `environment-variable-setuid`, software, faithful, no hosts. SEED dir `category-software/Environment_Variable_and_SetUID`.
- **Measure first:** Task 6 relies on `/bin/sh` linked to zsh keeping root privilege in a Set-UID program's `system()`. With Debian 13's zsh 5.9, check whether a root Set-UID program calling `system("ls")` runs a fake `ls` from the caller's `PATH` with effective uid 0. If zsh drops privilege, find another shell on the disk that does not (and that SEED's point still holds with), use it in Task 6's text with a "Differs from SEED" box, and say why.
- **From SEED:** `Labsetup/myprintenv.c`, `myenv.c`, `catall.c`, `cap_leak.c` into `files/`.
- **Setup.** `setup.sh` creates a second ordinary account for Task 7, `user1`, password `dees`, if missing. It never changes `/bin/sh`: that is the students' step, and it persists, as on SEED's VM.
- **Terminals:** one, `seed@VM`.
- **Tasks:** nine. Check `06`: the check makes a temporary directory with its own `ls` that records its effective uid, then runs, as `seed` with `PATH` set to that directory first, every root-owned Set-UID ELF file under `~/lab`; it passes if one of them ran the check's `ls` as root. Its hint: no Set-UID root program in `~/lab` runs a program from your `PATH` as root yet. Other tasks: no Check.
- **Public test:** the four files compile with GCC 14; a Set-UID root program's `LD_LIBRARY_PATH` is dropped and `PATH` kept (Task 5's observation); Check `06` fails on a fresh lab and for a Set-UID program that is not root-owned.
- **Solutions:** Tasks 5, 6, 8 (Step 1) and 9.

---

### Task 11: Lab: Race Condition Vulnerability

- **Lab:** `race-condition`, software, faithful, no hosts. SEED dir `category-software/Race_Condition`.
- **Measure first:**
  1. Debian 13's `su` accepts the handout's `test` account line (the old DES hash with an empty password, Task 1). If not, Task 1 and the check use an account line whose hash is the `seed` account's (password `dees`), as the handout itself suggests as an option, with a "Differs" box.
  2. Time Task 2.B's attack (the reference solution: the `symlink`/`unlink` loop and `target_process.sh`) to success, on 2 CPUs and on 1 CPU (`startLab` with the lab's manifest edited in memory to `cpus: 1`), three runs each. If the median on 2 CPUs is over 10 minutes, widen the window within SEED's design (for example, Task 2.A's `sleep` kept at a smaller value) and say so in a "Differs" box; if it still fails, drop the lab.
- **From SEED:** `Labsetup/vulp.c` and `Labsetup/target_process.sh` into `files/`.
- **Setup.** `setup.sh` sets `fs.protected_symlinks=0` and `fs.protected_regular=0` on every boot (as the handout's environment setup does) and keeps a copy of the pristine `/etc/passwd` at `/var/lib/seed/passwd.orig`, made once.
- **Terminals:** one, `seed@VM`.
- **Tasks:** three (SEED's Tasks 1 to 3, with 2.A to 2.C and 3.A, 3.B as headings). Check `02`: `/etc/passwd` has a line with uid 0, other than `root`'s, that is not in `/var/lib/seed/passwd.orig`. Others: no Check.
- **Public test:** `vulp.c` compiles and runs Set-UID; the sysctls are 0 after setup; Check `02` fails on a fresh lab and for a new account line with a non-zero uid.
- **Solutions:** Tasks 2.B and 2.C; record the times in the report and in spec section 9's note.

---

### Task 12: Lab: Shellcode Development

- **Lab:** `shellcode`, software, faithful, no hosts. SEED dir `category-software/Shellcode`.
- **From SEED:** the arm64 files only: `Labsetup/arm/hello.s`, `mysh64.s`, `another_sh64.s`, `Makefile`, and `Labsetup/convert.py`, into `files/`. Not the amd64 files in `Labsetup/`, and not `arm/shellcode_arm64.md` (SEED's guideline, which holds complete code): link to it on GitHub, as the handout does.
- **Text.** The handout's listings and prose are amd64. Rewrite each for arm64: the arm64 files' listings, `as`/`ld` instead of `nasm`, `objdump -d` instead of `-Mintel`, arm64 registers and `svc`. The "Getting rid of zeros" section is rewritten for arm64 instructions (describe the techniques, not a finished program). Note that `ld --omagic` prints a warning about an RWX segment, and that it is expected.
- **Terminals:** one, `seed@VM`.
- **Tasks:** three. Checks assemble and link the student's source themselves (`as`, `ld --omagic`, in a temporary directory, as `seed`):
  - `01`: the student has built `~/lab/hello` (an ELF executable; SEED's source is given, so the source alone cannot pass) and it prints the greeting SEED's `hello.s` prints.
  - `02`: `~/lab/mysh64.s` builds with no zero byte in `.text` (`objcopy -O binary -j .text`) and, run, prints `hello` and a directory listing (Task 2.c); `~/lab/myenv64.s` builds with no zero byte and prints exactly the three variables of Task 2.d.
  - `03`: `~/lab/another_sh64.s` builds with no zero byte and prints `hello` and a directory listing.
- **Public test:** SEED's three files build with the Makefile; `mysh64` gives a shell (`echo $0` on stdin); SEED's unchanged `mysh64.s` fails Check `02` (it has zeros and runs a shell, not the command); `convert.py` runs.
- **Solutions:** Tasks 1 to 3.

---

### Task 13: Lab: Format String Attack

- **Lab:** `format-string`, software, faithful, **netns** (decision 3). SEED dir `category-software/Format_String`.
- **Measure first:** `Labsetup-arm/server-code/format.c` compiles with GCC 14 as SEED's Makefile asks (`-z execstack -static`, `-DBUF_SIZE=100`); in particular the `asm` that reads `x29`. Fix what fails in the code, marked `WebSeed:`.
- **Follow the Buffer Overflow (ARM64) lab** (`labs/buffer-overflow-arm64`) for everything the two labs share: servers in namespaces, programs built by `build.sh` into `prebuilt/`, line-buffered output (`setvbuf`) so what the servers print reaches their logs, logs at `/var/log/seed/fmt-server-N.log`, and the random environment length kept on the data disk so addresses stay the same across restarts.
- **Machines.** `seed_lan seednet 10.9.0.1/24` (the attacker); hosts `server-1` `10.9.0.5` and `server-2` `10.9.0.6`, each running SEED's `server` with `format-64` on port 9090, as SEED's arm64 Compose file does (both servers are 64-bit on arm).
- **From SEED:** `Labsetup-arm/server-code/` (`format.c`, `server.c`, `Makefile`) and `Labsetup-arm/attack-code/` (`build_string.py`, `exploit.py`) into `files/`. The Makefile's `install` target copies to `../fmt-containers`: change it to install into the servers' run directories and restart them (a helper like the Buffer Overflow lab's, if it has one), so Task 6's rebuilt program is what the servers run. `build_string.py`'s example uses 4-byte values: change it to 8 bytes.
- **Text.** All tasks use the 64-bit servers (SEED's arm note): rewrite the 32-bit narrative, 4-byte examples and stack-layout questions for arm64 (the return address is in `x30` and saved at `[x29+8]`). Task 5 is the same as Task 4 on `server-2`. Students read the server logs (`tail -f /var/log/seed/fmt-server-1.log`) where SEED shows the container console. Debian's GCC does not enable `-Wformat-security` by default; add `-Wformat -Wformat-security` to the Makefile so Task 6's warning appears, marked `WebSeed:`.
- **Terminals:** `seed@VM`, and a second `seed@VM` tab with welcome lines for the server log.
- **Tasks:** six. Checks read the server logs and never hard-code addresses:
  - `01`: a `format` child on either server ended without printing its "Returned properly" line after receiving input (a crash). If the log cannot show this, add a `WebSeed:` line to `server.c` that logs how each child ended.
  - `02`: the log shows the secret message's content printed (Task 2.B).
  - `03`: the log shows the target's value changed to the value Task 3.C asks for.
  - `04`: the server ran injected code: a file the shellcode's default command creates, or its output in the log (pick the outcome SEED's `exploit.py` produces; the task text must say what to look for).
  - `05`: the same as `04` on `server-2`.
  - `06`: the servers run a rebuilt `format` that prints a `%x` input literally.
- **Public test:** both servers answer on `10.9.0.5:9090` and `10.9.0.6:9090` and log the input's address, the secret's address and the target's value; a benign `hello` returns properly; `nc -lnv 9090` in the main namespace works (no port clash); each Check fails on a fresh lab.
- **Solutions:** Tasks 1 to 6, including a reverse shell for Task 4.

---

### Task 14: Lab: Shellshock Attack

- **Lab:** `shellshock`, software, faithful, address mode. SEED dir `category-software/Shellshock`.
- **From SEED:** `Labsetup-arm/image_www/vul.cgi`, `getenv.cgi` and `server_name.conf` into `service/`, with copies of the two CGI programs in `files/` for students to read. `bash_shellshock` is on the disk (Task 2).
- **Server.** `seed_addr 10.9.0.5/24` (`www.seed-server.com` in `/etc/hosts`) and `seed_addr 10.9.0.1/24`, so the attacker address of Task 4 exists. `setup.sh` installs the CGI programs in `/usr/lib/cgi-bin/` (mode 755, `#!/bin/bash_shellshock`), enables `cgid` and the site file, keeps Apache small, and starts Apache under `seed_daemon` in the foreground (`apache2 -DFOREGROUND` with `/etc/apache2/envvars` sourced), then `seed_wait_tcp - 80`. On later boots it does not overwrite a CGI program the student changed (Task 5).
- **Terminals:** `seed@VM`, and a second `seed@VM` tab whose welcome says it is for Task 4's listener (`nc -nv -l 9090`).
- **Tasks:** five. Checks:
  - `03`: a file owned by `www-data` exists in `/tmp` (made by an attack through the CGI, Task 3.C).
  - `04`: while the reverse shell is open, a process running as `www-data` has an established TCP connection to `10.9.0.1:9090`.
  - `05`: `/usr/lib/cgi-bin/vul.cgi` starts with `#!/bin/bash`, and the check's own Shellshock request to it, which would create a file, does not create it.
  - `01` and `02`: no Check.
- **Differs from SEED:** `curl` only (no browser for Task 2's first option); edit the CGI programs with `sudo` in `/usr/lib/cgi-bin/`.
- **Public test:** `curl http://www.seed-server.com/cgi-bin/vul.cgi` prints SEED's "Hello World"; `getenv.cgi` shows a `curl -A` user agent as `HTTP_USER_AGENT`; each Check fails on a fresh lab.
- **Solutions:** Tasks 3, 4 and 5.

---

### Task 15: Lab: Packet Sniffing and Spoofing

- **Lab:** `sniffing-spoofing`, network, faithful, netns. SEED dir `category-network/Sniffing_Spoofing`.
- **Machines.** As SEED's Compose file: `seed_lan seednet 10.9.0.1/24` (the main namespace is the attacker, `network_mode: host`); hosts `hostA` `10.9.0.5` and `hostB` `10.9.0.6`, default route via `10.9.0.1`, each running `inetd -i` (telnet). `/etc/hosts` names all three. Stand-ins for the Internet, said in "Differs from SEED": `seed_addr 8.8.8.8/32` in the main namespace, so Task 1.4's "existing host" answers; and, so Task 1.3's traceroute has more than one hop, a host `router` (`10.9.0.11` on `seednet`, and `192.168.60.11` on a second bridge `lan60` with `seed_link`, `ip_forward=1`) and a host `remote` `192.168.60.5` behind it, with routes both ways (the main namespace: `192.168.60.0/24 via 10.9.0.11`). The main namespace keeps `ip_forward=0`, so packets to `1.2.3.4` and `10.9.0.99` get no real answer.
- **From SEED:** `Labsetup-arm/volumes/` has only `.gitignore`. Put the handout's listings that students start from in `files/` (the Scapy sniffer, the libpcap `sniff.c` skeleton and the raw-socket sample), with GCC 14 fixes marked `WebSeed:`. In code samples, SEED's `br-<id>` interface is `seednet`.
- **Terminals:** `seed@VM` (attacker; welcome: sniff with `sudo python3 sniffer.py` or `sudo tcpdump -i seednet`; the C programs need `-lpcap`), `hostA`, `hostB`.
- **Tasks:** two (SEED's Task Sets 1 and 2; Tasks 1.1 to 1.4 and 2.1 to 2.3 as headings). Checks `01` and `02`, the same outcome: while the student's sniff-and-spoof program runs, `ping -c 2 -W 3` from `hostA` to `1.2.3.4` and to `10.9.0.99` both get replies. (The check cannot tell Scapy from C; the task text says so.)
- **Public test:** `hostA` pings `hostB`; `tcpdump -i seednet` in the main namespace sees that traffic; a Scapy `IP(src=...)/ICMP()` spoof from the main namespace reaches `hostA`; `traceroute`-style TTL probes from the main namespace to `192.168.60.5` see `10.9.0.11` first; the C skeletons compile with `-lpcap`; Checks `01` and `02` fail with nothing running.
- **Solutions:** Tasks 1.4 (Scapy) and 2.3 (C); both pass the Checks.

---

### Task 16: Lab: ARP Cache Poisoning Attack

- **Lab:** `arp-cache-poisoning`, network, faithful, netns. SEED dir `category-network/ARP_Attack`.
- **Machines.** `seed_lan seednet` (no address: in SEED no machine is in host mode here; the main namespace only watches the switch); hosts `hostA` `10.9.0.5`, `hostB` `10.9.0.6` and `hostM` `10.9.0.105` (SEED's A, B and M; the attacker is M). `inetd -i` (telnet) in `hostA` and `hostB`. `/etc/hosts` names all three.
- **From SEED:** `Labsetup-arm/volumes/` is empty; put the handout's Scapy skeleton in `files/`.
- **Terminals:** `hostM` first (welcome: this is the attacker, M; its MAC with `ip link show eth0`), then `hostA`, `hostB`, and `seed@VM` (welcome: watch the LAN with `sudo tcpdump -i seednet -n`).
- **Tasks:** three. Checks:
  - `01`: `hostA`'s neighbour entry for `10.9.0.6` has `hostM`'s MAC (any state but `FAILED` and `INCOMPLETE`).
  - `02`: at the same time, `hostA`'s entry for `10.9.0.6` and `hostB`'s entry for `10.9.0.5` both have `hostM`'s MAC.
  - `03`: no Check.
- **Public test:** A and B ping each other and learn each other's real MACs; `ip -n hostM link` shows M's MAC; telnet from A to B logs in as `seed`; Checks `01` and `02` fail on a fresh lab.
- **Solutions:** Tasks 1 (all three ways), 2 and 3.

---

### Task 17: Lab: ICMP Redirect Attack

- **Lab:** `icmp-redirect`, network, faithful, netns. SEED dir `category-network/ICMP_Redirect` (use `Labsetup-arm`: its attacker is in host mode).
- **Measure first:** build the machines below, send a spoofed ICMP redirect from the main namespace with Scapy (both a hand-made one and one that quotes a packet the victim really sent, as SEED's arm note says), and confirm that on the victim `ip route get 192.168.60.5` and `ip route show cache` name `10.9.0.111`. If Linux 7.3 accepts neither, drop the lab.
- **Machines.** `seed_lan seednet 10.9.0.1/24` (attacker) and `seed_lan lan60`. Hosts: `victim` `10.9.0.5` (`accept_redirects=1`; route `192.168.60.0/24 via 10.9.0.11`); `mal-router` `10.9.0.111` (`ip_forward=1`, `send_redirects=0` for `all`, `default` and `eth0`; route `192.168.60.0/24 via 10.9.0.11`); `router` `10.9.0.11` and `192.168.60.11` (`seed_link`, `ip_forward=1`, default via `10.9.0.1`); `host-b1` `192.168.60.5` and `host-b2` `192.168.60.6` (no default route; route `10.9.0.0/24 via 192.168.60.11`). Sysctls per host with `ip netns exec <host> sysctl -w`.
- **From SEED:** `Labsetup-arm/mitm_sample.py` into `files/`.
- **Terminals:** `seed@VM` (attacker), `victim`, `mal-router`, `host-b1`.
- **Tasks:** two. Check `01`: on `victim`, `ip route get 192.168.60.5` goes via `10.9.0.111`. `02`: no Check.
- **Public test:** `victim` reaches `host-b1` through `router` (`mtr -n -c 1 --report 192.168.60.5` lists `10.9.0.11`); `mal-router` forwards; Check `01` fails on a fresh lab.
- **Solutions:** Task 1 and Task 2's MITM.

---

### Task 18: Lab: Firewall Exploration

- **Lab:** `firewall`, network, **adapted** (Task 1 removed), netns. SEED dir `category-network/Firewall`.
- **Machines.** As SEED's Compose file: `seed_lan seednet 10.9.0.1/24` and `seed_lan lan60`; hosts `hostA` `10.9.0.5` (route `192.168.60.0/24 via 10.9.0.11`), `router` `10.9.0.11` and `192.168.60.11` (`seed_link`, `ip_forward=1`, default via `10.9.0.1`), `host1` to `host3` `192.168.60.5` to `.7` (default via `192.168.60.11`). `inetd -i` (telnet) in all five. `/etc/hosts` names them.
- **Task 1 is removed:** it writes kernel modules, and this kernel cannot load modules. The lab keeps SEED's task numbers (`02` to `05`); `intro.md`'s "Differs" box says why there is no Task 1. Leave out `Files/kernel_module` and `Files/packet_filter`.
- **Missing iptables matches** (decision 7): if a handout command needs `multiport`, `string` or another missing match, give the equivalent with supported rules and a "Differs" note.
- **Terminals:** `router` first (welcome: the firewall; `iptables -L -n -v`), `hostA`, `host1`, `seed@VM`.
- **Tasks:** four. Checks test reachability, never the rules:
  - `02`: Task 2.C's policy holds: from `hostA`, telnet to `192.168.60.5` connects and to `192.168.60.6` does not; from `host1`, telnet to `192.168.60.6` connects and to `10.9.0.5` does not. The task text says Check tests 2.C.
  - `03`: Task 3.B's policy holds: as `02`, except `host1` can now reach `10.9.0.5`'s telnet.
  - `04`: of 20 pings from `hostA` to `192.168.60.5`, 0.2 s apart, some but not all get replies.
  - `05`: UDP datagrams the check sends from `hostA` to `10.9.0.11:8080` arrive at each of `host1`, `host2` and `host3` (the check counts them with `tcpdump` in each host, so the students' `nc -luk 8080` listeners can stay).
- **Public test:** all hosts reach each other through `router` with no rules; `conntrack -L` works in `router`; the `limit` and `statistic` matches and `DNAT` load in `router`; each Check fails on a fresh lab.
- **Solutions:** Tasks 2.A to 2.C, 3.B, 4 and 5 (both `nth` and `random` modes).

---

### Task 19: Lab: Local DNS Attack

- **Lab:** `dns-local`, network, faithful, netns. SEED dir `category-network/DNS_Local`; SEED's DNS images in `lab-setup/ubuntu20.04-docker-images/seed-dns-arm/`; the handout's shared parts in `common-files/DNS/`.
- **Measure first**, in this order, and drop the lab if any fails:
  1. BIND 9.20 runs SEED's configurations after the needed fixes: `dnssec-enable` is gone (removed in BIND 9.18); check `query-source port 33333` with `named-checkconf` and use what 9.20 accepts for a fixed source port; drop `listen-on-v6` (no IPv6).
  2. A stand-in for the Internet's name servers: a host `internet` on the outside LAN, running one `named` with views selected by destination address (`match-destinations`), so it answers as the root, the `com` and `net` servers, and `example.com`'s and `example.net`'s own servers, each on its own address. The local server's root hints point at the stand-in root. From `user`, `dig www.example.com` resolves through `local-server` with a real delegation chain.
  3. The race (decision 8). Answers from `example.com`'s stand-in server arrive after a fixed delay (a small UDP relay in front of its `named`, in the `internet` host, started by `setup.sh`). Pick the delay so the reference Scapy spoofer, run from the main namespace on `seednet`, wins at least 4 of 5 tries; record it.
  4. Memory: the three `named` processes plus Scapy stay within the 1024 MiB budget, with room to spare.
- **Machines.** `seed_lan seednet 10.9.0.1/24` (the attacker) and `seed_lan extnet 10.8.0.1/24` (SEED's outside network); hosts `user` `10.9.0.5`, `local-server` `10.9.0.53`, `attacker-ns` `10.9.0.153`, `router` `10.9.0.11` and `10.8.0.11` (`seed_link`, `ip_forward=1`, `MASQUERADE` out of `eth1` as SEED's router does), and `internet` on `extnet`. Default routes via `10.9.0.11` for the LAN hosts and via `10.8.0.1` for `router`. Each `named` has its own configuration, working directory, pid file and session key under `/srv/<host>/`, run by `seed_daemon`. `user`'s resolver is `/etc/netns/user/resolv.conf` (`nameserver 10.9.0.53`). `/etc/hosts` names the LAN hosts (telnet-free, but tools do reverse lookups).
- **From SEED:** `Labsetup-arm/volumes/dns_sniff_spoof.py` into `files/volumes/` with its interface changed to `seednet` (`WebSeed:`); the images' `named.conf*` and zone files into `service/`, with the fixes above marked `WebSeed:`. Keep SEED's zone contents for `attacker32.com` and the attacker's `example.com`.
- **Text.** SEED's handout plus `common-files/DNS/summary_of_config.tex` and `setup_testing.tex`. The step that adds `tc ... netem delay` on the router is replaced by a "Differs" box (decision 8). `rndc` commands run in `local-server`'s tab.
- **Terminals:** `seed@VM` (attacker), `user`, `local-server`, `attacker-ns`.
- **Tasks:** five. Checks:
  - `01`: while the student's program runs, `dig www.example.com` from `user` returns an address other than the stand-in's real one.
  - `02`: `local-server`'s cache (`rndc dumpdb -cache`) holds `www.example.com` with an address other than the real one. The check never flushes the cache.
  - `03`: the cache holds `example.com`'s NS as `ns.attacker32.com`.
  - `04` and `05`: no Check.
- **Public test:** from `user`, `www.example.com` resolves to the stand-in's real address; `dig @10.9.0.153 www.example.com` gives the attacker zone's answer; `ns.attacker32.com` resolves through `local-server`'s forward zone; `rndc dumpdb -cache` writes SEED's dump path; the main namespace sees `local-server`'s queries on `seednet`; each Check fails on a fresh lab.
- **Solutions:** Tasks 1, 2, 3 (and 4 and 5's packets).
- **Produces:** the stand-in design and files, which Tasks 20 and 21 copy (labs are self-contained).

---

### Task 20: Lab: DNS in a Box

- **Lab:** `dns-in-a-box`, network, netns. SEED dir `category-network/DNS_in_a_Box` (only `Labsetup/`; no arm version is needed, as its images only run BIND). If the lab has no page on seedsecuritylabs.org, `seed` is its directory on GitHub at the pinned commit.
- **Measure first:** each host needs its own `/etc/bind`, since students edit it. Check that `ip netns exec` mounts a directory `/etc/netns/<host>/bind` over `/etc/bind` for that host (and so for `seedsh` and the host's terminal), that `named` started that way reads it, and that two hosts' `named` processes can run at once with per-host working directories, pid files and session keys set in each host's `named.conf.options`. If per-host `/etc/bind` cannot work, drop the lab.
- **Machines.** As SEED's Compose file (read `Labsetup/docker-compose.yml`): one LAN, a host per DNS server the handout builds (the `example.edu` name server, the `edu` server, the root server, the local DNS server) and the VM as the main namespace. Names within the host-name rule.
- **Tasks:** one per SEED task (its numbering skips Task 3: keep SEED's numbers). Checks test the servers' answers with `dig`, never their files: `01` the `example.edu` server answers authoritatively for its records; `02` the `edu` server delegates `example.edu`; `04` the root server delegates `edu`; `05` the local server resolves `www.example.edu` recursively from the root; `06` the main namespace resolves it through the local server. Task `07`: no Check.
- **Text.** Where the handout starts or restarts `named` in a container, give the command for the host's terminal; say it in a "Differs" box if it is not the handout's.
- **Public test:** the per-host `/etc/bind` works for two hosts at once; each Check fails on a fresh lab.
- **Solutions:** every task with a Check.

---

### Task 21: Lab: Remote DNS Cache Poisoning (Kaminsky)

- **Lab:** `dns-remote`, network, netns. SEED dir `category-network/DNS_Remote`. Spec status today: later.
- **Measure first:** with the Task 19 stand-in (copied), the reference Kaminsky attack (SEED's `attack.c` hybrid, run from the main namespace) poisons `local-server`'s cache within 10 minutes in 2 of 3 runs, with the stand-in `example.com` server's delay at most 200 ms (about real-world latency; record the value). Also measure `attack.c`'s spoofed packets per second over `seednet`. If it fails, drop the lab with the measured reason.
- **Machines.** As SEED's Compose file: `seed_lan seednet 10.9.0.1/24` (attacker); hosts `user` `10.9.0.5`, `local-server` `10.9.0.53`, `attacker-ns` `10.9.0.153`; the Task 19 stand-in for the Internet, reached through a router as in Task 19 (SEED has no router here; say so in "Differs"). The handout's honour rule stands: the attacker must not sniff the LAN.
- **From SEED:** `Labsetup-arm/Files/attack.c` into `files/`; the DNS images' files as in Task 19.
- **Tasks:** five. Checks: `04`: the cache holds `example.com`'s NS as `ns.attacker32.com`; `05`: from `user`, `dig www.example.com` and `dig @ns.attacker32.com www.example.com` give the same address, the attacker zone's. Others: no Check.
- **Public test:** `attack.c` compiles; `user` resolves `www.example.com` to the real stand-in address; each Check fails on a fresh lab.
- **Solutions:** Tasks 2 to 5.

---

### Task 22: Lab: VPN Tunneling

- **Lab:** `vpn-tunnel`, network, netns. SEED dir `category-network/VPN_Tunnel`. Spec status today: later.
- **Measure first:** SEED's `tun.py` creates `tun0` in a host; the reference `tun_client.py` and `tun_server.py` carry a ping and a telnet session from the client to `192.168.60.5` (Tasks 4 and 5); a TAP device answers `arping` (Task 9). Drop the lab if any fails.
- **Machines.** Both of SEED's Compose files at once (`docker-compose.yml` and Task 8's `docker-compose2.yml`), since they share the server-side router: `seed_lan seednet 10.9.0.1/24` (the Internet's gateway), `seed_lan lan60`, `seed_lan lan50`; hosts `client` `10.9.0.5`, `router` `10.9.0.11`/`192.168.60.11`, `host1` `192.168.60.5`, `host2` `192.168.60.6`, and for Task 8 `crouter` `10.9.0.12`/`192.168.50.12`, `hosta` `192.168.50.5`, `hostb` `192.168.50.6`. Forwarding and routes as SEED's files set them. `inetd -i` (telnet) in `host1`, `host2`, `hosta`, `hostb`.
- **From SEED:** `Labsetup-arm/volumes/tun.py` into `files/volumes/`.
- **Tasks:** nine. Checks: `04`: from `client`, `ping 192.168.60.5` gets replies (it cannot without a tunnel); `05`: from `client`, a TCP connection to `192.168.60.5:23` gets the telnet banner; `07`: `host1` has no default route and still answers `client`'s ping; `08`: from `hosta`, `ping 192.168.60.5` gets replies. Others: no Check.
- **Public test:** Task 1's reachability facts (client reaches the router; the router reaches `host1`; the client cannot reach `host1`); a TUN device can be created in `client`; each Check fails on a fresh lab.
- **Solutions:** Tasks 2 to 5, 7, 8 and 9.

---

### Task 23: Lab: VPN

- **Lab:** `vpn`, network, netns. SEED dir `category-network/VPN` (no `Labsetup`: SEED leaves the environment to students). Students write a TLS VPN in C.
- **Machines.** Task 1's "VM setup" is done by the lab, in the shape of Task 22's first network: `seed_lan seednet 10.9.0.1/24`, `seed_lan lan60`; hosts `client` `10.9.0.5` and `client2` `10.9.0.6` (two clients, for Task 6), `server` `10.9.0.11`/`192.168.60.11` (the VPN server and gateway, `ip_forward=1`), `host-v` `192.168.60.5` (telnet). The "Differs" box explains the namespaces in place of VMs.
- **Text.** The handout's guidelines (TLS with OpenSSL, the shadow file, pipes, `select`) apply as written; Wireshark is `tcpdump`. Server certificates: students make their own CA as in the PKI lab.
- **Tasks:** one per SEED task. Checks: `02`: from `client`, `ping 192.168.60.5` gets replies; `03`: while it does, the tunnel's traffic on `seednet` is TLS (the check captures a few packets between `10.9.0.5` and `10.9.0.11` and finds TLS records, not the inner ICMP). Others: no Check.
- **Public test:** the machines' reachability (client to server, server to `host-v`, not client to `host-v`); TUN in `client` and `server`; OpenSSL headers present (`gcc -lssl -lcrypto` builds a TLS hello world); each Check fails on a fresh lab.
- **Solutions:** Tasks 2 to 6 (a small TLS VPN in C).

---

### Task 24: Lab: Mitnick Attack

- **Lab:** `mitnick`, network, netns. SEED dir `category-network/Mitnick_Attack`. Spec status today: later.
- **Measure first:** with the hosts below, `rsh x-terminal date` from `trusted` as `seed` works once `.rhosts` names `10.9.0.6`; the reference attack (Scapy, from the main namespace) creates `/tmp/xyz` on X-Terminal with `trusted` muted. Drop the lab if rshd does not work.
- **Machines.** `seed_lan seednet 10.9.0.1/24` (attacker); hosts `x-terminal` `10.9.0.5` and `trusted` `10.9.0.6` (SEED's X-Terminal and Trusted Server). Each runs an `inetd -i` with a lab configuration file that enables `shell` (rshd) only (the disk keeps it disabled in `/etc/inetd.conf`, Task 2). `/etc/hosts` names the three, with SEED's names too. Muting the trusted server is `ip link set eth0 down` in its tab (the "Differs" box: SEED stops its container).
- **Tasks:** one per SEED task, Task 0 (`.rhosts`) kept as SEED numbers it. Checks: `02`: `/tmp/xyz` exists, owned by `seed`, newer than the lab's setup (the handout's outcome; the hint says what is missing); `03`: `/home/seed/.rhosts` contains `+ +` and `rsh 10.9.0.5 date` from the main namespace as `seed` succeeds.
- **Public test:** rsh with `.rhosts` from `trusted` (then remove `.rhosts`); X-Terminal's permanent ARP entry can be set (`arp -s`); each Check fails on a fresh lab.
- **Solutions:** Tasks 1 to 3.

---

### Task 25: Lab: Firewall Evasion

- **Lab:** `firewall-evasion`, network, **adapted** (Task 2.2 needs a browser), netns. SEED dir `category-network/Firewall_Evasion`. Spec status today: later.
- **Measure first:** (1) `setup.sh` with seven hosts, two `sshd` and the `inetd`s finishes within the 10 s budget; (2) `ssh root@192.168.20.99` with a password works from `hostA` (no systemd or logind: if PAM gets in the way, `UsePAM no` with password login is the change, noted); (3) `ssh -w 0:0` creates `tun0` at both ends inside the namespaces. Drop the lab if any fails.
- **Machines.** As SEED's Compose file: `seed_lan extnet 10.8.0.1/24` (the main namespace is the Internet's gateway) and `seed_lan intnet`; hosts `hosta` `10.8.0.99`, `hosta1` `10.8.0.5`, `hosta2` `10.8.0.6`, `hostb` `192.168.20.99`, `hostb1` `192.168.20.5`, `hostb2` `192.168.20.6`, `router` `10.8.0.11`/`192.168.20.11`; routes, forwarding and the router's `iptables` rules exactly as SEED's file sets them. `inetd -i` in all seven; `sshd` in `hosta` and `hostb` with SEED's `Hosts/sshd_config` (from `service/`), each with its own pid file; root password `dees` as the handout assumes. The blocked web sites are stand-ins in the main namespace: `www.example.com` on `93.184.216.34` (SEED's blocked range) and two more sites for Task 0, served by one small HTTP server, named in `/etc/hosts`.
- **From SEED:** `Labsetup-arm/socks_client.py` into `files/`.
- **Tasks:** one per SEED task; Task 2.2 removed (Firefox) with a "Differs" box. Checks: `01`: a TCP connection from `hosta1` to a port on `hosta` that an `ssh -L` forwards reaches `hostb1`'s telnet banner (the check finds the port from the running `ssh`); `02`: through the SOCKS port an `ssh -D` opened on `hosta`, `curl --proxy socks5h://...` gets `www.example.com`'s page; `03`: from `hosta`, a TCP connection to `192.168.20.5:23` gets the telnet banner (Task 3.1's VPN). Others: no Check.
- **Public test:** from `hostb1`, `www.example.com` is blocked and another site is not; `ssh` from `hosta` to `hostb` reaches a shell; each Check fails on a fresh lab.
- **Solutions:** Tasks 0 to 3.

---

### Task 26: Verify everything, and the spec

**Files:**
- Modify: `docs/superpowers/specs/2026-12-17-webseed-design.md` (sections 9 and 14), `README.md` if it lists labs.

- [ ] **Step 1: Every suite, outside the sandbox**

```bash
./node_modules/.bin/tsc --noEmit
./node_modules/.bin/tsc --noEmit -p site/client
node --test test/*.test.ts
node scripts/build-labs.ts
node --test --test-concurrency=1 test/vm/*.test.ts
node --test --test-concurrency=1 solutions/test/*.test.ts
node site/build.ts
node --test --test-concurrency=1 test/web/*.test.ts
```

Expected: all pass, including every lab's smoke, budget and browser-budget test. Record the total time of `test/vm` and `test/web`, which CI also runs.

- [ ] **Step 2: The spec**

- **Section 9:** every row matches its lab's `lab.json` (status, hosts) and states what students see differently. Labs dropped by a task are in the "Dropped" table with the measured reason. Add DNS in a Box and VPN (or their Dropped rows); add Firewall VPN to "Dropped" ("Unpublished by SEED, which replaced it with Firewall Evasion"); move DNS Rebinding to the web labs as gated (it needs a browser; Plan 4).
- **Section 14:** under M2 and M3, a dated results paragraph: labs shipped, labs dropped and why, and the measured figures the lab tasks recorded (`md5collgen`, the race, the padding oracle, DNS delays, Kaminsky time, setup times of the largest network labs).

- [ ] **Step 3: Commit**

```bash
git add docs/superpowers/specs/2026-12-17-webseed-design.md README.md
git commit -m "docs: the crypto, software and network labs in the spec

Co-Authored-By: <your model's line>"
```
