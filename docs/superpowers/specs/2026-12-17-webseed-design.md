# WebSeed: SEED labs in the browser on unkernel

Status: draft for review. Written 2026-12-17, revised 2026-12-18 (independent website, everything inside unkernel, lightweight and fast as requirements).

## 1. Goal

WebSeed is an independent website where students do SEED Security Labs with nothing to install. Each lab page boots a Linux machine inside the student's browser with [unkernel](https://github.com/pithings/unkernel). The lab's tools and services are ready, next to the lab's instructions. Students can check their progress task by task and export their work for submission.

The site is served as static files by GitHub Pages from its own GitHub organization, `webseed-labs`, at `https://webseed-labs.github.io/`. The professor's personal site links to it from its Teaching page.

### Requirements

- **R1. Everything runs inside unkernel.** Every program a lab uses runs in the unkernel guest: services, attack tools, compilers, the lab's web browser, setup, checks and export packaging. The web page only hosts unkernel and shows its terminals and windows.
- **R2. Nobody installs anything.**
  - Students install nothing: no software, browser extensions or local tools. Inside the guest they never run `apt`, `pip` or `npm`. The guest has no network, and every dependency is already on the disk.
  - Maintainers install nothing either. GitHub Actions builds the disk and deploys the site, and the disk's provisioning and packing run inside unkernel. Changing a lab means editing files in the repo.
- **R3. Lightweight.** Build no mechanism the labs do not need. That rules out containers, a container runner, a UI framework, a server, web fonts, analytics and machine snapshots. A lab that cannot meet R1 to R4 with plain processes, plus bare network namespaces where it needs separate network stacks, is dropped.
- **R4. Fast.** The page meets the budgets in section 10, measured in CI and on a reference laptop.
- **R5. Self-contained.** The site requests nothing from any host but its own origin.

### Non-goals

- Grading that cannot be faked. Everything runs on the student's machine, so checks give feedback, not proof. Lab reports stay the assessed artefact, as in SEED.
- LMS integration (LTI, grade passback).
- Labs that need x86, a vulnerable kernel, real CPU side channels or an Internet-scale topology (section 9 lists them).

## 2. Decisions

| Decision | Choice | Why |
|---|---|---|
| Lab scope | Crypto, software, network and web categories | The course needs all four |
| Overall approach | One plain Linux per lab, everything as ordinary processes | R3. Docker and a namespace container runner were rejected. |
| Several hosts | Bare network namespaces (`ip netns`), only in labs that need separate network stacks | A namespace costs a few KB and no boot time. One network stack has one ARP cache and one routing table, so ARP, ICMP redirect and similar labs cannot work without them. |
| Operating system | unkernel's stock Debian 13 disk, with SEED's tools added | Lightest to maintain: reuses the disk unkernel ships and tests. Costs some fidelity against SEED's Ubuntu 22.04 (section 5.4). |
| Website | Independent site from its own GitHub organization at `webseed-labs.github.io`, linked from the personal site's Teaching page | Its own origin and identity. It is separate from the personal site's storage and service workers, and its URL does not depend on a personal account. |
| Assessment | Per-task Check buttons, plus Export of the student's files, shell history and check results | Instant feedback, plus something to attach to a lab report |
| Student devices | Students' own laptops, 8 GB RAM or more, current Chrome, Edge, Firefox or Safari | Sets the memory budget |
| Page technology | Static HTML generated at build time, one small TypeScript client bundle, system fonts | R3, R4, and instructions that read without JavaScript |

## 3. Constraints

From unkernel (checked in its source, 2026-12-17):

- User programs are aarch64 (arm64). x86 programs run only through box64 or qemu-user, which is too fragile for exploit labs.
- The kernel has network namespaces, veth, bridges, dummy interfaces, `AF_PACKET`, netfilter with iptables and nftables, and TUN. It has no loadable modules and no IPv6.
- The emulated CPU enforces non-executable pages (`src/emu/kwemu.zig`, the `.exec` case of the page walk). ASLR is the normal `kernel.randomize_va_space` sysctl, set to 0 at boot.
- The root file system is an overlay: one read-only distro disk (label `kwroot`) under the changes kept on a data disk (label `kwdata`, `/data/distros/<name>/upper`).
- In the browser, the guest reaches the Internet only through a Wisp proxy. With `net` left out, the guest has no outside network at all.
- In worker mode, each disk is given to the SDK as a single URL (`{ kind: "http", url }`). Custom block devices cannot cross to the worker.
- A persistent data disk is the caller's to guard: two tabs must not open it at once.
- Firefox on unkernel's Debian needs 2 GiB of guest memory. Its first window took 45 to 65 s with a new profile, and 24 s for a second start (`.agents/web.md`, measured 2026-11-22).
- The page loads about 10 MB before the kernel starts, and the kernel reaches `/init` about 70 ms after starting (README, measured 2026-11-14).

From GitHub Pages:

