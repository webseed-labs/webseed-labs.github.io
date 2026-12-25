# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Self-learners**, first: students and anyone else learning security on their own, at their own pace, on their own laptops (8 GB RAM or more; Chrome or Edge 137+, Firefox 153+, Safari 27+). They open a lab page, read the instructions beside a Linux machine running in the page, and work through the tasks with terminals and, in web labs, a Firefox window inside the machine. They judge their own progress: Checks, tasks they mark done, and hints and answers are for them.
- **Instructors**, second, who use a lab page to demonstrate an attack in a lecture or a demo, instead of a VM image or a server. WebSeed is not a course tool: nothing is assigned, collected or graded through it. It is a public resource; no one course owns it.

## Product Purpose

WebSeed runs SEED Security Labs in the browser, so students can start a lab without installing anything or setting up a machine. Thirty labs across four categories (crypto, software, network, web) are live at `https://webseed-labs.github.io/`.

It is for self-learning and practice; any assessment is self-assessment. SEED's labs and their answers are public and well known. A per-task Check gives instant feedback, a task without a Check can be marked done, and Export gives students a copy of their work. None of it is proof of anything. For self-study, each task can reveal hints and then a full worked answer, in stages, so a stuck student has a way forward without losing the chance to try first (`docs/superpowers/specs/2026-12-25-webseed-hints-and-answers-design.md`).

Success means a student gets from the link to a working lab in about a minute and spends their time on security ideas, not on setup.

## Positioning

The whole lab runs inside the student's own browser tab: a Linux machine on [unkernel](https://github.com/pithings/unkernel), with the lab's services, attack tools, compilers and, for web labs, its own Firefox. There is no server, no account and no install, and nothing the student does is sent anywhere. The site is static files on GitHub Pages that request nothing from any other origin.

## Operating Context

- Lab page: the instructions on the left (complete and readable without JavaScript). The workspace is on the right: terminal tabs, a `+` for another shell, and a Browser tab in web labs. The top bar holds the lab title, the machine state, Reset lab and Export.
- First visit to a lab downloads roughly 20 to 25 MB (measured per lab in `site/measured.json`). While the machine starts, the workspace shows the state and a progress bar.
- Each lab keeps its files in the browser's storage (OPFS), separately per lab. Progress survives closing the tab; Reset lab starts fresh.
- Check runs a script inside the machine and shows passed, or a hint. A task without a Check has a "Mark task N done" toggle. Results stay in the browser, and the step bar ticks each task that passed or is marked done.
- Export downloads a `.tar.gz` of the student's lab files, shell history, terminal transcripts and Check results. It is a backup the student keeps and can share, not a submission system.
- No LMS integration (no LTI, no grade passback).

## Capabilities and Constraints

- Everything a lab uses runs inside unkernel (arm64 Debian 13). Students and maintainers install nothing. GitHub Actions builds the disk and deploys the site.
- Lightweight by rule: one stylesheet, system fonts by default, one small TypeScript client bundle, no UI framework, no analytics, no third-party requests. Students can pick a style for the whole site (Classic, Cyberpunk, Steampunk, Atompunk); a style's fonts are served from WebSeed's own site and download only once a student picks it.
- Performance budgets (spec section 10) are measured in CI and on a reference laptop; new work must stay inside them.
- Labs are marked `faithful` or `adapted` to SEED. Labs that need x86, a vulnerable kernel, real CPU side channels or an Internet-scale topology are out of scope.
- Reference solutions live in a private repository, which stays private. Task text and Checks do not give the exploit away; a lab's hints and answers, where it has them, are public and written for students from those solutions (never copied), revealed only on request and in stages.
- **Open direction:** better teaching and guidance inside the labs (how instructions, hints and progress help a student learn). Staged hints and answers (the four pilot labs first) are the first step; the rest of the labs follow.

## Brand Commitments

- Name: **WebSeed**.
- Mark: a seed sprouting at the hub of a spider's web (`site/logo.svg` for 48 px and up, `site/favicon.svg` for small sizes; design in `docs/superpowers/specs/2026-12-23-webseed-logo-design.md`). It is every page's icon, leads the lab pages' home link, and stands beside the home page heading.
- Ownership is presented neutrally: no personal name. WebSeed credits SEED Labs (Wenliang Du) and unkernel instead.
- Voice: plain Australian English, addressed to the student as "you", short sentences, no inflated claims. Claim only what WebSeed actually does.
- Licensing: SEED material is CC BY-NC-SA 4.0. Every lab page credits SEED (Wenliang Du) and links to the original lab. The site is non-commercial. WebSeed's own code is MIT.

## Evidence on Hand

- 30 working labs in `labs/`, with test suites (host, VM and Chrome) and measured download sizes in `site/measured.json`. Performance measurements with dates are in the design spec (`docs/superpowers/specs/2026-12-17-webseed-design.md`).
- No testimonials, usage numbers, adopting institutions or student outcomes exist yet. Do not invent any.

## Product Principles

1. **Nothing to install, nothing sent.** Every feature works inside the page and the guest machine, from the site's own origin.
2. **Learning over grading.** Checks and hints exist to teach and give feedback, never to certify. Design them for a student who is stuck, not for an examiner.
3. **Light and fast is a feature.** Fewer bytes and a faster boot beat extra mechanism. Measure before and after.
4. **Faithful to SEED, honest about differences.** Keep SEED's tasks and credit, and say plainly where a lab is adapted.
5. **Works for strangers.** Any student or instructor arriving from a link should understand what to do without course-specific context.

## Accessibility & Inclusion

- WCAG 2.1 AA contrast in every style, and in Classic's light and dark schemes.
- Instructions are complete without JavaScript or without a supported browser. The workspace says what is needed instead of failing silently.
- Students use their own laptops with varying storage and browser settings (for example, private windows without persistent storage), and the page says what that means for their work.
