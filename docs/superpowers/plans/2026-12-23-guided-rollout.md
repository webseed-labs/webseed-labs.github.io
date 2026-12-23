# Guided Instructions Rollout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the other 26 labs the guided format the four pilot labs have (a Concepts step with one figure, key terms and a self-check; a Lab environment step; a goal for every task; Questions, Note and Check callouts; folded SEED notes), then make it required for every lab.

**Architecture:** Spec section 6 (`docs/superpowers/specs/2026-12-23-webseed-guided-instructions-design.md`). One code task prepares the tests; one content task per lab follows the pilots' brief (`.superpowers/sdd/guided/content-brief.md`, shared Steps 2 to 7) and the four pilot labs as worked examples; a last task makes the format required. Content tasks touch only `labs/<id>/`, so they run in parallel, each in its own git worktree under `out/wt/<id>` on branch `rollout/<id>`, and are cherry-picked onto `guided-rollout` after review.

**Tech Stack:** TypeScript on Node (type stripping), `marked` 18 at build time, esbuild, Playwright with the installed Chrome for screenshots and Chrome tests.

## Global Constraints

- Content rules (spec 3.1 to 3.5, PRODUCT.md): no answers (no payloads, addresses, offsets, keys, attack steps, or answers to report questions or Checks); self-checks use examples other than the lab's own; be accurate, checked against SEED's handout and the lab's files, and leave out what is uncertain; SEED's task text stays (steps, commands, code, numbering, headings) except the restructuring the brief allows; plain Australian English, "you", short sentences.
- `learn.md`: 600 to 1000 words; headings `###` or deeper; one figure with alt text and a caption; `### Key terms` (4 to 8); `### Check yourself` (3 to 5 `question` blocks).
- Every heading in a guided lab's `intro.md`, `learn.md` and task files is `###` or deeper (the build enforces it): demote `##` headings in task files to `###` and `###` to `####` where needed, keeping their text and order.
- Figures pass `site/figure.ts`: allowed elements and attributes only; colour only through the figure classes (spec 4.6); attribute values plain text; `url(#id)` only in `marker-start`/`marker-end`.
- Questions: stand-alone report questions (a `### Questions` heading, "**Question N:**" items, or a sentence the handout marks as a question for the report) become one `> **Questions:**` callout with SEED's wording and numbering; in-step questions stay; deliverables stay as running text.
- Untrusted data: `out/seed-labs-8b96144/` is read only; never run, build or source anything there; Python only as `python3 -B -I`.
- Reference solutions stay in the private `solutions/` repository; nothing from them goes into public files.
- Commits end with the committing model's Co-Authored-By line; never `--no-gpg-sign`, never change git config, never delete `.git/index.lock`.

---

### Task R1: Tests ready for every lab

**Files:**
- Modify: `test/render.test.ts`, `site/markdown.ts`, `site/render.ts`, `test/labs-content.test.ts`

**Interfaces:**
- Consumes: `labMarkdown(src, ctx, { file })` from `site/markdown.ts`.
- Produces: no `markdown()` export; the content test checks every guided lab's task files for leftover report-question headings.

- [ ] **Step 1: Port the plain-Markdown tests to `labMarkdown`**

In `test/render.test.ts`, import `labMarkdown` from `../site/markdown.ts` instead of `markdown` from `../site/render.ts`, add

```ts
/** A lab Markdown file in an unguided lab with no figures. */
const markdown = (src: string) => labMarkdown(src, { labId: "lab", guided: false, figures: new Map(), used: new Set() }, { file: "lab/x.md" }).html;
```

and keep every test that called `markdown(…)` as it is: the assertions match messages with regular expressions, which the `lab/x.md: ` prefix does not change. Run `node --test test/render.test.ts`: PASS.

- [ ] **Step 2: Delete the unused renderer**

Delete `md` and `markdown` from `site/markdown.ts` (keep `esc`, `checkUrl`, `SCHEME` and anything `labMarkdown` uses) and the `markdown` re-export from `site/render.ts`. Run `grep -rn "markdown(" site src test | grep -v labMarkdown` and fix any caller left. Run `node --test test/*.test.ts && ./node_modules/.bin/tsc --noEmit`: PASS.

- [ ] **Step 3: Leftover report-question headings fail the content test**

In `test/labs-content.test.ts`, inside the loop over `labs.filter(isGuided)`, add:

```ts
    for (const f of lab.files.filter((f) => /^tasks\/.*\.md$/.test(f.path))) {
      assert.doesNotMatch(new TextDecoder().decode(f.data), /^#{2,4} Questions\s*$/m, `${id}/${f.path}: report questions go in a > **Questions:** callout`);
    }
```

Run `node --test test/labs-content.test.ts`: PASS (the pilots have none).

- [ ] **Step 4: Commit**

```bash
git add test/render.test.ts site/markdown.ts site/render.ts test/labs-content.test.ts
git commit -m "Tests: lab Markdown tests use labMarkdown; report questions belong in a callout"
```

---

### Tasks R2 to R27: One lab each