- Pages serves HTTP range requests (checked: `206` with `content-range`, 2026-12-17). unkernel's `ignoreValidator` option exists for a Pages ETag quirk.
- The 100 MB per-file limit applies to git pushes only. Deploying with `upload-pages-artifact` and `deploy-pages` has no per-file limit ([tested with a 110 MB file](https://github.com/DataDog/datadog-api-client-go/pull/4699)). The supported total site size is 1 GB.
- Bandwidth has a soft limit of 100 GB a month.
- No custom HTTP headers, so the COOP and COEP headers come from a service worker.
- Pages on a free organization needs a public repository.

From the personal site (`PRODUCT.md`, `README.md`, `scripts/check-build.ts`):

- Content lives in typed data files.
- First person, plain Australian English, no inflated claims.
- The link to WebSeed is an absolute URL to another origin. The build check ignores absolute URLs, and a link is not a request, so the site's "no third-party requests" rule holds.

From SEED:

- SEED's ARM64 port status ([Lab_Testing.md](https://github.com/seed-labs/seed-labs/blob/master/lab-setup/apple-arm/Lab_Testing.md)) is the starting filter for which labs work on arm64.
- Lab materials are under CC BY-NC-SA 4.0.

## 4. Architecture

```
https://webseed-labs.github.io/   repo webseed-labs/webseed-labs.github.io, deployed by GitHub Actions
├── index.html                    home: what WebSeed is, requirements, lab catalogue
├── labs/<id>/index.html          one page per lab: instructions | workspace
├── labs/<id>/bundle.json         the lab package, mounted into the guest
├── disk/seed-<hash>.erofs        the one disk every lab boots
├── sdk/…                         unkernel SDK, kernel wasm, renderers
├── licenses.html                 licences and attribution
└── sw.js                         service worker: COOP/COEP only

thepatrickstar.github.io/teaching/   one link to https://webseed-labs.github.io/
```

What happens when a student opens a lab:

1. The page arrives with the instructions already in the HTML.
2. The client registers `sw.js`. On the first visit, the page reloads once so it is cross-origin isolated.
3. `checkSupport()` runs. If it fails, a banner names what is missing, and the instructions stay usable.
4. The page takes a Web Lock named `webseed:<lab-id>`. If another tab holds it, the page says the lab is open elsewhere and stops.
5. It calls `createKernel` with these options:
   - `worker: true`, with `cpus` and `memoryMiB` taken from `lab.json`
   - `distro`: the disk URL
   - `disks: [{ kind: "data", template: "bundled", backend: "opfs", name: "seed-<lab-id>" }]`
   - `mounts: { "/opt/seed/lab": <the lab bundle, read-only> }`
   - no `net`
6. The page runs `/opt/seed/lab/setup.sh` as root in the guest, alongside the shells, which do not wait for it. Its output goes to the first terminal only if it fails.
7. It opens the terminals listed in `lab.json`. Web labs also start Firefox in the guest and show its window in a Browser pane.
8. Check and Export run programs in the guest through `vm.exec()` (section 8).

### Repository layout

```
webseed-labs.github.io/
├── disk/
│   ├── packages.txt          Debian packages
│   ├── provision.sh          runs as root inside unkernel's Debian at build time
│   ├── pack.sh               runs inside the guest: packs Debian + changes into seed.erofs
│   ├── build.ts              drives unkernel under Node in CI: boot, provision, pack
│   ├── sources/              pinned source hashes for what provision.sh builds
│   └── rootfs/               files copied into the disk (seedsh, seedhosts, seed net helpers)
├── labs/<id>/                one lab package each (section 6)
├── site/
│   ├── build.ts              renders the home page, lab pages and licences to static HTML
│   ├── client/               boot.ts, terminals.ts, tasks.ts, export.ts and their helpers; browser.ts (web labs, Plan 4)
│   ├── sw.js
│   └── style.css             one small stylesheet, system fonts
├── test/
└── .github/workflows/        ci.yml, deploy.yml
```

Each client module has one job:

| Module | Does | Uses |
|---|---|---|
| `boot.ts` | Support check, isolation, tab lock, `createKernel`, progress, `setup.sh` | SDK |
| `terminals.ts` | Terminal tabs, one `vm.spawn()` session each | SDK, `@wterm/dom` |
| `browser.ts` | The Browser tab: shows the guest Firefox's window for web labs. A chunk of its own (with wland's JavaScript), loaded only by web labs, which also load wland's compositor as `wland-<sha256-12>.wasm`. | SDK, `wland` |
| `tasks.ts` | Check buttons and stored results | `vm.exec()` |
| `export.ts` | Asks the guest to build the export archive and offers it as a download | `vm.exec()` |

## 5. The disk

### 5.1 Contents

A single disk, `seed.erofs`, shared by every lab. It holds unkernel's stock Debian 13 with these additions:

- Packages from `disk/packages.txt`:
  - Compiling and debugging: build-essential, gdb, libssl-dev
  - Python for attack scripts: python3-pycryptodome, python3-scapy, python3-flask, python3-socks
  - SEED's handout tools: openssl, zsh, xxd, nano, ent, hexedit (SEED's `bless` is not in Debian 13)
  - Networking: iproute2, iptables, tcpdump, netcat-openbsd, telnet, an inetd with telnetd, libpcap-dev, mtr-tiny, conntrack, iputils-arping, openssh client and server
  - DNS and web servers: bind9, bind9-utils, bind9-dnsutils, apache2
  - Web labs (M4): firefox-esr with fonts-dejavu-core and fontconfig, and no Mesa: Firefox draws in software into shared memory, so the disk has no GL drivers. libapache2-mod-php8.4 and PHP 8.4 (cli, mysql, gd, mbstring, xml, curl, zip, intl, opcache); mariadb-server and mariadb-client (SEED's MySQL); python3-websockets, because the Checks' victim speaks WebDriver BiDi
- User `seed`, password `dees` as in SEED, with passwordless sudo. Lab paths in SEED's handouts (`/home/seed/...`) therefore stay the same. unkernel's own `user` account stays.
- Programs Debian 13 lacks, each pinned by sha256 in `provision.sh`:
  - SEED's own static arm64 `md5collgen` (installed as `/usr/local/bin/md5collgen`) and Shellshock-vulnerable bash 4.3 (`/bin/bash_shellshock`), downloaded from SEED's repository at the pinned commit
  - Debian 12's `rsh-redone` 85-4 client and server (for the Mitnick lab), because Debian 13 has no rsh server
- SEED's lab data that SEED keeps only inside a Docker image: the Elgg site (Elgg 3.3.3) of the XSS and CSRF labs, at `/var/www/elgg` as SEED's arm64 image `handsonsecurity/seed-elgg:original-arm` has it. `disk/images.json` names the image, its manifest and the layer by sha256 digest. At build, `disk/images.sh` (run by `provision.sh`) fetches that layer from Docker Hub inside the guest with `curl`, with no Docker, checks its sha256, and unpacks only `var/www/elgg`. It then applies `disk/elgg/php84.diff`, the three small fixes Elgg needs on PHP 8.4 (section 5.4). Labs write only their own changed files over the tree; the root is an overlay, so the tree costs a lab's data disk nothing. `disk.json` records the image, manifest and layer. The DNS labs' BIND configurations and zone files come from SEED's repository (`lab-setup/ubuntu20.04-docker-images/seed-dns-arm/`) in the labs' own bundles. SQL Injection's app and database are in SEED's repository too (`Labsetup-arm/`), so Elgg is the only data that comes from SEED's images.
- Apache on its default event MPM, without PHP. Installing `libapache2-mod-php8.4` switches Apache to the prefork MPM with PHP, and `provision.sh` switches it back, so the labs that already use Apache (PKI, Shellshock) get the Apache they were tested with. The web labs switch to prefork with PHP in their own `setup.sh`.
- Small helpers in `/usr/local` (section 7): `seedsh`, `seedhosts`, and the shell library `/usr/local/lib/seed/lab.sh` that every `setup.sh` sources.
- Shell defaults for `seed` and `root`: history appended after every command (`PROMPT_COMMAND='history -a'`), so Export always has it.
- No services enabled. unkernel's Debian has no systemd, so nothing runs at boot unless a lab's `setup.sh` starts it. MariaDB keeps the data directory its package made, `/var/lib/mysql`.
- No Firefox profile made at build. A web lab's profile is `/home/seed/.mozilla/webseed` on the lab's data disk: `seed-browser` writes its `user.js` before each start, and Firefox makes the rest at its first start. A profile made in advance is not needed: the first start already meets its budget (the window came 20 to 24 s after setup, against 90 s).

### 5.2 Build

The whole build runs inside unkernel (R1, R2). Node is only the host that runs unkernel, on a GitHub Actions runner.

1. `build.ts` boots unkernel's Debian image under Node, with a scratch data disk and `net: directBackend()`. This is the only time a guest has a network.
2. It mounts `disk/` read-only at `/opt/build` and runs `provision.sh` as root in the guest. That script installs packages, creates the user, builds the pinned sources and fetches SEED's lab data.
3. It boots the same disks again with `kw.root=initramfs`, so the changes on the data disk are not in use, and runs `pack.sh` in the guest. The script drops the build's run-time state from the changes (apt lists and caches, machine id, `resolv.conf`), mounts a read-only overlay of WebSeed's helpers (`disk/rootfs`, installed by `pack.sh` as a layer of their own), the changes and the Debian image, without unkernel's own runtime layer, and runs `mkfs.erofs` (compressed, label `kwroot`, `/usr/lib/kw-distro` = `seed`, `/usr/lib/kw-image` = build id), writing to a host mount.
4. `pack.sh` also lists the installed package versions (`dpkg-query`). `build.ts` writes `disk.json`: size, sha256, unkernel version, Debian snapshot date, build id, and SEED's image layers (`images`).

Pins that make rebuilds repeatable:
- The unkernel npm version. The SDK on the page and the Debian disk used for the build come from the same release.
- apt sources point at `snapshot.debian.org` for a fixed date: the date of unkernel's Debian image, read from the image's own `debian.sources`.
- Hashes for every downloaded source, and SEED's image layers by digest.

`deploy.yml`'s `disk` job computes the build's input id (`node scripts/disk-id.ts`). When no release `disk-<id>` exists, it runs `node disk/build.ts` and publishes `seed.erofs` and `disk.json` as that release. The `site` job downloads the release, runs the VM and Chrome tests, and copies the disk into the Pages artifact, named by its sha256. A maintainer can run `node disk/build.ts` locally but never needs to.

### 5.3 Size

Measured on 2026-12-18: `seed.erofs` is 206,675,968 bytes (about 207 MB, id `seed-e354fb4e32a3`), against the 250 to 350 MB estimate. It holds the toolchain, scapy, gdb, telnetd and the other packages the three pilot labs need. It has no Firefox or MariaDB yet, so it will grow with the web labs (M4). Only the three pilot labs have been built and tested against it. Guest reads are lazy, so a lab downloads only the files it touches. A crypto lab never fetches Firefox. The whole Pages artifact must stay under 1 GB.

Rebuilt on 2026-12-19 with `seed`'s uid fixed at 1001: 206,675,968 bytes, id `seed-a79523ce53a5`.

Rebuilt on 2026-12-20 for the crypto, software and network labs (DNS and web servers, network tools, SEED's `md5collgen` and `bash_shellshock`, `rsh-redone`): 228,220,928 bytes (about 228 MB), id `seed-f731bedb2a51`.

Rebuilt on 2026-12-21 for the web labs (Firefox ESR, PHP 8.4, MariaDB and SEED's Elgg tree, with no Mesa): 445,091,840 bytes (about 445 MB), id `seed-1f5f0c4933a3`. The disk test now allows up to 500 MB. The S3 spike's disk, which also had Mesa and LLVM, was 474 MB. The build took 77 minutes on an M3 Pro: about 10 for provisioning and 67 for packing, nearly all of it `mkfs.erofs` at zstd level 15. `disk.json` gains `images`: for each SEED image layer that `provision.sh` unpacks, the image, its manifest and layer digests, the layer's size and the paths taken from it. A lab that never touches `/var/www/elgg` or Firefox never fetches them, so the crypto and network labs still read about 10 MB of disk before the prompt (10,142,720 bytes, against 9,729,024 before).

WebSeed's helpers (`disk/rootfs`) are installed by `pack.sh`, not `provision.sh`. `pack.sh` copies them into a layer of their own on top of the packed view: programs in `/usr/local/bin` 0755, other files 0644, all owned by root, and directories that Debian or `provision.sh` already has keep their owner, mode and time. The provisioning stamp leaves the helpers out and the disk's id still covers them, so a change to a helper reruns only the pack boot: 63 to 67 minutes in two measured runs, instead of 77. Tests of the helpers mount `disk/rootfs` over a built disk, as `test/vm/helpers.test.ts` does, and need no rebuild.

Plan 2 names the deployed file by the `sha256` in `disk.json`, so caches can never mix two builds and `ignoreValidator` stays safe. `disk.json`'s `id` (`seed-<hash>`) hashes only the build's inputs, and `mkfs.erofs` output is not reproducible (`pack.sh` uses several workers and fixes no timestamp or UUID), so two builds with the same id can differ in bytes. The `id` stays as the image's name inside unkernel. Making mkfs deterministic is optional, later work.

### 5.4 Fidelity costs of Debian 13

These differences from SEED's Ubuntu 22.04 are handled per lab, and noted in the lab's "Differs from SEED" box when students can see them:

- GCC 14 makes implicit function declarations and int-conversion errors fatal by default. SEED's C files are fixed in `files/`, not by passing flags that hide the problem.
- MariaDB stands in for MySQL in the web labs.
- Newer glibc and OpenSSL 3.5. Exploit details in the software labs are re-checked by each lab's reference solution (section 13).
- Python 3.13.

Found while building the pilot labs (2026-12-18):

- Debian's GCC 14 does not enable `-fstack-protector-strong` by default, as Ubuntu's does. The Buffer Overflow lab's Task 7.a asks for it.
- Debian's `python3-pycryptodome` installs only `Cryptodome`. The disk adds a `Crypto` alias, so SEED's `from Crypto...` imports work.
- `inetutils-telnetd`'s inetd line ships disabled. The disk build enables it.
- unkernel's own shell prompt (`kw-prompt.sh`) is replaced with SEED-style prompts: `seed@VM:~$`, and `seed@<host>:~$` in a host.
- The guest's DNS resolver is unreachable from network namespaces. Labs whose services do reverse lookups (telnet) list their hosts in `/etc/hosts`, or logins stall for about 20 s.
- `ss state syn-recv` does not work on this kernel and falls back to `/proc` (with an RTNETLINK message).
- The `hostname` command prints `unkernel`, not `VM`.
- A process in a host that was started before the main namespace's `/etc/hosts` is replaced (`sed -i` renames a new file over it) loses its per-host `/etc/netns/<host>/hosts`, because `ip netns exec` binds the table over the old file. The TLS lab bind-mounts `/etc/hosts` onto itself, so a rename fails with "busy" and an in-place edit works. Also, a host's lookup of a name that is not in `/etc/hosts` waits seconds (the query goes to the gateway and is dropped); the TLS lab gives its hosts `/etc/netns/<host>/resolv.conf` with `nameserver 10.9.0.1`, which refuses at once.

Found while planning the crypto, software and network labs (2026-12-20):

- SEED's `bless` hex editor is not in Debian 13, so the disk has `hexedit`.
- Debian 13 has no rsh server, so the disk installs Debian 12's `rsh-redone` 85-4 packages.
- `dnsutils` is now `bind9-dnsutils`.
- The kernel has no loadable modules. In a network namespace, iptables (nf_tables) has the filter, nat, mangle and raw tables; `MASQUERADE`, `DNAT`, `SNAT`, `LOG` and `REJECT`; and the `icmp`, `conntrack`, `state`, `limit` and `statistic` matches. It lacks the `string`, `multiport`, `iprange`, `mac` and `owner` matches, the `TTL` and `CT`/`NOTRACK` targets, `tc` netem, ipip and gre tunnels, and SYN cookies.
- `/dev/net/tun` works in a namespace, for TUN and TAP devices.
- A new namespace starts with `ip_forward=0`, `accept_redirects=1`, `send_redirects=1` and `rp_filter=0`.
- `/dev/random` never blocks, and `entropy_avail` reads 256. ASLR is off at boot.
- A C program sends about 2 million raw IP packets a second.
- SEED's DNS labs slow the router with `tc netem` so a spoofed reply can win the race. With no netem, those labs build the delay into their stand-in for the Internet's name servers.

Found while building the Local DNS Attack lab (2026-12-21):

- BIND 9.20.30 (Debian 13) does not cache the Authority section (extraneous NS records) of a positive answer received over UDP unless the answer is "secured": it carries a DNS cookie option whose first 8 bytes are the query's client cookie and has at least 8 more bytes after them (or it came over TCP). It caches no Additional record of such an answer, even with the cookie (measured: only the Authority NS). The cause is ISC BIND 9.20.15's fix for CVE-2025-40778: "named no longer accepts DNAME records or extraneous NS records in the AUTHORITY section unless these are received via spoofing-resistant transport (TCP, UDP with DNS cookies, TSIG, or SIG(0))". SEED's Tasks 3 to 5 spoof such sections without a cookie, and work on BIND 9.16; a BIND update that checks cookies differently is the likely reason if this lab stops working. The lab's Differs boxes say what the reply needs; the cookie is in the sniffed query.
- With `query-source port 33333`, BIND 9.20 sometimes answers SERVFAIL ("address in use") to the first lookups after a pause, when several fetches start at once (about 1 in 10 after `rndc flush` and a pause, with Scapy sniffing). The lab sets `servfail-ttl 0`, so asking again works at once, and does one lookup in `setup.sh`.
- `named` needs the address a view's `match-destinations` names on an interface it listens on; a `127.0.0.x` address must be added to `lo` first.
- `rndc status` prints "boot time" and "last configured" in whole seconds, and they can differ by one when named starts across a second boundary.

Found while planning the web labs (2026-12-21):

- PHP 8.4 makes `mysqli` throw an exception on an SQL error (the default since PHP 8.1), where SEED's code, written for PHP 7, checks the return value and prints the error. Without a change, a broken query in SQL Injection ends in a blank HTTP 500 page, not SEED's error text. The SQL Injection lab sets the old error mode in a PHP prepend file, so students see SEED's page.
- Elgg 3.3.3 was written for PHP 7 and needs three small fixes on PHP 8.4, kept as `disk/elgg/php84.diff` (15 changed lines). Elgg's `ErrorHandler.php`: PHP 8 no longer passes `$errcontext` to an error handler, and a deprecation that `error_reporting` masks must not reach Elgg's logger, which is still being built at that point. Doctrine DBAL's `PDOConnection::query()` and `PDOStatement::fetchAll()` and `setFetchMode()` must have PHP 8's PDO signatures. With them, the Elgg pages and actions checked while planning (login, profiles, friends, members, blogs, profile edit) answer without PHP errors.
- Installing `libapache2-mod-php8.4` switches Apache from the event MPM to prefork. The disk switches it back (section 5.1), and the web labs switch to prefork with PHP in their own `setup.sh`.

Found while building the SQL Injection lab (2026-12-22):

- MariaDB 11.8's client still answers to `mysql`, with no deprecation notice, and SEED's `sqllab_users.sql` loads unchanged. Its syntax errors say "check the manual that corresponds to your MariaDB server version", where SEED's handout shows MySQL's wording. Its prompt is `MariaDB [(none)]>`.
- Debian's PHP 8.4 for Apache keeps `output_buffering = 4096`, as Ubuntu's PHP 7.4 did, so SEED's edit page can still send its redirect after it has written HTML.

Found while building the CSRF lab (2026-12-22):

- Firefox ESR 153's default cookie policy (`network.cookie.cookieBehavior` 5, Total Cookie Protection) sends no cookie with a cross-site `<img>` request, as SEED's README says of newer Firefox. The CSRF lab sets 0 (accept all cookies) in its `lib/firefox.js`, which Task 2's image needs; with it, the SameSite attributes of Task 5 still behave as SEED's experiment expects (measured).
- Firefox ESR 153 sends only the origin as the `Referer` of a cross-site request (`strict-origin-when-cross-origin`). Elgg sends a refused action back to its `Referer`, so with the CSRF countermeasure on, a forged form lands on the attacker's home page, not on the forging page again, and the endless reload loop SEED's Task 4 warns about does not happen.
- Apache writes a `CustomLog` line when a request ends, so a log read while an action still runs does not have it yet; mod_log_forensic (`ForensicLog`, on the disk) writes each request with its headers as soon as Apache has read it, before any module acts on it, and again when it ends. A server-wide `SetEnvIf Request_URI` sees the URL as sent, before it is decoded. The web labs' Checks read the forensic log and decode URLs themselves.
- Apache's child processes (`www-data`) keep its log files open, and Debian's `<Directory />` has `Options FollowSymLinks`: a symbolic link to `/proc/self/fd/N` in a folder Apache serves reaches an open log file past its directory's mode 700 (measured on the CSRF lab's attacker site), as can a PHP page there. Logs the Checks rely on are made 600 before Apache opens them, and the student's folder is served with `Options None` and no PHP.
- Debian's `status.conf` (enabled on the disk) serves mod_status at `/server-status` to this machine only (`Require local`) with `ExtendedStatus On`, so the page shows each worker's request line and site to every local user, seed too. Its scoreboard shows a worker as `W` from just after it has read a request (and written its forensic line) until the reply ends, also while a POST's body is still arriving and while PHP runs; `R` while it reads the headers (Firefox's idle preconnections sit there), `K` on an idle keep-alive connection; a worker killed in the middle of a request leaves no busy slot (all measured). The web labs' Checks wait on this scoreboard before they reset, and their Apache configuration sets `ExtendedStatus Off`, so the page names no request.

Found while building the Clickjacking lab (2026-12-22):

- Firefox ESR 153 lets a frame of another site navigate the top window only after a click in that frame (its framebusting intervention, `dom.security.framebusting_intervention.enabled`, on by default): SEED's Task 3 frame buster runs on load, so Firefox blocks it with a `SecurityError`, and its console says the frame "is neither same-origin nor has the required user interaction" (measured). SEED's Firefox had no such rule. The Clickjacking lab turns it off in its `lib/firefox.js`, and Task 3's box says so; with it off, the buster takes the top window as SEED expects (measured).
- Firefox keeps a zoom per site (`browser.zoom.siteSpecific`, on by default) and applies it in every tab, also in a new user context that a Check opens over WebDriver BiDi: with the attacker's site zoomed to 80% in the student's tab, a Check's tab of that site had an `innerWidth` of 1708 and a `devicePixelRatio` of 0.8 (measured). The Clickjacking lab turns it off, so a zoom stays in its tab; a default zoom other than 100% (Settings) still reaches the Checks, which say so.
- A frame that Firefox refuses for `X-Frame-Options` or a CSP `frame-ancestors` keeps the framed URL as its context's URL in BiDi's `browsingContext.getTree`; its document is Firefox's error page, whose `document.documentURI` (read with `script.evaluate` in a sandbox) starts with `about:neterror?e=xfoBlocked` or `about:neterror?e=cspBlocked`.
- A tab that is leaving its page shows `about:blank` as its URL in `getTree` for a moment before the next page's URL.
- WebDriver BiDi's `input.performActions` in Firefox ESR 153 never sends a click into a frame of another site (an out-of-process frame): the top document gets it as a click on the `<iframe>` element, and the framed page's own listeners see nothing (found in review, measured: an attacker page of two full-page frames of the defender and a click listener on the page passed the first Check 02). A Check cannot click into a cross-site frame as a user would, so the Clickjacking Checks work out where a real click at the point goes: `elementFromPoint`, followed down through frames of the page's own origin, and any frame of another origin there counts as the click reaching that site.
- The guest has no DNS, so links to CDNs (Bootstrap and Google Fonts, in SEED's Clickjacking pages) fail within 2 ms, and slowed a page load in Firefox by 0.16 to 0.21 s (measured), so the lab keeps them.
- SEED's commented-out placeholder in `apache_defender.conf`, `Header set <Header-name> "<value>";`, ends with a semicolon, which Apache 2.4's `Header` directive takes as one more argument and refuses (a syntax error at `apache2ctl configtest`), as it would in SEED's container. The lab keeps SEED's file; Check 05's hint names `configtest`.

Found while building the DNS Rebinding lab (2026-12-22):

- Firefox ESR 153 honours `network.dns.forceResolve` (every name to one address) and its manual proxy settings in a WebDriver BiDi user context too: a Check's tab of `http://www.attacker32.com/` got the IoT device's page with either (measured). A user context made with `proxy: {proxyType: "direct"}` ignores the proxy settings (measured), but not `forceResolve` or `/etc/hosts`, so a Check that needs an address to come from DNS watches the DNS replies itself.
- Firefox's HTTP connections belong to its parent process, not to its socket or content processes: the process that holds a connection's socket (from `/proc/net/tcp` and `/proc/*/fd`) is the `firefox-esr` whose pid `seed-browser` writes once Firefox is ready (measured). The lookup took 5.6 to 56.5 ms per request (74 processes).
- Werkzeug 3.1's development server (`flask run`) closes each connection after its reply (`Connection: close`), so Firefox opens a new connection for each request, with the name's address at that time: keep-alive does not hold a DNS rebinding back.
- A preference changed in `about:config` is kept in the profile's `prefs.js`, so it outlasts a restart of Firefox even once WebSeed's `user.js` no longer sets it (measured with `network.dns.forceResolve`).
- local-dns's fixed `query-source port 33333` also fails parallel lookups to one forwarder: Firefox asks for a name's A and AAAA records at once, and after `rndc flush` 14 of 40 such pairs from `dig` got a SERVFAIL; glibc's resolver tries again, and `getent` saw no failure in 40 tries. The lab sets `servfail-ttl 0`, as the Local DNS lab does.

## 6. Lab packages

Each lab is a directory `labs/<id>/`. `site/build.ts` turns it into `bundle.json` (a plain file tree for unkernel's host mounts) and the lab's HTML page. The bundle holds `lab.json`, `setup.sh`, `checks/`, `lib/`, `files/` and `prebuilt/`; `intro.md` and the task files become HTML, and `service/` and `build.sh` stay out of it. Editing a lab never requires a disk rebuild.

| File | Contract |
|---|---|
| `lab.json` | Metadata (below). Validated by tests. |
| `intro.md` | The lab's overview: what students do, where their files are, the hosts, and a lab-wide "Differs from SEED" box |
| `setup.sh` | Runs as root at every boot. It must be idempotent and meet the setup budget (section 10). Exit 0 means ready. Non-zero leaves its output in the first terminal and shows a banner offering Reset. It copies `files/` into `/home/seed/lab` only if that directory does not exist yet. |
| `files/` | Student files from SEED's `Labsetup/`, with arm64 and GCC 14 fixes |
| `lib/` | Optional. Shell scripts shared by the lab's checks, at `/opt/seed/lab/lib/` in the guest |
| `service/` | Optional. Source of the lab's servers (SEED's server code), never shown to students as lab files |
| `build.sh` | Optional. Compiles `service/` into prebuilt binaries. It runs as root in a build guest booted from the disk, at site build time, with the lab directory at `/opt/seed/lab-src` and its output directory as its first argument. The output goes into the bundle under `prebuilt/`, so first boot never compiles: compiling under emulation would blow the setup budget. |
| `tasks/NN-slug.md` | Task instructions adapted from SEED's handout, attributed. The file holds the task's body; the page shows the title from `lab.json`. Where the setup differs from SEED, a "Differs from SEED" box says how. |
| `checks/NN.sh` | Optional. Runs as root with a 30 s timeout. Exit 0 means passed. Any other exit means not yet, and the first 20 lines of output are shown as the hint. A check tests outcomes (a file changed, a server logged a root shell), never the method, so reading it does not give the answer away. |

`lab.json`:

```json
{
  "id": "buffer-overflow-arm64",
  "title": "Buffer Overflow Attack Lab (ARM64)",
  "category": "software",
  "status": "faithful",
  "seed": "https://seedsecuritylabs.org/Labs_20.04/Software/Buffer_Overflow_Server_ARM64/",
  "vm": { "memoryMiB": 512, "cpus": 2, "browser": false },
  "terminals": [
    { "label": "seed@VM" },
    { "label": "seed@VM (2)" }
  ],
  "tasks": [
    { "id": "01", "title": "Get familiar with the shellcode", "check": false },
    { "id": "02", "title": "Level 1 attack", "check": true }
  ]
}
```

- `category`: `crypto`, `software`, `network` or `web`.
- `status`: `faithful` (same tasks as SEED) or `adapted` (tasks changed or removed; the page says which).
- `vm.memoryMiB`: the smallest amount that meets the budgets, from section 10's table.
- `terminals[].host`: optional, names a network namespace. That tab opens `seedsh <host>`.
- `terminals[].welcome`: optional, 1 to 8 lines of plain text, each up to 200 characters. Before the tab's first prompt, the page shows them in a box headed by the lab's title and the tab's label: what the tab is for, and where to start. Text in backticks is coloured as a command. The box is not part of the Export transcript. Lines must not give away a task's answer.
- `vm.browser: true` adds the Firefox pane and needs `memoryMiB` of at least 2048.
- Task files are found by id (`tasks/<id>-*.md`) and checks by id (`checks/<id>.sh`).

## 7. Hosts inside one Linux

SEED's handouts name machines by IP address (`10.9.0.5`). WebSeed keeps the addresses with two mechanisms, chosen per lab.

**Address only (most labs).** A service needs its handout address but not its own network stack. `setup.sh` adds the address to a dummy interface `seed0` in the main namespace (`seed_addr 10.9.0.80/24`) and starts the service. Examples: the Secret-Key encryption oracle, the web labs' sites. `/etc/hosts` maps SEED's names (`www.seed-server.com`) to these addresses.

**Network namespace.** A lab needs a separate network stack, such as its own ARP cache, routing table, sysctls or MAC address, or its servers use a port the student's own tools use too (the Buffer Overflow and Format String servers listen on 9090, where the student's reverse-shell listener listens). `setup.sh` calls helpers from `/usr/local/lib/seed/lab.sh`:

```sh
. /usr/local/lib/seed/lab.sh
seed_lan  seednet 10.9.0.1/24                     # bridge in the main namespace
seed_host hostA   seednet 10.9.0.5/24 10.9.0.1    # netns + veth on the bridge, default route
seed_host hostB   seednet 10.9.0.6/24 10.9.0.1
```

- The main namespace plays SEED's attacker, which SEED runs with `network_mode: host`. It owns the bridge, and sniffing on the bridge sees every frame the bridge forwards, as SEED's attacker does. No hub mode is needed.
- `seed_daemon NAME HOST DIR COMMAND...` starts a daemon once per boot, in a host's namespace or in the main one (`-`), with its output in `/var/log/seed/NAME.log`. `seed_wait_tcp HOST PORT` waits until it listens, so `setup.sh` exits 0 only when the lab is ready.
- `seed_lab_files` copies the lab's `files/` to `/home/seed/lab` the first time, making files that start with `#!` executable.
- Labs where SEED's attacker is a separate machine (ARP's `M`) make it another namespace.
- `seedsh <host>` opens a root shell in that namespace with the prompt `root@<host>`, the equivalent of SEED's `docksh`.
- `seedhosts` lists the hosts and their addresses, the equivalent of `dockps`.
- Daemons for a host run inside it (`ip netns exec hostA <daemon>`). Per-host resolver settings use `/etc/netns/<host>/resolv.conf`.
- Namespaces share one file system and one process list. Labs that would rely on per-host files use per-host paths, such as `/srv/<host>/`. Where students can see this, the "Differs from SEED" box says so.