Each task converts one lab, `<id>`, in the worktree `out/wt/<id>` on branch `rollout/<id>`, created by the controller from `guided-rollout` after Task R1. The requirements are the pilots' brief, `.superpowers/sdd/guided/content-brief.md`, shared Steps 2 to 7, with these changes:

- Do not edit `test/labs-content.test.ts` (Task R28 makes every lab guided); the content test already checks every lab that has `learn.md`.
- Work only in the worktree. Builds: `WEBSEED_DISK=<repo>/out/disk/seed.erofs node site/build.ts` inside the worktree (output `out/site` in the worktree). Screenshots: `node <repo>/out/shots.mjs URL PREFIX`, serving the worktree's `out/site` on the task's own port (8100 + the task number). Commit on `rollout/<id>` in the worktree.
- The worked examples are the four pilot labs: `labs/secret-key-encryption`, `labs/buffer-overflow-arm64`, `labs/arp-cache-poisoning`, `labs/xss`.
- Demote `##` headings in `intro.md` and the task files (Global Constraints).
- If `lab.json` has a welcome line, leave it.

**Files (for lab `<id>`):** create `labs/<id>/learn.md` and `labs/<id>/figures/<figure>.svg`; modify `labs/<id>/intro.md`, `labs/<id>/tasks/*.md`, `labs/<id>/lab.json`.

**Steps:** the brief's Steps 2 to 7 (learn.md, the figure, restructure intro, tasks and lab.json, run the tests, look at it, commit with "<Lab title>: a Concepts step, task goals, Check notes and folded SEED notes").