These helpers are about 100 lines of shell in total. They do not read Compose files, use images or manage lifecycles.

## 8. The website

### 8.1 Home page

- What WebSeed is, and that everything runs in the student's browser with nothing installed and nothing sent anywhere.
- Requirements: browser versions (JSPI: Chrome and Edge 137+, Firefox 153+, Safari 27+), an 8 GB laptop for web labs, and roughly how much a lab downloads, with the date measured.
- The lab catalogue by category, each with its status (`faithful` or `adapted`).
- Credit to SEED (Wenliang Du) and unkernel, with links.

### 8.2 Lab page layout

- **Left: instructions.** The lab's introduction and tasks, prerendered. Each task with a check has a Check button and its last result (passed, or the hint with a time).
- **Right: workspace.** Terminal tabs from `lab.json`, plus a `+` for another `seed@VM` shell. Web labs add a Browser tab with the guest Firefox's window.
- **Top bar:** lab title, machine state (downloading, booting, setting up, ready, stopped), Reset lab, Export.
- **Without JavaScript or without support:** the left pane is complete, and the right pane says what is needed.

WebSeed has its own small design: one stylesheet, system fonts, light and dark schemes, WCAG 2.1 AA contrast.

### 8.3 Terminals

Terminals use `@wterm/dom` (Apache-2.0), the terminal unkernel's own page uses.
- Each tab is one `vm.spawn()` session as `seed`, or `seedsh <host>` for host tabs, resized with its element.
- Output is kept in page memory for the session, capped at 2 MB per tab, for Export.
- Shell history persists on the lab's data disk.

### 8.4 Browser pane (web labs)