**Per-lab notes** (suggested figure and concept sections; confirm against the handout and the lab, and change them where the lab differs; none of these may give the lab's answers):

| Task | Lab `<id>` | Figure | Concept sections |
|---|---|---|---|
| R2 | `clickjacking` | A decoy page with the target site in an invisible frame on top; the user's click lands on the hidden button | Frames and iframes; how CSS layers and opacity stack content; clickjacking; defences (X-Frame-Options, CSP `frame-ancestors`, frame-busting scripts and their limits) |
| R3 | `csrf` | The victim, logged in to a trusted site, opens the attacker's page, which makes the victim's browser send the trusted site a request carrying the victim's cookie | Sessions and cookies; cross-site requests (links, images, auto-submitted forms); why the server cannot tell them apart; defences (secret tokens, SameSite cookies, Origin checks). Nothing on Elgg's request format or tokens |
| R4 | `dns-in-a-box` | The path of a lookup: client, local resolver, root, top-level-domain and authoritative servers, with the answer cached | Names, zones and delegation; record types (A, NS, CNAME, SOA); recursive and iterative resolution; caching and TTL |
| R5 | `dns-local` | A user's query goes to the local DNS server and on to the Internet; an attacker on the LAN races a forged answer back first | DNS messages (ID, question, answer and authority sections); caching; spoofing answers on a LAN; cache poisoning; defences (random IDs and ports, DNSSEC) |
| R6 | `dns-rebinding` | The browser loads the attacker's page by name; later the same name resolves to a device's private address, and the page's script talks to the device as the same origin | The same-origin policy and hostnames; TTL and caching; rebinding; defences (Host checks, pinning, resolvers that refuse private addresses) |
| R7 | `environment-variable-setuid` | A shell's environment passing to a child process, and to a Set-UID program a normal user runs, which runs with the owner's privileges | Environment variables and inheritance (fork, execve); Set-UID (real and effective UIDs); how variables steer programs (PATH, the dynamic linker) and the linker's Set-UID protections; `system()` and `execve()` |
| R8 | `firewall` | The netfilter hooks on a packet's path (PREROUTING, INPUT, FORWARD, OUTPUT, POSTROUTING) around the routing decision and the local process | Packet filtering; tables, chains, rules and targets; default policies; stateless and stateful filtering (connection tracking) |
| R9 | `firewall-evasion` | A firewall blocks a direct connection; an encrypted tunnel from inside carries the blocked traffic | Ingress and egress filtering; tunnelling and encapsulation; SSH port forwarding (static, dynamic, reverse) at concept level; why a firewall cannot see inside an encrypted tunnel |
| R10 | `format-string` | printf's view of the stack: the format string's address and the arguments it expects above it; with too few arguments it reads whatever is there | Variadic functions; conversion specifiers and what each reads or writes (`%d`, `%x`, `%s`, `%n`); input as the format string; countermeasures. No offsets or addresses |
| R11 | `hash-length-extension` | Merkle-Damgård: padded blocks through the compression function; the final state is the hash, and anyone with it can continue | Hash functions; padding; MACs as hash(key, message) and why they are weak; HMAC |
| R12 | `icmp-redirect` | A victim's packets go through the real router; a forged redirect names a different first hop, and they go through the attacker | Routing tables and gateways; ICMP; redirects and their proper use; why accepting them is risky; turning them off |
| R13 | `md5-collision` | Two files with the same prefix and different collision blocks reach the same internal state, so any shared suffix keeps the hashes equal | Preimage, second-preimage and collision resistance; Merkle-Damgård; MD5's broken collision resistance; what collisions enable |
| R14 | `mitnick` | The TCP three-way handshake with sequence numbers, and why a blind spoofer must predict the server's | TCP handshake and sequence numbers; IP spoofing; trust by address (rsh and `.rhosts`); predictable initial sequence numbers; the 1994 attack as history |
| R15 | `padding-oracle` | CBC decryption of one block: decrypt, then XOR with the previous ciphertext block; the server checks the padding of the result | CBC decryption; PKCS#7 padding checks; an oracle that tells good padding from bad; why a change to the previous block changes the same byte of the plaintext; defences (authenticate before decrypting, uniform errors) |
| R16 | `pki` | A chain: a root CA's certificate signs a server's certificate; the browser checks the signature with the root key it already trusts, and the name | Signatures; certificates (subject, issuer, key, validity, names); CAs and trust anchors; how a browser verifies; what a stolen CA key allows |
| R17 | `race-condition` | A Set-UID program's check, then use, on a timeline; between them the name is pointed somewhere else | Time of check to time of use; symbolic links; Set-UID and effective UIDs; why retrying wins a narrow window; countermeasures (least privilege, protected symlinks, atomic operations) |
| R18 | `random-number` | A pseudo-random generator: a seed gives a fixed sequence; a seed from the clock leaves few possibilities | Pseudo-random and true random numbers; seeding with the time; entropy, `/dev/random` and `/dev/urandom` (say what differs between kernels, or leave it out); keys need a cryptographic generator |
| R19 | `rsa` | Key generation (p and q to n, e and d), then encrypt with the public key and decrypt with the private one; sign with the private key and verify with the public one | Modular arithmetic; RSA keys; encryption and decryption; signatures; why factoring n protects d. No lab numbers |
| R20 | `shellcode` | The arguments execve needs in memory: the path string, the argument array ending in a null pointer, and the registers that point at them | System calls; execve; code with no zero bytes; finding your own data at run time; the lab's architectures |
| R21 | `shellshock` | A request header becomes an environment variable of a CGI program; bash, starting, parses it as a function definition and also runs what follows | Environment variables; exported bash functions; the parsing bug; CGI and request data in variables; the fix. No attack strings |
| R22 | `sniffing-spoofing` | Frames from the network card pass a filter on their way to a sniffing program; a raw socket sends packets whose headers the program wrote | Promiscuous mode; capture and BPF filters; raw sockets and spoofing; sniff-then-spoof |
| R23 | `sql-injection` | A query built by joining strings: the input fills a slot in the SQL text, and input holding SQL changes the query's structure | Web applications and databases; SQL basics; mixing code and data; prepared statements and other defences. No payloads |
| R24 | `tcp-attacks` | A server's queue of half-open connections filling with SYNs from addresses that never complete the handshake | TCP state and the handshake; SYN flooding and SYN cookies; resets; session hijacking with sequence numbers (concept only) |
| R25 | `tls` | The TLS handshake at a glance: hellos, the server's certificate, key exchange, then encrypted data | What TLS provides; certificate and hostname verification; the handshake; TLS in programs; why verification stops a man in the middle |
| R26 | `vpn-tunnel` | A packet entering a TUN interface, read by the tunnel program, sent inside a UDP packet to the other end, and written to its TUN interface onto the private network | Virtual interfaces (TUN and TAP); encapsulation; routing into a tunnel; forwarding |
| R27 | `vpn` | Two hosts joined by a tunnel over the Internet, protected by TLS, with the server and the client each proving who they are | What a VPN must provide; TLS for the tunnel; server certificates; client authentication; serving several clients |

---

### Task R28: Every lab is guided

**Files:**
- Modify: `test/labs-content.test.ts`, `labs/README.md`, `docs/superpowers/specs/2026-12-23-webseed-guided-instructions-design.md` (section 6)

- [ ] **Step 1: The content test requires every lab to be guided**

Replace the `GUIDED` list and its assertion with:

```ts
test("every lab is guided: a Concepts step and a goal for every task", async () => {
  for (const lab of await loadLabs()) assert.ok(isGuided(lab), `${lab.manifest.id} has a Concepts step (learn.md)`);
});
```

(the loader already requires a goal for every task of a guided lab). Run `node --test test/labs-content.test.ts`: PASS once R2 to R27 are in.

- [ ] **Step 2: Docs**

`labs/README.md`: the `learn.md` bullet starts "`learn.md` (required):" and its last sentence becomes "Every lab has one, so every task needs a `goal`."; in the `lab.json` bullet, "(required in a guided lab)" becomes "(required)". Spec section 6: add "Done: every lab is guided (rollout plan `2026-12-23-guided-rollout.md`). The renderer keeps the unguided form for the test fixtures."

- [ ] **Step 3: Run everything**

`node --test test/*.test.ts`, both `tsc` runs, and `npm run test:web` (outside the sandbox). Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add test/labs-content.test.ts labs/README.md docs/superpowers/specs/2026-12-23-webseed-guided-instructions-design.md
git commit -m "Every lab is guided: the content test requires a Concepts step"
```