Firefox ESR runs in the guest (R1) and appears as a window through wland (`wland` npm package, MPL-2.0 AND MIT, the version pinned by the unkernel release). Its relay `/usr/lib/kw/wlandr` already ships in unkernel's Debian disk.
- No GL (Plan 4, decision 2): the kernel gets only `shm: true`. Firefox draws in software into `wl_shm` buffers, which the relay names by their id in shared memory (`--buffers kwshm`) and the page reads in place (`vm.shm`), so the page never loads unkernel's GL renderer (`virgl.mjs`, `virgl.wasm`). Measured: as fast as with GL, and 70 to 120 MiB lighter in the guest.
- Firefox starts through the guest's own `wland` launcher (Plan 4, decision 3): `seed-browser start`, run as root by the page once setup succeeds, runs `wland firefox-esr --no-remote --profile /home/seed/.mozilla/webseed --remote-debugging-port 9222` as `seed`. The launcher starts the relay, which dials the page on vsock port 1023 when Firefox connects. The relay outlives Firefox: `seed-browser stop` and `restart` (and a Check's restart) leave the one relay running, and the next start uses it again. The page needs no `kernel` or `cmdline` option. Nothing waits for the window: the terminals and Checks work at once.
- The Browser tab comes after the terminal tabs. New windows are maximised to the pane. Keys go to Firefox only while the Browser tab is shown (wland's keyboard focus is dropped otherwise, also when a window maps while a terminal is shown). The tab's tooltip is Firefox's window title.
- The pane says how Firefox is doing until its first window maps: "Firefox starts when the lab's setup finishes.", then "Starting Firefox… The first start takes about half a minute.". When the last window closes, it says "Firefox has closed." and asks `seed-browser status` (2 s later, then every 5 s while there is no window). While Firefox runs without a window (a Check restarting it, Plan 4 decision 6), the pane says it is starting. Once status says Firefox has stopped, or after three failed status calls in a row (each retry waits longer, up to 30 s), it shows a button, Start Firefox, which runs `seed-browser start`, or `restart` if Firefox still runs without a window; the polls go on, so a restart that finishes later still brings the window back. A failed start shows seed-browser's error with the same button. When the machine stops, the pane says so, with no button, and the polls end. Marks `webseed:firefox-start`, `webseed:firefox-window` and `webseed:firefox-gone` time it.
- Sites resolve through the guest's `/etc/hosts`. The victim and attacker sites are therefore separate sites to Firefox, and XSS, CSRF and SameSite behave as in SEED.
- Student payloads run inside the guest's Firefox, never in the student's own browser.
- `browser.ts`, wland's JavaScript and `wland.wasm` load only on web lab pages; no page loads the GL renderer.
- Measured (2026-12-21, M3 Pro, Chrome 159 headless, the browser fixture lab, 2048 MiB, 2 CPUs): Firefox's window 18.9 to 19.3 s after setup on a first start (budget 90 s), and its page's title 6.1 s later; 16.7 s after setup on a reload (budget 30 s); 15.2 to 16.7 s after Start Firefox, `seed-browser start` or `restart`, or a Check's restart, in the same boot. A web lab's page code is 126 KB gzip (budget 150 KB): 13.4 KB loaded by every lab page, 39.3 KB for the Browser chunk and 71.9 KB for `wland.wasm`. The first visit fetched 31.0 MB before the prompt (budget 40 MB). With Firefox up, the guest used 294 MiB of 1992.

### 8.5 Check

The button runs `vm.exec("bash", ["/opt/seed/lab/checks/NN.sh"], { user: "root", signal: AbortSignal.timeout(30000) })` and shows the result. (`exec`'s own `timeout` option limits only the connection to the guest, so the run's limit is an abort signal.) Results are kept in `localStorage` under `webseed:<lab-id>:checks`, as id, result and time.

### 8.6 Export

Export produces `webseed-<lab-id>-<YYYYMMDD-HHMM>.tar.gz`. The guest builds the archive (R1):
- `lab/`: the student's `/home/seed/lab`
- `history/`: `.bash_history` of `seed` and `root`
- `transcripts/<tab>.txt`: this session's terminal output, ANSI codes removed
- `checks.json`: check results
- `meta.json`: lab id, disk hash, page build, browser, times. It states that the archive was produced on the student's machine and is not tamper-proof.

The page writes the transcripts, `checks.json` and `meta.json` into the guest with `vm.exec(..., { input })`, in a staging directory that one root command makes first (`mktemp -d /tmp/webseed-export.XXXXXXXXXX`: new, root's, mode 700), so seed cannot have put a link at its path (a fixed path, removed and made again, let seed win that race and have root write the page's files anywhere). Then `tar czf -` runs in the guest, with `encoding: "buffer"`, and the page offers the result as a download. If the archive would exceed 50 MB, Export names the largest files and stops. The script runs as root, but reads seed's history and `~/lab` as seed (`setpriv`), so a symbolic or hard link there to a file only root may read adds nothing to the archive (the guest has `fs.protected_hardlinks` 0, so seed can hard-link a file it does not own); a file in `~/lab` that seed may not read is left out, and the archive's `skipped.txt` names each one (found as seed with `find ! -readable`, links aside; at most 1000 names, control characters and newlines shown as `?`). An archive that left nothing out has no `skipped.txt`.

### 8.7 Reset and persistence

- Each lab has its own data disk (`seed-<lab-id>` in OPFS). Progress survives closing the tab, and labs cannot affect each other.
- The page asks for `navigator.storage.persist()`. If the browser refuses, a notice says the browser may clear the lab's data and suggests exporting.
- Reset lab stops the machine, deletes that lab's data disk and its stored check results, and boots fresh, after a confirmation that suggests exporting first.

### 8.8 Service worker

`sw.js` is scoped to the whole origin. It adds `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` to page responses. It passes every other request through untouched, including range requests for the disk, and caches nothing.

Without the service worker (for example, a private window that disables it), the page still runs the machine in a worker, on one CPU, and says so. It cannot run inline: the OPFS data disk needs a dedicated worker. The first visit registers `sw.js` and reloads once; if the page is still not isolated after that, it goes on without isolation.

## 9. Lab catalogue

**Rule (R3):** a lab ships only if it runs as plain processes in one Linux, plus bare network namespaces where it needs separate network stacks, within the budgets of section 10. Otherwise it is dropped.

| Lab | Category | Status | Hosts | Notes |
|---|---|---|---|---|
| Secret-Key Encryption | crypto | faithful | address | SEED's encryption oracle for Task 6.3 runs on this machine at `10.9.0.80:3000`, so there is no container to start. There is no desktop: `seedview` shows pictures in the terminal, and `xxd`, `dd` or Python replace the bless hex editor. OpenSSL 3.5 offers old ciphers such as Blowfish only through its legacy provider. Checks on Tasks 3 and 7 are extras. |
| MD5 Collision | crypto | faithful | none | `md5collgen` takes 4 to 167 s per collision in the guest, depending on the prefix (S5). `hexedit` replaces bless. Checks on Tasks 1 and 3 are extras; Task 4 is covered by Task 3's. |
| RSA Public-Key Encryption | crypto | adapted | address | Task 6 uses a local `openssl s_server` for `www.example.org` at `10.9.0.80`, with a three-level RSA chain made by `build.sh`. Checks on Tasks 1 to 4 read answer files in `~/lab`, which SEED does not ask for. |
| Hash Length Extension | crypto | faithful | address | The server runs as root on `10.9.0.80:80` and logs each request to a root-only file for Check 03. Students run `sudo restart-server` where SEED rebuilds the container, and use `curl` instead of a browser. Checks on Tasks 3 and 4 are extras. |
| Padding Oracle | crypto | faithful | address | SEED's oracle server runs as root on `10.9.0.80`, ports 5000 and 6000. `build.sh` makes Level 2's secret at build time and keeps only its SHA-256, so the secret differs from SEED's. Check 03 reads `~/lab/level2.txt`, which SEED does not ask for. |
| PKI | crypto | adapted | address | Apache HTTPS for `www.bank32.com` at `10.9.0.80`, started by students with `sudo service apache2 start` and the key's passphrase (it works without systemd, and needs a terminal). Browser steps use `curl` and `openssl s_client` in the guest, and Task 5 maps `www.example.com` in `/etc/hosts`. Apache's site file and certificates are edited in place with `sudo`; there is no shared folder. Checks on Tasks 1 to 4 and 6 are extras. |
| TLS | crypto | adapted | netns | Hosts `client`, `server` and `proxy` at `10.9.0.5`, `.43` and `.143`; the main namespace is SEED's VM, the victim of Task 3. The Internet sites are stand-ins in the main namespace: `www.example.com`, `.org` and `.net` at `10.8.0.11` to `10.8.0.13`, from two root CAs made by `build.sh` and added to the system trust store (`www.example.net` has a login form). Browser steps use `curl` and `tcpdump`; `dig` is replaced by `getent hosts`. The proxy has its own `/etc/netns/proxy/hosts` with the real addresses, so the victim's `/etc/hosts` edit (change the existing line, in place: `/etc/hosts` is a mount point, so `sed -i` fails with "busy") does not send the proxy to itself. Checks on all three tasks are extras. Checks 02 and 03 use a CA of the student's own: copies of the system's roots do not count, at most 25 files are examined and 3 CAs tried, and a fetch gives up after 22 s so a Check ends within its limit. |
| Pseudo Random Number Generation | crypto | adapted | none | `setup.sh` sets the zone to `America/New_York`, so the handout's `date -d "2018-04-15 15:00:00" +%s` gives 1523818800 in every terminal and Task 2's window is the handout's. Tasks 3 and 4 are rewritten: since Linux 5.6 `/dev/random` does not block once the pool is ready, and since 5.18 `entropy_avail` always reads 256, so there is nothing to watch; each task says what students see instead. The key search of Task 2 takes under a second in C. Check 02 reads `~/lab/key.txt`, which SEED does not ask for. |
| Environment Variable and Set-UID | software | faithful | none | Measured on Debian 13: dash drops the privilege and zsh 5.9 keeps it, so Task 6 works as SEED writes it (`sudo ln -sf /bin/zsh /bin/sh`, which stays linked afterwards, as on SEED's VM, also across reloads). `/tmp` is mounted `nosuid`, so students build Set-UID programs in `~/lab` (boxes say so). `setup.sh` creates `user1` (password `dees`) for Task 7. Check 06 is an extra: it runs the root-owned Set-UID programs in `~/lab` as `seed`, newest first, 2 s each and within 20 s in all, with its own `ls` first in `PATH`. |
| Race Condition | software | faithful | none | `setup.sh` sets `fs.protected_symlinks=0` and `fs.protected_regular=0` on every boot and keeps the original `/etc/passwd` at `/var/lib/seed/passwd.orig`. `su` accepts SEED's `U6aMy0wojraho` line with an empty password. `/tmp` is `nosuid`, so `vulp` is built and made Set-UID in `~/lab` (it still writes `/tmp/XYZ`). Measured on the reference attack, three runs each: Task 2.B (unlink and symlink loop) 5.8, 9.6 and 307.6 s on 2 CPUs (the last waited for a root-owned `/tmp/XYZ` to be noticed), 4.5, 28.8 and 40.4 s on 1 CPU; Task 2.C (`renameat2`) 0.0, 1.0 and 1.3 s on 2 CPUs, 3.6, 3.9 and 4.7 s on 1 CPU. Check 02 is an extra: a new line with user id 0 in `/etc/passwd`. |
| Shellcode Development | software | faithful | none | SEED's arm64 version: the files come from `Labsetup/arm/` plus `convert.py`, and the handout's amd64 listings and prose are rewritten for arm64 (`as`, `ld --omagic`, `objdump -d`, `x0` to `x2`, `svc`); "Getting Rid of Zeros" is SEED's text translated, with a link to SEED's own arm64 guideline. `ld --omagic` prints an RWX-segment warning, which the text says is expected. `gdb -batch` with a break, `run` and three `stepi` on `mysh64` took 1.1 s. Checks build the student's source as `seed` in a temporary directory, run it with 5 s limits and no input, and read `.text` with `objcopy`, failing a program that has anything in another allocated section (code and data go in `.text`): Check 01 needs `~/lab/hello` to print the greeting, Check 02 `mysh64.s` (the Task 2.c command) and `myenv64.s`, Check 03 `another_sh64.s`; all three are extras (SEED has no Checks). SEED's `another_sh64.s` already has no zero byte but starts `/bin/sh`, so Task 3.a still needs work. |
| Format String | software | faithful | netns | Two servers, namespaces `server-1` and `server-2` at `10.9.0.5` and `10.9.0.6` (SEED's arm64 setup: both run the 64-bit `format`), so the student's `nc -nv -l 9090` works. Not "address" as planned: `server.c` binds all addresses on 9090. All tasks use the 64-bit server and the text is rewritten for arm64 (8-byte values, `x30` saved at `[x29+8]`), as SEED's arm note says; Task 5 repeats Task 4 on `server-2` for its own Check. `format` and `server` are line-buffered and `server` also writes how each child ended to a root-only events file (`/var/log/seed/fmt-events-N.log`), which Check 01 reads, so text typed to a server cannot pass. `make install` runs `install-servers.sh` through sudo: it installs the student's `server` and `format-64` into the servers' folders and restarts both (ending every process in their hosts, so an open connection cannot hold port 9090); setup keeps that build across restarts. The Makefile adds `-Wformat -Wformat-security` so Task 6's warning appears. The random environment length is kept on the data disk. Check 02 needs the lab's random word, kept in the root-only `/var/lib/seed/fmt-secret`. Check 03 reads a root-only record that `format` itself writes (`/var/log/seed/fmt-target.log`). Check 06 sends a new random token each run. Checks 04 and 05 need a child that ran a program other than `format`, or a live child that is not `format`. |
| Buffer Overflow (ARM64) | software | faithful | netns | Four servers, namespaces `server-1` to `server-4` at `10.9.0.5` to `10.9.0.8`, so the student's `nc -lnv 9090` works as in the handout. `server` and `stack` are line-buffered, so what they print reaches `/var/log/seed/bof-server-N.log`, which students read instead of a container console. The random environment length is kept on the data disk (`SEED_RANDOM_N`), so the addresses stay the same across restarts, as in SEED's long-running containers. |
| Shellshock | software | faithful | address | Apache (event MPM, one small worker pool, `mod_cgid`; about 14 MB resident) runs SEED's `vul.cgi` and `getenv.cgi` from `/usr/lib/cgi-bin` as `www-data` at `10.9.0.5` (`www.seed-server.com`); `10.9.0.1` is also an address of this machine, so SEED's reverse shell and `nc -nv -l 9090` work in a second tab. `setup.sh` starts Apache itself (`seed_daemon`, with the run directories Debian's init script would make, including `socks` for `cgid`) and installs the CGI programs and site file only the first time, so Task 5's edits survive. Attacked with `curl`; no browser, so Task 2.A's browser part is not done. Measured: SEED's static `bash_shellshock` 4.3.0(1) is vulnerable (runs the text after `() { :;};`), and `/bin/bash` is not. It crashes (segmentation fault) after the first external program an injected text runs; built-ins do not count. A box in Task 3 tells students. Check 03: a file owned by `www-data` in `/tmp` (not `seed-check-*`); Check 04: a `www-data` process with an established connection to `10.9.0.1:9090` (`ss -tnp`); Check 05: `vul.cgi` starts `#!/bin/bash` and the Check's own Shellshock request (a file name made up for the run, removed after) makes nothing. All three are extras. |
| Packet Sniffing and Spoofing | network | faithful | netns | The attacker sniffs on the bridge, as in SEED. Hosts `hosta` and `hostb` (lower case, as host names must be) at `10.9.0.5` and `.6`. Stand-ins for the Internet: `8.8.8.8` is an address of the attacker, so Task 1.4's "existing host" answers (twice, with the forged reply), and Task 1.3 traces to `remote` (`192.168.60.5`) through `router` (`10.9.0.11`, forwarding on), because the attacker has no route to `1.2.3.4`. The attacker does not forward, so `1.2.3.4` and `10.9.0.99` get no real answer. Checks 01 and 02 ping `1.2.3.4` from `hosta` while the student's program runs, and first confirm nobody owns that address, the attacker has no forwarding or firewall rules, `hosta`, `hostb`, `router` and `remote` have no firewall rules, `hosta` has no static neighbour entries, and `hosta` reaches `1.2.3.4` through the attacker; `10.9.0.99` is not tested, because no echo request is ever sent for it (ARP). |
| ARP Cache Poisoning | network | faithful | netns | Hosts `hosta` (`10.9.0.5`), `hostb` (`10.9.0.6`) and `hostm` (`10.9.0.105`, the attacker M); the main namespace has no address on `seednet` and only watches the switch. The hosts get SEED's Docker MACs (`02:42:0a:09:00:05`, `:06`, `:69`) so the Task 2 skeleton works. Checks 01 and 02 read the victims' neighbour tables and accept only entries in states ARP processing produces (`REACHABLE`, `STALE`, `DELAY`, `PROBE`), so an entry made by hand (`PERMANENT` or `NOARP`) does not pass. Task 3 has no Check. |
| ICMP Redirect | network | faithful | netns | The attacker is the main namespace (`10.9.0.1`, as SEED's host-mode attacker). Hosts `victim` (`10.9.0.5`, `accept_redirects=1`), `mal-router` (`10.9.0.111`, forwarding on, `send_redirects=0`), `router` (`10.9.0.11` and `192.168.60.11` through `seed_link`), `host-b1` and `host-b2` (`192.168.60.5` and `.6`, no default route); names are lower case and short because host names must be. Measured on Linux 7.3: a spoofed redirect from `10.9.0.11` is accepted when it quotes a packet the victim really sent, or a made-up UDP packet; one that quotes SEED's bare `ICMP()` is ignored. The first redirect is ignored while the victim learns the MAC of `10.9.0.111`, so redirects must be repeated. `ip route get 192.168.60.5` then prints `via 10.9.0.111 ... cache <redirected> expires 297sec` and `ip route show cache` lists it; the entry lasts about 300 s, and `ip route flush cache` removes it. Check 01 requires that cached exception and a routing table, and rules, exactly as the lab set them, so a route added by hand does not pass. Task 2 (nc, first name replaced by A's) has no Check; MITM measured working with a filter on the victim's MAC. Memory with all hosts and the MITM program running: 109 MiB used of 985. |
| TCP Attacks | network | adapted | netns | telnetd inside the victim and users. Task 1.3 (SYN cookies) removed: unkernel's kernel is built without `CONFIG_SYN_COOKIES`. |
| DNS Local | network | faithful | netns | Hosts `user` (`10.9.0.5`), `local-server` (`10.9.0.53`), `attacker-ns` (`10.9.0.153`), `router` (`10.9.0.11` and `10.8.0.11`, masquerading out of `eth1`) on `seednet`, and `internet` (`10.8.0.20` on `extnet`); the main namespace is the attacker. One BIND per DNS host, each with its configuration, working files, pid file and session key in `/srv/<host>/` (a `local-server` or `attacker-ns` shell sees its folder as `/etc/bind`). The Internet's servers are one `named` in `internet` with a view per server, chosen by the address a query was sent to (root `10.8.0.20`, `com` `.21`, `net` `.22`, `example.com` `.23`, `example.net` `.24`), so `local-server`'s root hints give a real delegation chain. `example.com`'s address `.23` is a small UDP relay that holds each answer for 400 ms (SEED's `tc netem` step is replaced by it); the reference spoofer won 5 of 5 tries at that delay, and 15 of 15 in a longer run (BIND, the relay and Scapy together use about 140 MiB). Checks 01 to 03 first confirm that `local-server`'s files are as `setup.sh` installed them and its `named` is the lab's, started once and never reloaded, that the firewall rules, routes and addresses of `local-server`, `router` and `internet` are as `setup.sh` left them, and that `example.com`'s server still gives its real answers; Check 01 also needs `user`'s namespace unchanged, and asks a fresh name under `example.com` when the cache already holds `www.example.com`. BIND 9.20 changes what students see: no `dnssec-enable`; a fixed `query-source port` still works; and Tasks 3 to 5 need a DNS cookie in the spoofed answer (see 5.4). `setup.sh` ends with two lookups, `www.example.net` and `ns.example.com`: BIND's root priming query and the first lookup under a top-level domain use the same fixed source port 33333 and collided, so the user's first `dig` often got an instant `SERVFAIL`; with the warm-up it goes straight to `example.com`'s server (0 of 20 failed, 6 of 20 before, with the spoofer running). After `rndc flush` it can still happen, and the intro says to ask again. |
| DNS in a Box | network | faithful | netns | Hosts `example-edu` (`10.9.0.65`), `edu-server` (`10.9.0.60`), `root-server` (`10.9.0.30`) and `local-dns` (`10.9.0.53`) on `seednet`, as SEED's Compose file; the main namespace (`10.9.0.1`) is the VM where `dig` runs. Each host has its own `/etc/bind` (a real folder `/etc/netns/<host>/bind`, which `ip netns exec` mounts over `/etc/bind` for the host's `named`, `seedsh` and terminal; measured: four `named` run at once, each with its own working directory, dump file, pid file and session key in it, about 85 MiB used in all), and the students' edits stay across restarts (`setup.sh` copies the files once, then writes a marker after a guest `sync`; without the marker it copies again, so files left empty by a tab closed before the disk was written are replaced). SEED rebuilds containers after each change; here `rndc reload` or `rndc reconfig` in the host's tab does it. The guest has no Internet, so names that need real servers (`www.example.com`) get `SERVFAIL`; the VM has no `resolvconf`, so Task 6 edits `/etc/resolv.conf`. The lab has no page on seedsecuritylabs.org, so its `seed` link is its directory in SEED's repository. Checks `dig` the servers from the VM and never read the students' files; Check 05 and 06 flush `local-dns`'s cache and require an answer with recursion and no `aa`, the same address as the zone's own server, and delegations of `edu` (as a referral from the root, not the `edu` server's own answer) and `example.edu` in its cache, so a server that serves the zone itself, forwards to it, or starts at the `edu` server does not pass. |
| Firewall Exploration | network | adapted | netns | Task 1 removed: it writes a kernel module, and this kernel has no module support; the tasks keep SEED's numbers 2 to 5. Hosts `hosta` (`10.9.0.5`), `router` (`10.9.0.11` on `eth0`, `192.168.60.11` on `eth1`, forwarding on) and `host1` to `host3` (`192.168.60.5` to `.7`), each with a telnet server. Every handout command uses a match this kernel has (`icmp`, `tcp`, `conntrack`, `limit`, `statistic`, `DNAT`), so there is no "Differs" for matches. Connection tracking is off in a namespace until a rule needs it, so `router` keeps one `raw`-table rule that matches nothing, to make Task 3.A's `conntrack -L` show flows after the student's `iptables -F`. `br_netfilter` is on, so rules in the VM's own namespace would filter the LAN too. Checks 02 (Task 2.C), 03 (Task 3.B), 04 and 05 test reachability, never the rules; every host terminal is a root shell, so each Check first confirms that the VM and the end hosts have no rules in any table and keep the links, addresses, routes and policy rules `setup.sh` made, that `hosts.allow`/`hosts.deny` are empty, and that each telnet server answers from its own network (a failed connection is then router's doing). Check 05 counts, with `tcpdump` in each host, datagrams with a random token that arrive from `10.9.0.5` for the host's own address, so a user-space relay on `router` does not pass. |
| VPN Tunneling | network | adapted | netns | Both of SEED's Compose files run at once, since they share the server-side router. The main namespace is the Internet's gateway `10.9.0.1` (`seednet`, `lan60`, `lan50`); hosts `client` (`10.9.0.5`), `router` (`10.9.0.11` and `192.168.60.11`), `host1` and `host2` (`192.168.60.5` and `.6`, telnet via `inetd -i`), and for Task 8 `crouter` (`10.9.0.12` and `192.168.50.12`), `hosta` and `hostb` (`192.168.50.5` and `.6`); forwarding on in the two routers. Measured on Linux 7.3: `/dev/net/tun` works in a namespace for TUN (`tun_flags` 0x1001) and TAP; a UDP tunnel (select loop over a TUN and a socket, plain Python) carries ping and telnet from `client` to `host1`, and `arping -I tap0` gets the fake MAC from a TAP responder. Checks 04, 05, 07 and 08 prove a tunnel, not a plain route: the source's route to `192.168.60.5` must leave through a TUN device (`tun_flags` bit 0), and while a Check runs, an iptables rule (uniquely commented, removed on exit and purged at the next run) drops plain forwarding between `eth0` and `eth1` on `router` (and `crouter` for 08); host1 must also see the ping (a random-length echo request carrying a random 16-byte pad, found with tcpdump) or the telnet connection (same client port), so a program that answers locally fails. A Check takes 0.4 to 1.5 s when it passes and at most 3.5 s when it fails. Check 04 needs no reply, as SEED's Task 4 says: the return path is Task 5. Tasks 1, 2, 3, 6 and 9 have no Check. Setup 0.4 s. |
| VPN | network | adapted | netns | Students write a TLS VPN in C. Hosts `client` (`10.9.0.5`), `client2` (`10.9.0.6`, Task 6), `server` (`10.9.0.11` and `192.168.60.11`, forwarding on) and `host-v` (`192.168.60.5`, telnet via `inetd -i`); the main namespace is the Internet's gateway (`seednet`, `lan60`). SEED ships no Labsetup, and its sample `vpnclient`, `vpnserver`, `tlsclient` and `tlsserver` are on its web site, not in the repository, so the lab ships only the Guidelines' sample programs (`hostname.c`, `login.c`, `pipe.c`) and students write the rest. Check 02 proves a tunnel as the VPN Tunneling checks do (a TUN route on `client`, plain forwarding on `server` dropped while it runs by a commented iptables rule that is removed on exit and purged at the next run, and the ping seen by `host-v` itself). Check 03 repeats that ping with a random 16-byte pad pattern and size while it captures all IP traffic on `seednet` with `tcpdump --immediate-mode` (without it the last packets are lost when `tcpdump` stops), and `lib/tlscap.py` requires: only TCP between the two machines, and no ICMP echo anywhere on `seednet`; the connection's data parses as TLS records, with or without the handshake in the capture; application data in both directions; the pad pattern and `192.168.60.5` visible nowhere; and almost every byte value present in the application data (a fixed XOR of plaintext fails). A UDP tunnel passes 02 and fails 03. Public tests judge stand-in captures (real TLS passes; fake record headers around plaintext or a fixed XOR, junk, UDP and ICMP fail), none of which carries a tunnel. Tasks 1 and 4 to 6 have no Check. Check 02 takes 1.4 s and 03 2.4 s when they pass. Setup 0.4 s. |
| Mitnick | network | adapted | netns | Hosts `x-terminal` (`10.9.0.5`) and `trusted` (`10.9.0.6`), each with `inetd -i` on a lab configuration that enables only `shell` (Debian 12's rsh-redone `in.rshd`); the main namespace is the attacker (`seednet`, `10.9.0.1`). Task 0 (`.rhosts`) is kept as SEED numbers it; Tasks 1 to 3 as SEED. Muting the trusted server is `ip link set eth0 down` in its tab. Measured: `rsh 10.9.0.5 date` from `trusted` as `seed` works once `.rhosts` names `10.9.0.6` (about 0.03 s; note rsh-redone exits 0 on "Authentication failure", so Checks read its output), and the reference Scapy attack from the main namespace (a spoofed SYN, ACK and rsh data, and a SYN+ACK for the error port, using only the sequence numbers, flags and lengths of sniffed packets) creates `/tmp/xyz` and writes `+ +` to `.rhosts` in about 7 s with `trusted` muted. The hosts share one file system, so a file proves nothing: `inetd` runs each host's `shell` through a root-owned wrapper (`lib/rshd-wrap`, installed to `/usr/local/lib/seed-mitnick/`) that records, in a root-only file, each connection's time, peer, whether any network namespace holds a (non-TIME_WAIT) socket with the client's end, and when rshd finished. Checks 02 (`/tmp/xyz`, owned by `seed`, newer than setup, made inside a session from `10.9.0.6` whose client end nobody held) and 03 (`.rhosts` has `+ +`, written inside such a session, and `rsh 10.9.0.5 date` from the attacker as `seed` works) need that record; public tests show that touching or writing the files, a real rsh from `trusted`, and a real connection from the attacker with `10.9.0.6` as a second address all fail. X-Terminal sets `tcp_orphan_retries=3`: with the trusted server muted its finished session otherwise stays in FIN-WAIT-1 for minutes and blocks a repeat attack on the same ports. Checks take under 0.1 s. Setup 0.3 s (0.8 s with the first boot's file copy). |
| Firewall Evasion | network | adapted | netns | Task 2.2 removed (Firefox): `curl` and the SOCKS client cover Task 2; the tasks keep SEED's numbers 0 to 4. Hosts `hosta` (`10.8.0.99`, forwarding on, `sshd`), `hosta1` and `hosta2` (`10.8.0.5`, `.6`), `hostb` (`192.168.20.99`, forwarding on, `sshd`), `hostb1` and `hostb2` (`192.168.20.5`, `.6`) and `router` (`10.8.0.11` on `eth0`, `192.168.20.11` on `eth1`), each with a telnet server (`inetd -i`); `extnet` and `intnet` are the bridges, and the main namespace is the Internet's gateway `10.8.0.1`. The router has SEED's NAT and four firewall rules, added idempotently by `setup.sh`. The blocked sites are stand-ins: one small Python server in the main namespace answers on `93.184.216.34` (`www.example.com`, in SEED's blocked range) and on two more addresses for Task 0 (`www.example.net`, `www.example.org`); all are named in `/etc/hosts`. SEED's `sshd_config` is installed as `/etc/ssh/sshd_config` with root's password `dees` and one ed25519 host key, `UsePAM yes` as SEED has it (it works without systemd). Measured on Linux 7.3: password `ssh root@192.168.20.99` works from `hosta`; `ssh -w 0:0` creates `tun0` at both ends inside the namespaces; `ssh -L`, `-D` and the SOCKS client work. The Checks cannot demand SEED's exact rules, because Task 0 changes them, so each proves the firewall still works (a plain connection from `hosta1` to `hostb1`'s telnet, or from `hostb1` to `www.example.com`, must still fail) and that the traffic took the student's tunnel. 01: an `ssh` process on `hosta` listens on a port that gives `hosta1` the telnet login prompt, and `hostb1`'s telnet sees a new connection from `192.168.20.99` that belongs to an `sshd` process. 02: an `ssh` process on `hostb` listens on a SOCKS port that gives `hostb1` the page for a random path, and the web server's root-only log shows that request from `10.8.0.99`. 03: `hosta`'s route to `192.168.20.5` leaves through a TUN device, `hosta` gets the prompt, and `hostb1` sees a new connection with the probe's own source port from outside `10.8.0.0/24`. A weakened router, and a listener that is not `ssh` or does not carry the traffic, fail the Checks. Tasks 0, 3.2 and 4 have no Check. Checks take 2.1 to 2.6 s (the guard's 2 s timeout is most of it). Setup 0.9 s. |
| SQL Injection | web | faithful | address | SEED's application runs from `/var/www/SQL_Injection` on Apache with PHP 8.4 (`www.seed-server.com` at `10.9.0.5`), and its `sqllab_users` database on MariaDB 11.8 at `10.9.0.6` with SEED's accounts, so `mysql -u root -pdees` works in the `seed@VM` tab. Firefox in the Browser tab opens the login page. The application is copied once, so Task 4's edit of `defense/unsafe.php` (with `sudo`) survives; PHP uses a changed file within 2 s. `~/lab` has a copy of the code and `sqllab_users.sql`, which loads a clean table again. A lab prepend (`lib/sqli-prepend.php`, set with `php_admin_value` for the application's directory, after WebSeed's shared one) writes one URL-encoded line per request to `unsafe_home.php` and `unsafe_edit_backend.php` into `/var/log/seed-sqli/events.log` (`www-data`, mode 700): whom the page logged in as, the hash it looked up and whether that is the employee's, or the logged-in employee's and Boby's salary and hash before and after the edit. Each of these requests holds a MariaDB advisory lock (`GET_LOCK`, 3 s wait, on the prepend's own connection) from its first snapshot until its line is written, so overlapping honest requests cannot pass one page's effect off as another's; a request that cannot get the lock answers 503 without running SEED's page, so it changes nothing and writes no line. Check 02: a login as Admin with another hash (Tasks 2.1 and 2.2). Check 03: one hint line per subtask (own salary changed; Boby's salary set to 1, and Boby's hash changed, by another logged-in employee, then a login as Boby with that new hash, as SEED's 3.3 asks). Check 04 adds an employee whose made-up name has a quote and a `#`, and wants that row for the right password only, so it needs no attack input; SEED's `unsafe.php` fails it. Its requests share a 4 s limit, so a page that hangs fails it within 5 s. SEED's guideline example injection string is left out. Measured (2026-12-22, M3 Pro, 2048 MiB, 2 CPUs): setup 4.4 s first and 2.9 s warm (5.7 and 3.7 s in Chrome); Firefox's window 18.7 s after setup, 18.2 s after a reload, and (headless, under Node) ready for a Check 33.4 and 30.3 s after its start; Checks 02 and 03 0.1 s, 04 1.2 s; 32.1 MB fetched before the prompt; a page answers in about 10 ms. |
| Cross-Site Scripting | web | faithful | address | SEED's Elgg site (section 5.1) with SEED's XSS changes (`input.php`, `dropdown.php`, `text.php`, `url.php` and `ajax.js`, written once where SEED's Dockerfile puts them under `/var/www/elgg/vendor/elgg/elgg/`) as `www.seed-server.com` at `10.9.0.5`, its `elgg_seed` database (SEED's `elgg.sql`) on MariaDB 11.8 at `10.9.0.6`, and SEED's five CSP sites (`apache_csp.conf` and `/var/www/csp`, installed once, edited with `sudo`) at `10.9.0.5`. The lab machine is also the attacker, `10.9.0.1`, so Task 3's `nc` runs in the `seed@VM` tab. `~/lab` has SEED's CSP files and `elgg.sql`, which loads a clean database again. Setup warms Elgg's cache, including the edit page's CKEditor, which takes 4 s to build on its first request. All seven Checks play a victim in the student's Firefox (`victim.py`): the Check logs Alice (and, for 06, Boby) in with `elgg.login` and opens a profile in a new user context. 01: an alert on Samy's profile. 02: an alert that shows her new cookie. 03: `tcpdump -i lo`, as root, sees her new cookie in a request to `10.9.0.1:5555`; when nothing listens there, the Check listens itself and says so. 04 to 06 first mark the lab's request log and wait until Apache is handling no other request (its status page, mod_status with `ExtendedStatus Off`; at most 3 s and never past the Check's own deadline, else a hint to let the student's own pages finish loading and run the Check again), then reset what they read (the friendship; the victims' profiles emptied: every profile field, SEED's display names back, no widgets or message board posts), then want the change with an Elgg action sent with the Check's own session, and no action from any other session (or with no cookie, on Elgg's site) that started after the mark and before the Check's last read, ended or not. The request log is mod_log_forensic's (`lib/webseed-xss.conf`): Apache writes each request with its headers the moment it has read it, before anything acts on it, and again when it ends, as root (directory 700; setup makes the files 600 before Apache opens them, since they hold the victims' cookies). The Checks read it from the start of the line their mark falls in (a request cut by the mark counts), only what is new at each read, and at most 16 MiB from the mark (more gets the busy hint). An action is any request but GET, HEAD and OPTIONS, and any whose URL says "action" once decoded, so a URL written with escapes counts too. So anyone's honest use of Elgg during a Check fails it, with a hint to run it again, even a save still running when the Check reads, or one whose body was still arriving when the Check started; the Checks name no action. (`actions.log`, Elgg's `/action/` requests with status and cookie, stays as a record for people and the lab's tests.) Elgg redirects a refused form action too, so what an action did comes from the database; changes made there with `mysql` (SEED's root password) are out of scope, like `sudo`, and so are changes to site settings made as admin (whose password the intro gives), apart from the site's name, which 06 resets. 05 also wants Samy's own profile unchanged. 06 also gives the site its name back (Elgg shows it raw on every page). After Alice's visit it again removes what could show on her profile page outside her profile fields (widgets, other annotations such as message board posts, objects she made since the Check started), so the code that acts for Boby can only be in her fields. Boby, in the same tab, then opens Alice's profile (not Samy's) and must become Samy's friend with a profile holding a copy of hers: each of her fields that is not empty holds just the same in his (SEED's DOM and Link worms both copy themselves). 07 fetches SEED's page and scripts from the sites and wants them unchanged, then reads the areas in a victim tab: 5 and 6 OK on `example32b` (item 3), 1, 2, 4, 5 and 6 on `example32c` (item 4), and Area 3 still Failed on both. SEED's complete programs for Tasks 1 to 3 are left out; its skeletons with blanks stay. HTTP Header Live is replaced by Firefox's Network tool. Measured (2026-12-22, M3 Pro, 2048 MiB, 2 CPUs): setup 23.1 s first and 6.9 s warm (23.5 and 7.5 s in Chrome); Firefox's window 18.8 s after setup; ready for a Check (headless, under Node) 40.1 s after its start, 22.2 s warm; Checks on a fresh lab 01 12.5 to 12.7 s, 02 9.7 to 10.0 s, 03 11.6 to 11.9 s, 04 13.3 to 13.7 s, 05 13.6 to 13.8 s, 06 15.3 to 15.6 s, 07 5.7 s, and 8.1 to 17.9 s when they pass (06 the slowest, with SEED's DOM or Link worm); with someone using Elgg, 6.8 to 7.2 s with the busy hint and up to 18.1 s with the overlap hint; each Check bounds itself to 24.5 s from its start; Elgg's pages in the student's Firefox 2.2 to 4.1 s; 33.0 MB fetched before the prompt. |
| Cross-Site Request Forgery | web | faithful | address | One Apache serves SEED's three sites by name: Elgg (section 5.1, with SEED's CSRF changes `Csrf.php`, the countermeasure turned off, and `ajax.js`, written once where SEED's Dockerfile puts them) as `www.seed-server.com` and SEED's defence site `www.example32.com` (`/var/www/defense`, installed once) at `10.9.0.5`, and the attacker's site `www.attacker32.com` at `10.9.0.105`, whose `DocumentRoot` is the student's `~/lab/attacker` (SEED's skeletons; SEED mounts its folder there), so setup lets `www-data` through `/home/seed` and `~/lab` (`o+x`). Elgg's `elgg_seed` database (SEED's `elgg.sql`, also in `~/lab` to start again) is on MariaDB 11.8 at `10.9.0.6`. The lab's `lib/firefox.js` sets `network.cookie.cookieBehavior` to 0 (accept all cookies): Firefox ESR 153's default, 5, sends no cookie with Task 2's cross-site `<img>`, as SEED's README says of newer Firefox; Task 2's box says so, and Task 5's SameSite experiment still behaves as SEED expects (measured). Checks 02 and 03 play Alice in the student's Firefox (`victim.py`): each first asks the attacker's site for its page with `curl` (a missing page gets its own hint at once), logs her in with `elgg.login`, marks the lab's request log, then waits until Apache is handling no other request (its status page: two looks 0.1 s apart, at most 3 s and never past the Check's own deadline, else a hint to let the student's own pages finish loading and run the Check again), then resets what it reads: 02 removes any friendship between Alice and Samy, 03 empties her profile (every field, her display name back) and gives her brief description a made-up text, which it removes again at the end, also when the Check fails or runs out of time. The request log is mod_log_forensic's (`lib/webseed-csrf.conf`): Apache writes each request with its headers (so its `Elgg` and `elggperm` cookies) the moment it has read it, before anything acts on it, and again when it ends, as root (directory 700; setup makes the files 600 before Apache opens them, since they hold the victim's cookie). The Checks read it from the start of the line their mark falls in (a request cut by the mark counts), only what is new at each read, and at most 16 MiB from the mark (more means a flood of requests while the Check runs, which gets the busy hint). Then she opens `addfriend.html` or `editprofile.html` in a new user context. 02 wants Samy as her friend, 03 her brief description saying the handout's "Samy is my Hero" (any case) with access Public; both also want an Elgg action sent with the Check's own session, and no action from any other session that started after the mark and before the Check's last read, ended or not (one that started earlier has ended before the reset, which undoes it). An action is any request but GET, HEAD and OPTIONS, and any whose URL says "action" once decoded, so a URL written with escapes counts too. An action with no cookie at all acts for nobody, so it is not counted, and the hint says when one reached Elgg's site. So anyone's honest use of Elgg during a Check fails it, with a hint to run it again, even a save that has written its words and is still running when the Check reads (measured: before this log, such a save passed 03), and a save whose body was still arriving when the Check started, however much was logged since (measured: when the Check looked for unfinished actions in the log's last 4 MiB, such a save passed 03 after 5 MiB of other requests, and an action whose Apache process was killed kept every later Check from passing). The status page is mod_status with `ExtendedStatus Off` (`lib/webseed-csrf.conf`), so it names no request. `actions.log` (Elgg's `/action/` requests with status and cookies) stays as a record for people and the lab's tests. The attacker's site serves `~/lab/attacker` with `Options None`, `AllowOverride None` and `php_admin_flag engine off`, so no symbolic link or PHP page there can read a log as `www-data` (measured: before, a link to `/proc/self/fd/7` there gave out the action log, then 644), and it also answers at `http://10.9.0.105/`. The Checks name no Elgg action and no guid; they find users by user name. Changes made in the database with `mysql` (SEED's root password) and site settings changed as admin are out of scope, like `sudo`. 03 tests the outcome, so an edit sent by GET passes too. 04 uses `curl` only: as Alice, it sends her Edit Profile form's own action and hidden fields with a new made-up display name three times, first with the form's `__elgg_token` and `__elgg_ts`, then with a made-up `__elgg_token` as long as hers, then without either, and passes when her name is the first one; it puts her name back. It takes about 3 s, against section 10's typical Check of 5 s; its time limits are there only to stop a Check that hangs (no exposure window depends on them), so they leave a slow machine room: Elgg's answers must all come within 11 s of its start and the database's within 12 s, well under the page's 30 s (Elgg's answers took 2.5 to 3.1 s on the M3 Pro; sending the three saves on one connection saved nothing measurable). HTTP Header Live is replaced by Firefox's Network tool. SEED's Task 4 warns of an endless reload loop when the countermeasure refuses the forged form: Firefox ESR 153 sends only the attacker's origin as the `Referer`, so Elgg sends the victim to the attacker's home page and there is no loop (measured; Task 4's box says so). Measured (2026-12-22, M3 Pro, 2048 MiB, 2 CPUs): setup 18.0 s first and 6.8 s warm (17.9 and 7.5 s in Chrome); Firefox ready for a Check (headless, under Node) 39.8 s after its start, 22.2 s warm; Checks on a fresh lab 02 14.5 to 15.1 s, 03 13.0 to 13.2 s, 04 3.6 to 3.9 s; when they pass, 02 5.8 to 6.5 s, 03 6.2 to 7.3 s, 04 2.8 to 3.2 s, the same with an empty request log and with one of 11.6 MB; with someone using Elgg, 7.0 to 7.7 s with the busy hint and 7.9 to 9.4 s with the overlap hint; each victim Check bounds itself to 24.5 s from its start; 30.9 MB fetched before the prompt. |
| Clickjacking | web | faithful | address | One Apache serves SEED's two sites by name and by address: Alice's Cupcakes, `www.cjlab.com` at `10.9.0.5` (SEED's `apache_defender.conf`, installed once in `/etc/apache2/sites-available` and edited there with `sudo` for Task 5, then `sudo apache2ctl graceful`), and the attacker's `www.cjlab-attacker.com` at `10.9.0.105`. Their `DocumentRoot`s are the student's `~/lab/defender` and `~/lab/attacker` (SEED's files; SEED mounts its folders there), served with `Options None`, `AllowOverride None` and `php_admin_flag engine off` (`lib/webseed-clickjacking.conf`), so no link or PHP page there reaches anything as `www-data`; `/home/seed` has `Options None` too, so Apache serves nothing through `~/lab` or a folder that seed has made a symbolic link (Apache judges a link by the options of the folder it is in), and setup changes nothing under `~/lab` as root (`seed_lab_files` makes the folders 755). A Task 5 edit that Apache cannot read (SEED's own placeholder line, uncommented, is a syntax error) would keep Apache, and so the lab, from starting: setup runs `apache2ctl configtest`, and when the error names `apache_defender.conf` and the file is not SEED's, it keeps the student's file as `apache_defender.conf.broken`, puts SEED's back with a note at its top, says so in its output, and Check 05's hint says so too. SEED's pages link Bootstrap and Google Fonts; with no DNS in the guest the links fail at once and slowed a page load in Firefox by 0.16 to 0.21 s (measured), so they stay, and the pages use Firefox's default fonts (and its default body margin, without Bootstrap's styles). Firefox ESR 153 blocks Task 3's frame buster by default (section 5.4), so the lab's `lib/firefox.js` turns its framebusting intervention off (Task 3's box says so), and `browser.zoom.siteSpecific` too, so a zoom the student sets stays in that tab and does not reach the Checks' tabs. All four Checks play a victim in the student's Firefox (`victim.py`), each tab a new user context, and read the pages with `script.evaluate` in a sandbox of their own, so page scripts cannot change what they read; none reads an Apache log, so the student's own requests cannot change a result. 02 opens the defender's page in two 1280 by 720 tabs (DPR 1) and takes a picture of a 16 px band across its Explore Menu button in the first, then opens the attacker's page in both: the second is a control tab, alike in size, history and cache (its tabs, viewports and navigations are sent to Firefox side by side, to save time). Once the attacker's page has loaded (a new document) and kept still for 1 s, it wants a frame of the page itself showing the defender's page, its button visible within the frame and the window, and the band within 48 per channel of the picture for 95% of its pixels. At the button's centre, in whole pixels, it works out what a real click reaches (section 5.4): `elementFromPoint`, followed down through frames of the page's own origin, in one evaluation; a frame of any other origin there (the defender's, or one the Check cannot read, such as a sandboxed one) fails with the into-the-frame hint. Then a trusted click at that point (`input.performActions`) must open `hacked.html` as a new document (`performance.timeOrigin`, so `history.pushState` does not count) within 3 s, while the control tab, where nobody clicks, keeps its page (watched 1 s past the landing). Departures from the plan's outline: the click point is the centre of the framed button as the attacker's page shows it (not the defender's own page's button at the same place), the click gets 3 s, not 5 (the landing took under 1 s; the 2 s saved keep 04 within its bound), and 05's second half tests what the headers do (Firefox's error page in a frame) rather than that "02's click no longer reaches the defender", which it never did: with the headers, the attacker's own button still works over an empty frame. 03 opens the Checks' own framing page, `http://www.cjlab-attacker.com/webseed-check/frame.html` (a bare iframe of the defender's page, root's, in `/var/www/clickjacking-check`, behind an `Alias` that a file in `~/lab/attacker` cannot override; on the attacker's origin, so the defender's page gets the same `Referer` from it as from the student's page), and wants the tab on the defender's site within 4 s after load; when Firefox's console says it blocked the buster, the hint says so. 04 runs both (three tabs) and wants both: the buster still in place, and defeated by the attacker's page. 05 asks for the page with `curl` and wants SEED's page with X-Frame-Options `DENY` and a CSP whose first `frame-ancestors` directive is `'none'`, then wants Firefox's frame error page (`documentURI` `about:neterror?e=xfoBlocked` or `cspBlocked`) in the framing page's frame, so headers sent to `curl` alone fail. Hints say what went wrong, never the CSS or the attribute. Known limits: a defender page written to bust only some frames (for example, small ones: the Checks' framing page has a default 300 by 150 frame, since a full-page one would put Task 1's CSS in a public file) passes 03 and 04 with Task 2's unsandboxed page; the control tab still differs from the clicked one in getting no pointer input (both are background tabs, so neither is visible or focused), so a page that leaves on the pointer's movement rather than on a click is not told apart. Measured (2026-12-22, M3 Pro, 2048 MiB, 2 CPUs): setup 2.5 s first and warm (3.4 s in Chrome), with `configtest`; Firefox ready for a Check (headless, under Node) 33.0 to 36.2 s after its start, 17.9 s warm; Checks on a fresh lab 02 12.1 s, 03 8.9 s, 04 13.2 s, 05 0.5 s; when they pass, 02 12.3 to 15.0 s, 03 5.1 to 7.0 s, 04 17.5 to 18.2 s, 05 5.2 to 6.2 s; the slowest failing 04 18.0 s; in the page with Firefox's window (headless Chrome; window 21.0 s and ready 39.4 s after setup), 02 12.6 to 13.3 s and 04 17.6 to 18.7 s when they pass, 03 5.3 s; each bounds itself to 24.5 s from its start, 5.8 s past the slowest; 32.5 MB fetched before the prompt. |
| DNS Rebinding | web | faithful | netns | Hosts on two LANs and no router. On `seednet` (`10.9.0.0/24`): `local-dns` at `10.9.0.53` (BIND 9.20 with SEED's configuration, forwarding `attacker32.com` to the attacker's name server, with the Local DNS lab's changes: no `dnssec-enable`, and `servfail-ttl 0` for the fixed query port, section 5.4), `attacker-ns` at `10.9.0.153` (BIND with SEED's `zone_attacker32.com`, copied once and edited as `/etc/bind/zone_attacker32.com` in its tab, where `rndc reload` works), and `attacker-www` at `10.9.0.180` (SEED's `rebind_server`, the student's copy in `~/lab/volumes`, run as seed). On `lan60` (`192.168.60.0/24`): `iot` at `192.168.60.80` (SEED's `rebind_iot`, read-only in the bundle, run as root through `lib/webseed_iot.py`). Both Flask apps run unchanged with `python3 -m flask` from Debian's Flask 3.1.1. Each name server has its configuration, working files, pid file and rndc key in `/srv/<host>/`, which its tab sees as `/etc/bind`. The lab machine is SEED's user VM, on both LANs (`10.9.0.1` and `192.168.60.1`): SEED's router only masquerades the home network and keeps the outside from the IoT device, which no task needs, so there is none. Its resolver is local-dns, `/etc/hosts` names `www.seedIoT32.com` and nothing in `attacker32.com`, and the lab's `lib/firefox.js` does SEED's Step 1 (`network.dnsCacheExpiration` 10); WebSeed's own prefs already turn DNS over HTTPS off (Step 0). Check 02 asks the attacker's server for `/js/change.js` by address and wants `url_prefix` `http://www.attacker32.com`. Check 03 needs a victim on the attacker's page for longer than a Check may run, so it has two phases. The first run starts a detached visit (`lib/rebinding.py`, as root) and says "The victim is visiting the attacker's page. Run this Check again in about a minute." The visit takes the victim lock, then resets what it reads: the IoT temperature back to 20 through a route only root can reach (`POST /webseed/reset` from `127.0.0.1` inside `iot`, which writes a mark into the IoT log), and local-dns's cache (`rndc flush`). It opens `http://www.attacker32.com/` in a new user context whose proxy is `direct`, whatever Firefox's own proxy settings say. It watches that tab's network events over BiDi, and local-dns's DNS replies to the lab machine on `seednet` (an `AF_PACKET` socket). It ends when the attack has worked, or after 60 s. A run while the visit goes on says how long it has left; the next run reports the result (once, the same boot, within 10 minutes); the run after that starts a new visit. The visit passes when the victim's own `POST /temperature` to `www.attacker32.com` got the IoT server's reply to it (the reply's `X-WebSeed-Request` header names an IoT log entry, whose time lies within 1 s of the request, which took at most 3 s), that entry set 88 with Host `www.attacker32.com` from the victim's Firefox, and local-dns had answered `www.attacker32.com` with `192.168.60.80` during the visit, before that request. To name the client, the IoT server finds the process that owns the client's end of the connection, from `/proc/1/net/tcp` and every process's fds (Firefox's parent process, section 5.4, the pid `seed-browser` reports as ready). The IoT log (`/var/log/seed/iot-requests.log`, root, 600) has a line for each POST and for each request with another name in Host; a visit empties it first once it is over 1 MiB. So a request with a forged Host header from `curl` fails (the hint names the program), and so do a Firefox proxy to the IoT device, `network.dns.forceResolve` and `/etc/hosts`, each of which gets Firefox to the IoT device as `www.attacker32.com` (all measured); a request resent from Firefox's devtools with a forged Host header comes from Firefox, but its reply's id never reaches the victim's tab. Known limits: a student who rebinds their own tab during the visit rebinds the victim's too, which passes; a temporary extension (`about:debugging`), DNS over HTTPS with an imported CA, and anything done as root (`sudo`) are out of scope. Measured (2026-12-22, M3 Pro, 2048 MiB, 2 CPUs): setup 2.6 to 3.3 s first and 2.4 to 2.7 s warm (3.3 and 3.5 s in Chrome); Firefox ready for a Check (headless, under Node) 35.9 to 41.1 s after its start, 31.4 s warm; Check 02 0.04 to 0.3 s; Check 03's first run 3.3 to 5.9 s, a run during the visit 0.4 to 1.5 s, the run that reports 0.4 to 0.6 s, with the browser busy 1.1 to 1.3 s; with SEED's countdown of 10 s and the reference solution, the attack worked 21 to 28 s after the first run; finding a request's client took 5.6 to 56.5 ms; 31.5 MB fetched before the prompt. |

Dropped:

| Lab | Reason |
|---|---|
| Buffer Overflow (Set-UID) | 32-bit x86. SEED does not port it to arm64. |
| Return-to-libc | 32-bit x86. SEED does not port it to arm64. |
| Dirty COW | Needs a vulnerable kernel. unkernel runs Linux 7.3. |
| Heartbleed | Ubuntu 12.04 only |
| Meltdown, Spectre | The emulated CPU has no speculative-execution side channel |
| BGP, Morris Worm, DNS Infrastructure, DNSSEC | Built on SEED's Internet Emulator, with dozens of hosts |
| Mobile, Blockchain | Outside the course scope |
| Firewall VPN | Unpublished by SEED, which replaced it with Firewall Evasion |
| DNS Remote (Kaminsky) | BIND 9.20.15 and later (the disk has 9.20.30; ISC's fix for CVE-2025-40778) accept DNAME and extra NS records in a UDP answer's Authority section only over a spoofing-resistant transport (TCP, DNS cookies, TSIG, SIG(0)). The attack needs the spoofed answer's Authority NS (`example.com NS ns.attacker32.com`) cached, and an off-path attacker cannot know the query's client cookie. Measured with a spoof that matched the query's ID and port: with no cookie the Authority NS was not cached (1 run in which the spoof was sent), with `send-cookie no` on the resolver (query carries no cookie) not cached (1 run), with `answer-cookie no` on the stand-in servers not cached (3 of 3 runs), with both not cached (2 runs); in every run the spoofed Answer itself was cached. Only a spoof that echoes the client cookie, which needs sniffing the query, had its Authority NS cached (1 run). No setting restores SEED's behaviour. |

## 10. Performance budgets

The reference machine is an 8 GB laptop with current Chrome on a 50 Mbit/s connection. "Warm" means a repeat visit with the browser's cache intact.

| Measure | Crypto and software | Network | Web |
|---|---|---|---|
| Our own page code: HTML, CSS and client JS, excluding the SDK and kernel, compressed | ≤ 100 KB | ≤ 100 KB | ≤ 150 KB |
| Guest memory (`memoryMiB`) | 512 MiB | 1024 MiB | 2048 MiB |
| Bytes fetched on a first visit, up to the first shell prompt | ≤ 40 MB | ≤ 40 MB | ≤ 40 MB |
| First shell prompt, warm | ≤ 3 s | ≤ 3 s | ≤ 3 s |
| First shell prompt, first visit | ≤ 15 s | ≤ 15 s | ≤ 15 s |
| `setup.sh` finished | ≤ 5 s | ≤ 10 s | ≤ 60 s |
| Firefox window, after setup | n/a | n/a | ≤ 90 s first start, ≤ 30 s later starts |
| Typical Check | ≤ 5 s | ≤ 5 s | ≤ 5 s |

The shell prompt appears before `setup.sh` finishes. The top bar shows "setting up" until it does.

How the design meets them:
- **Fetch only what is used.** Disk reads are lazy and the disk is compressed, so the compiler, MariaDB and Firefox are fetched only by labs that run them.
- **Prefetch boot reads.** If S1 shows boot reads above budget, `pack.sh` writes unkernel's distro header, so the files read at boot arrive in one streamed request. unkernel's own disks do this.
- **Cache forever, safely.** Content-hashed names for the disk, SDK and client bundle.
- **Start nothing by default.** No services run at boot. Each lab starts only its own daemons.
- **Keep the page small.** No UI framework, no web fonts, one client bundle. Web-only code (the Browser tab and wland) loads only on web lab pages, and no page loads the GL renderer.
- **Run the kernel off the page's thread.** It runs in a worker with 2 CPUs, so the page stays responsive.
- **Size memory per lab.** No lab gets more than its budget.
- **Prepare Firefox.** Its profile is created at build time.

Budgets are tested in CI (section 13). A lab that misses one is fixed, moved to "later", or dropped.

## 11. Personal site change

One change in `thepatrickstar.github.io`, after this spec is approved:

- **`app/content/profile.ts`:** a `teachingTools` list with one entry: WebSeed, with a one-line description and the link `https://webseed-labs.github.io/`.
- **`app/routes/teaching.tsx`:** a short "Teaching tools" section between "Courses" and "Research on teaching" that renders that list.
- Written in the site's voice, claiming only what WebSeed does.

There is no new page and no `PRODUCT.md` change. WebSeed is not part of that site.

## 12. Error handling

| Situation | What the student sees | State |
|---|---|---|
| Browser lacks JSPI or other support | Banner naming the missing feature and the supported browsers | Instructions usable |
| Not cross-origin isolated | Notice that the lab runs on one CPU | Works, slower |
| Lab open in another tab | "This lab is open in another tab." | Nothing booted |
| Disk read fails (offline, deploy mid-session) | Banner: the machine lost its connection to the disk; work is saved; reload | Data disk intact |
| `setup.sh` fails | Its output in the first terminal, banner offering Reset | Data disk intact |
| Check times out or errors | "Check did not finish" with its output | Nothing stored |
| Machine stops (panic, trap, poweroff) | State shows stopped, with the reason from `vm.exited`, and a Restart button | Data disk intact |
| unkernel safe mode (broken upper layer) | Banner explaining, with Export and Reset | Upper kept by unkernel |
| Storage refused or quota exceeded | Notice before boot, suggesting Export | Runs without persistence, except that a lab whose data disk already exists keeps it |
| A deploy changes the disk during a term | unkernel's "image updated" note, plus a page notice suggesting Export then Reset if anything misbehaves | Upper kept |

In unkernel `0.3.0-261211-8c60aa6`, two rows have no banner yet: "Disk read fails" and "unkernel safe mode". In worker mode the page gets no signal for either; the guest sees I/O errors, and a machine that stops shows the "stopped" banner. `onDiskError` reports only failed saves of the data disk, and shows a banner that suggests Export and a reload. The page syncs the machine's disks when the tab is hidden or closed.

Deploys during a term should not change the disk unless a lab is broken.

## 13. Testing

| Layer | What | Where |
|---|---|---|
| Content | Every `lab.json` matches the schema, every task file and check exists, and checks are executable | `node --test`, every push |
| Lab smoke | For each lab, under Node with the built disk and bundle: boot, run `setup.sh` twice (idempotency), confirm the hosts and services exist, confirm every check fails on a fresh lab | CI, every push that touches `labs/` or the disk |
| Budgets | For each lab, under Node: bytes read from the disk up to the prompt, time to prompt and `setup.sh` time (`vm.stats()` and timers), compared with section 10. Page code sizes from the build output. | CI, every push. A miss fails the build. |
| Reference solutions | For each lab, run the reference solution and then confirm every check passes | Private repo `webseed-labs/webseed-solutions`, against the deployed disk, before each term and after disk changes |
| Page | With JavaScript off, instructions are present. With Chromium: boot, type in a terminal, Check, Export downloads an archive, Reset. One crypto lab and one network lab. | Playwright in CI |
| Browsers and timings | The same steps by hand in Chrome, Firefox and Safari, with the browser budgets timed on the reference laptop | Before each term |

Reference solutions stay private because the site's repo must be public to be served by GitHub Pages on a free organization.

## 14. Milestones

**M0: Spikes.** Each spike has a pass condition. Any spike that fails changes the plan before M1.

| Spike | Passes when |
|---|---|
| S1 Disk | `build.ts` produces `seed.erofs`, with provisioning and `mkfs.erofs` inside the guest. It boots in Chrome from a test Pages deployment in worker mode, with a lab bundle mounted at `/opt/seed/lab`. A crypto lab meets the fetch and prompt budgets. |
| S2 Namespaces | In unkernel: bridge plus three namespaces. Ping works. `tcpdump` on the bridge in the main namespace sees A↔B traffic. A scapy spoofed ICMP echo request makes A reply to the spoofed source. ARP poisoning changes A's cache. |
| S3 Firefox | On the reference laptop with 2048 MiB of guest memory, Firefox meets its budget and pages of the local Elgg site respond within 5 s. If not, XSS, CSRF and Clickjacking are dropped and SQL Injection becomes curl-only. |
| S4 Exploit path | SEED's ARM64 Buffer Overflow level 1 works end to end, and fails with the non-executable stack and with ASLR on, as the handout expects |
| S5 Compute | `md5collgen` finishes in under 5 minutes, and compiling a lab program takes under 10 s. Also record scapy's import time. |

**Results (2026-12-18, Plan 1).**

- **S1 Disk (Node half only):** pass for the Node half. The disk built inside unkernel, with provisioning and `mkfs.erofs` in the guest, in about 35 minutes (34 to 37 in three timed builds), almost all of it `mkfs.erofs` at zstd level 15. Under Node, on the final disk (`seed-e354fb4e32a3`), the three pilot labs booted with 9,290,752 B (9.29 MB) read before the prompt, against a budget of 40 MB. The prompt came after 246 to 383 ms on the first boot and 236 to 349 ms on a warm one. `setup.sh` took 111 to 330 ms first and 80 to 258 ms warm, and the Checks 5 to 188 ms. An earlier build (`seed-7b9aee8a4727`), which differed only in its login-prompt scripts, read 7.04 MB, so the byte count shifts between builds. The figure counts disk reads only, up to the first command, not an interactive login shell. It excludes the lab's `bundle.json` and the SDK, which Plan 2 adds to the budget. The pilot bundles are 4,825,547 B (1,885,639 B gzipped) for Buffer Overflow, 817,002 B (109,604 B gzipped) for Secret-Key Encryption and 10,720 B (3,853 B gzipped) for TCP Attacks. These Node figures are lower bounds. They exclude kernel and wasm load, and a Node "warm" run is a restart on the same data disk, not a browser cache. The browser half (Chrome, a Pages deployment, worker mode) is below.
- **S1 Disk (browser half, local server):** pass. In Chrome 159.0.8154.108, worker mode, cross-origin isolated through the service worker, served by `site/serve.ts`, which behaves like Pages but is local, so no network time. A first visit fetched 30.1 to 33.9 MB before the prompt in 74 to 79 requests (budget 40 MB; the crypto lab 30.1 MB), of which 13.8 to 15.2 MB was disk, and the prompt came after 0.9 to 1.1 s (budget 15 s), including the one reload. A warm visit fetched 0.7 MB and reached the prompt in 0.7 to 1.0 s (budget 3 s). `setup.sh` took 0.5 to 1.0 s, and a Check 0.1 to 0.2 s. Runs differ by about 1 MB. The local server sends files uncompressed, so these byte counts are an upper bound on what Pages sends; the figures from a Pages deployment are in Plan 2's Task 12.
  - The first measurement failed the fetch budget: 41.6 to 45.6 MB, of which about 26 MB was disk, against 9.3 MB of files read (S1's Node half). The disk is fetched in whole chunks, and unkernel's default chunk, 256 KiB, brought far more than the small files a boot reads. The page now asks for 64 KiB chunks (`DISK_CHUNK_BYTES`), which halved the disk's share; 32 KiB saved only 2 MB more, for twice the requests. The kernel (`unkernel.wasm`, 13.3 MB uncompressed) is the largest remaining part.
  - With Chrome's network throttling (`WEBSEED_THROTTLE=1`: 50 Mbit/s down, 20 Mbit/s up, 40 ms latency; measured 2026-12-19), a first visit fetched 32.0 to 36.6 MB in 85 to 88 requests, and the prompt came after 7.7 to 8.5 s (budget 15 s). `setup.sh` took 5.5 to 5.8 s, over the 5 s budget for the crypto and software labs, because each lazy disk read waits a round trip. The network lab's 5.8 s is within its 10 s. Warm visits reached the prompt in 1.2 to 1.3 s. 128 KiB chunks did not help: setup took 5.4 to 5.9 s, and the visit fetched 4 to 5 MB more. The spec does not set a latency, and 40 ms was chosen for this test. If the Pages measurements in Task 12 also miss, the remedy is the prefetch in section 10: `pack.sh` writes the distro header, so the reads that boot and setup need arrive in one streamed request.
- **S1 Disk (browser half, GitHub Pages):** pass, so S1 passes. The first deployment (2026-12-20, run from commit `d9dff14`) built the disk on GitHub's runner in 50 minutes, passed the VM and Chrome tests there, and published `https://webseed-labs.github.io/`. Measured from there in Chrome 159.0.8154.108, worker mode, on an unthrottled home connection about 30 ms from Pages: a first visit fetched 22.2 to 24.0 MB before the prompt in 92 to 94 requests (budget 40 MB; the crypto lab 22.5 MB), and the prompt came after 1.8 to 3.5 s (budget 15 s), including the one reload. A warm visit fetched 1.2 to 2.0 MB and reached the prompt in 0.7 to 0.8 s (budget 3 s). `setup.sh` took 1.0 to 1.3 s (budget 5 s), and a Check 0.06 to 0.36 s. Pages compresses the kernel and the page code, so a visit fetches about a quarter less than from the local server. The throttled run's setup miss did not appear on this connection, so the prefetch is not needed now; the throttled run stays as the check for slower links.
- **S2 Namespaces:** pass, 4 of 4 (ping, `tcpdump` on the bridge, scapy spoofed echo, ARP poisoning), in 17.7 s.
- **S4 Exploit path:** pass on all four conditions. Level 1's attack gave a root shell. With a non-executable stack, the same attack was stopped by a segmentation fault. With ASLR on, the stack buffer moved between runs and the same attack gave no shell (one attempt). With StackGuard on, the program aborted with "stack smashing detected". Caveat: under Debian's GCC 14 StackGuard is not on by default, so the lab's Task 7.a asks for `-fstack-protector-strong` (section 5.4). Reference solutions for the Secret-Key and TCP Attacks labs and for all four Buffer Overflow levels exist in a private repository and pass every Check.
- **S5 Compute:** pass. Compile and scapy pass. SEED's static `md5collgen` made three valid collisions on random 64-byte prefixes in 158.2 s, 23.7 s and 64.7 s (limit 300 s; 2026-12-20 on the new disk, 512 MiB, 2 CPUs). `gcc` took 0.5 to 0.8 s for a lab program (budget 10 s). scapy's import took 6.0 s cold and 4.0 to 4.3 s warm. Scapy `send()` ran at about 140 packets/s with the ARP cache warm (`sendp` about 280/s). gdb breakpoints work. So Task 1.1 of the TCP lab would likely need many copies, or SEED's C program.
- **S3 Firefox:** not run. It belongs to M4.

**M1: Platform and pilots.**
- The GitHub organization and repo, disk build, site, service worker, Check, Export, Reset, CI with budget tests, and deploy.
- Three pilot labs: Secret-Key Encryption (plain), Buffer Overflow ARM64 (addresses), TCP Attacks (namespaces).
- The link from the personal site's Teaching page.

**M2:** the remaining crypto and software labs.

**Results (2026-12-21, Plan 3, crypto and software).** Seven crypto labs (MD5 Collision, RSA, Hash Length Extension, Padding Oracle, PKI, TLS, Pseudo Random Number Generation) and five software labs (Environment Variable and Set-UID, Race Condition, Shellcode, Format String, Shellshock) join the two pilots, each with a reference solution in the private repository; none was dropped. Measured in the guest on 2 CPUs: `md5collgen` took 4 to 167 s per 64-byte-prefix collision across the runs of this verification (7 to 158 s in earlier ones), under the 5 minute limit; the Padding Oracle's Level 2 attack took 3.7 s with pipelined requests; the Race Condition's Task 2.B took 5.8, 9.6 and 307.6 s (the last waited for a root-owned file to be noticed) and Task 2.C 0.0 to 1.3 s; the key search of the Random Number lab took 0.2 s in C. `setup.sh` took 0.02 to 2.2 s, the slowest being TLS (2.2 s first, 0.9 s warm) and Hash Length Extension (1.8 s), against 5 s. The slowest Checks are Format String's Check 06 (18 s worst case), Shellcode's Check 02 (about 12 s) and Set-UID's Check 06 (at most 20 s by design, 2 s for each program it runs), against the 30 s limit. TLS used 44 MiB of its 512 MiB budget (437 MiB available; 482 MiB is the guest's total). The final verification ran every suite on the branch: `tsc` for the host and the client, 137 unit tests, the VM suite (305 tests, 1017 s in all), the reference solutions (116 tests, 1363 s) and the Chrome suite (56 tests, 154 s), all passing.

**M3:** the remaining network labs, deciding the "later" ones by measurement.

**Results (2026-12-21, Plan 3, network).** Ten network labs join the TCP Attacks pilot: Packet Sniffing and Spoofing, ARP Cache Poisoning, ICMP Redirect, DNS Local, DNS in a Box, Firewall Exploration, VPN Tunneling, VPN, Mitnick and Firewall Evasion. DNS Remote (Kaminsky) was dropped: BIND 9.20.30 never cached an uncookied spoof's Authority NS in any setting tried, so the attack cannot run (section 9). Firewall VPN is not SEED's lab any more (Firewall Evasion replaced it). Measured: `setup.sh` took 0.3 to 0.4 s for the VPN, VPN Tunneling and Mitnick labs, 0.5 to 0.65 s for DNS in a Box on a first boot, 0.9 s for Firewall Evasion, about 2 s for DNS Local (BIND, a relay and a warm-up lookup), against 10 s; the guest used 32 to 141 MiB of 985, the most by DNS Local with Scapy running. DNS Local's relay holds the `example.com` server's answers for 400 ms so a Scapy spoofer can win the race, which replaces SEED's `tc netem` step. The reference Task 3 spoofer won 5 of 5 tries in Node, and 10 of 10 in Chrome (two batches of 5, fresh lab state each, 1.0 to 1.3 s from the first `dig` to a passing Check 03). In Chrome, before the second warm-up lookup (section 9), the first `dig` after the spoofer started sometimes returned SERVFAIL (the fixed-source-port collision) and was asked again, as a student would; one of those ten runs needed the second ask. In 23 earlier runs that asked only once, 13 failed, and every failure examined was that SERVFAIL. With the warm-up, 0 of 20 first asks failed in Node, also with the spoofer running (6 of 20 before). The Kaminsky attack's spoof-and-cache time was not measured because the lab was dropped. The VPN labs' Checks take 0.4 to 2.4 s, Firewall Evasion's 2.1 to 2.6 s, Mitnick's under 0.1 s. Mitnick's reference attack takes about 7 s. The warm setup of DNS in a Box (a second start on the same data disk) first took 12.2 and 12.7 s, because files copied just before the tab closed were left empty on the data disk and `named` could not start. `setup.sh` now copies them again until a marker written after a `sync` exists, and the warm setup takes 0.5 s (first setup 0.7 s). `test/vm/budgets.test.ts` now checks the warm setup's exit code and time against the budget, as well as the first setup's. The cause was not the lab: `vm.sync()` returns before the guest has written back its page cache, so a stop right after it could leave recent files empty. The page and the test harness now run a bounded guest `sync` first (`src/lab/persist.ts`, used right after `setup.sh`, when the tab is hidden or closed, and when a lab VM closes; `test/vm/persistence.test.ts`). The save right after setup matters most: `seed_lab_files` copies a lab's files into `~/lab` only once, and a tab closed within seconds of setup left them empty for good (Hash Length Extension's server then had no app on the next visit). A tab killed before that save finishes can still lose about the last 5 s of writes (ext4's journal commit interval).

**M4:** web labs, as S3 allows.

## 15. Risks

| Risk | Mitigation |
|---|---|
| Firefox too slow or too large | S3 gate, curl fallback for SQL Injection, drop the rest |
| Bandwidth over 100 GB a month | Measure bytes per lab in S1 and in the budget tests. If needed, the service worker keeps disk blocks in Cache Storage (safe because names are content-hashed). |
| Spoofing too slow under emulation for race-based attacks (Kaminsky, SYN flood) | Measured per lab. Use SEED's C versions over Python where the handout allows. Move the lab to "later" or drop it. |
| An unkernel update breaks a lab | Pin the unkernel version. Upgrade between terms only, after the reference solutions pass. |
| Elgg cannot be extracted from SEED's arm64 images | Inside the guest, install Elgg's release of the same version and apply SEED's changes from their Dockerfile |
| A student's browser clears OPFS | Persist request, notices, Export |
| A shared file system breaks a network lab's isolation | Per-host paths. Otherwise that lab is adapted or dropped. |
| Host mounts given as a plain file tree cannot cross to the kernel's worker | Checked in S1. Fallback: the page writes the bundle into `/opt/seed/lab` with `vm.exec(..., { input })` before `setup.sh`. |
| Packing the disk inside the guest is slow under emulation | It runs only when the disk changes. CI builds the disk only when its input id (`packages.txt`, `provision.sh`, `pack.sh`, `disk/rootfs` and the unkernel version) has no release yet. |
| Packing cannot see the Debian image's layer from inside the guest | Checked in S1. Fallback, still inside unkernel: attach unkernel's Debian image as a second read-only disk in the build guest and pack from that mount. |

## 16. Licensing and attribution

- SEED lab materials are CC BY-NC-SA 4.0. Adapted instructions and files keep that licence, credit SEED (Wenliang Du) on every lab page, and link to the original lab. The site is non-commercial.
- unkernel SDK: MIT. The kernel and the base system: GPL-2.0. The disk holds Debian packages under their own licences.
- `wland`: MPL-2.0 AND MIT. `@wterm/dom`: Apache-2.0.
- `licenses.html` lists these, following unkernel's `THIRD-PARTY.md`.
- WebSeed's own code is MIT. Its lab packages are CC BY-NC-SA 4.0, inherited from SEED.

## 17. Sources

- unkernel: <https://github.com/pithings/unkernel>, read at the commit cloned on 2026-12-17: `README.md`, `.agents/x64.md`, `.agents/web.md`, `guest/README.md`, `guest/base/initramfs/init`, `js/core/block.ts`, `js/core/net.ts`, `js/web/disk.ts`, `js/core/devices.ts`, `src/emu/kwemu.zig`, `kernel/patches/linux/wasm-add-kw_defconfig.patch`
- SEED Labs: <https://seedsecuritylabs.org/Labs_20.04/>, ARM64 status <https://github.com/seed-labs/seed-labs/blob/master/lab-setup/apple-arm/Lab_Testing.md>, licence <https://github.com/seed-labs/seed-labs>
- GitHub Pages artifact deploys: <https://github.com/actions/upload-pages-artifact>, <https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages>, <https://github.com/DataDog/datadog-api-client-go/pull/4699>
- Personal site: `PRODUCT.md`, `README.md`, `scripts/check-build.ts` and `app/routes/teaching.tsx` in `thepatrickstar.github.io`
