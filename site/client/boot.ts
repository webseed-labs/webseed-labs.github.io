// WebSeed's lab page (spec 4): support, isolation, the tab lock, storage, the
// lab machine, its terminals and setup, and a web lab's Browser tab.
// Only light code loads with the page, so the steps and the stored Check results show as soon
// as the HTML is parsed. unkernel's SDK and the terminal (about 1.8 MB, on their way since the
// page's modulepreload links) are imported when main() needs them.
import type { WorkerKernel } from "unkernel/web";
import { bundleToTree, type Bundle } from "../../src/lab/bundle-tree.ts";
import { cleanText } from "../../src/lab/check.ts";
import { saveDataDisk } from "../../src/lab/persist.ts";
import type { BrowserPane } from "./browser.ts";
import { Commands } from "./commands.ts";
import { readConfig } from "./config.ts";
import { ensureIsolation } from "./isolation.ts";
import { wireExport } from "./export.ts";
import { holdLabLock } from "./lock.ts";
import { dataDiskName, kernelOptions } from "./machine.ts";
import { MARK } from "./marks.ts";
import { MSG } from "./messages.ts";
import { resetLab } from "./reset.ts";
import { clearHelp, loadLevels } from "./help-store.ts";
import { clearResults, loadResults } from "./results.ts";
import { browserStorage, diskChanged, pageStore, pausedKey, storagePlan } from "./storage.ts";
import { Split } from "./split.ts";
import { Steps } from "./steps.ts";
import { Checks } from "./tasks.ts";
import { Terminals } from "./terminals.ts";
import { Ui, type BannerAction } from "./ui.ts";
import type { ResetChoice } from "./reset-ask.ts";
import type { Resumed } from "./pause.ts";
import { watchForUpdate } from "./update.ts";

type Sdk = typeof import("unkernel/web");

const ui = new Ui(document);
const config = readConfig(document);
// One step of the instructions at a time; stored Check results show at once, in their tasks and the step bar, before the machine boots.
const steps = Steps.start(document, window, config.id, pageStore);
// The divider between the instructions and the workspace moves at once, before the machine boots.
const split = Split.start(document, window, pageStore);
const checks = new Checks(document, config.id, pageStore, (id, mark, fresh) => steps?.mark(id, mark, fresh));
// Command blocks copy at once; they paste into a terminal once the machine runs.
const commands = Commands.start(document);
let creating: Promise<WorkerKernel> | null = null;
let terms: Terminals | null = null;
let stopped = false;
const started = new Date();
let resetting = false;
/** Reset lab's question is on the page. */
let asking = false;
// The skip link: to the terminal shown last, or, while the machine starts, to the workspace.
document.querySelector("a.skip:not(.back)")?.addEventListener("click", (e) => {
  e.preventDefault();
  if (!terms?.focusTerminal()) document.getElementById("panes")?.focus();
});
// Its twin after the workspace (Esc, then Tab, from a terminal): back to the heading of the step shown.
document.querySelector("a.skip.back")?.addEventListener("click", (e) => { // not a step's own Back (.pager a.back)
  e.preventDefault();
  document.querySelector<HTMLElement>("section.step:not([hidden]) > h2")?.focus();
});
/** Export, once the machine runs (wireExport): Reset lab offers it first. */
let exportNow: (() => Promise<boolean>) | null = null;
/** How long a Reset waits after Export, so the browser has the download before the page reloads. */
const EXPORT_SETTLE_MS = 1_500;
/** Set by any Reset attempt: from then on this page never carries its boot further. */
let aborted = false;
/** How long a Reset waits for a machine still being created. */
const CREATE_WAIT_MS = 30_000;

// Hints and answers (hints and answers spec 4): the rows show at once; the help code and the
// hints load on the first click, or at once when the student revealed a part on a past visit.
let help: Promise<import("./help.ts").Help> | null = null;
/** help.ts runs, and answers the buttons itself. */
let helping = false;
if (config.help) {
  const url = config.help;
  const load = () =>
    (help ??= import("./help.ts")
      .then(({ Help }) => {
        const started = Help.start({ doc: document, url, labId: config.id, store: pageStore, commands });
        helping = true;
        return started;
      })
      .catch((e: unknown) => {
        help = null;
        throw e;
      }));
  for (const row of document.querySelectorAll<HTMLElement>(".help[data-help]")) {
    row.hidden = false;
    const status = row.querySelector(".help-status");
    // A click before help.ts runs loads it (or waits for it, if a past visit's help did) and then counts; later ones are its own.
    row.querySelector(".help-next")?.addEventListener("click", () => {
      if (helping) return;
      void load().then(
        (h) => h.advance(row),
        () => status && (status.textContent = MSG.help.failed),
      );
    });
  }
  if (Object.keys(loadLevels(pageStore, config.id)).length > 0) void load().catch(() => {});
}

const reason = (e: unknown) => cleanText(e instanceof Error ? e.message : String(e), 1000);
/** The boot's rare outcomes' messages, fetched only when one happens (spec 10's page-code budget). */
const rare = () => import("./messages-later.ts").then((m) => m.LATER.boot);
type Rare = Awaited<ReturnType<typeof rare>>;
/** A rare outcome's banner, once its message has arrived; if it cannot (no network), `fallback` with the same actions, or none if both are empty. */
function rareBanner(text: (t: Rare) => string, fallback: string, ...actions: BannerAction[]): void {
  void rare().then(text, () => fallback).then((s) => {
    if (s || actions.length) ui.banner(s, ...actions);
  });
}

/** Save to the lab (hints and answers spec 4.4): the file, as seed, under ~/lab/answers/ only. */
async function saveAnswer(vm: WorkerKernel, name: string, text: string): Promise<void> {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(name)) throw new Error(`bad file name ${JSON.stringify(name)}`);
  const r = await vm.exec("bash", ["-c", 'mkdir -p /home/seed/lab/answers && cat > "/home/seed/lab/answers/$1"', "save", name], { user: "seed", input: text });
  if (r.exitCode !== 0) throw new Error(cleanText(r.stderr || `exit ${r.exitCode}`, 300));
}

async function fetchBundle(url: string): Promise<Bundle> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`the lab's files did not download (HTTP ${r.status})`);
  return (await r.json()) as Bundle;
}

/** Runs setup.sh as root (spec 4, step 6). Its output goes to the first terminal only if it fails. */
async function runSetup(vm: WorkerKernel, terms: Terminals): Promise<boolean> {
  performance.mark(MARK.setupStart);
  let r;
  try {
    r = await vm.exec("bash", ["/opt/seed/lab/setup.sh"], { user: "root" });
  } catch (e) {
    // A stopped machine already shows its own banner, and a Reset its own.
    if (stopped || aborted) return false;
    performance.mark(MARK.setupFailed);
    terms.write(0, `\n${reason(e)}\n`);
    return false;
  }
  // What setup wrote (the student's ~/lab copy, made once) goes to the disk now: a tab closed in
  // the next seconds would otherwise leave those files empty for good. Bounded; never throws.
  const save = () => saveDataDisk(vm, { guestMs: 5_000, flushMs: 5_000 });
  if (r.exitCode === 0) {
    performance.mark(MARK.setupDone);
    await save();
    return true;
  }
  performance.mark(MARK.setupFailed);
  await save();
  terms.write(0, `\n${cleanText(r.stdout + r.stderr, 64 * 1024)}\n`);
  return false;
}

/**
 * A web lab's Browser tab (spec 8.4), shown after the terminal tabs, with wland
 * listening for Firefox's window. Never in the way of the terminals: if its
 * code cannot load, the pane says so and the lab goes on.
 */
async function openBrowser(vm: WorkerKernel, t: Terminals, code: Promise<typeof import("./browser.ts")>): Promise<BrowserPane | null> {
  const pane = t.showBrowserTab();
  if (!pane || !config.wlandWasm) return null;
  try {
    const { BrowserPane } = await code;
    const browser = await BrowserPane.open(vm, { pane, tab: document.getElementById("tab-browser")!, wasm: config.wlandWasm });
    t.onBrowserShow((on) => browser.show(on));
    split?.onDrag((on) => browser.hold(on));
    return browser;
  } catch (e) {
    console.error(e);
    const text = pane.querySelector(".firefox p");
    if (text) text.textContent = MSG.browser.failed(reason(e));
    return null;
  }
}

/** The page after the machine is gone: terminals ended, Checks and Export off. */
function enterStopped(): void {
  stopped = true;
  terms?.endAll();
  checks.disable();
  commands.disable();
  ui.button("export").disabled = true;
  ui.state(MSG.state.stopped, "none");
}

/** The machine once its creation settles; null if it fails, or takes longer than `ms` (a stalled boot). */
function settled(p: Promise<WorkerKernel> | null, ms: number): Promise<WorkerKernel | null> {
  if (!p) return Promise.resolve(null);
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    p.then(resolve, () => resolve(null)).finally(() => clearTimeout(timer));
  });
}

/** Reset lab (spec 8.7), after a question (reset-ask.ts) that offers Export first. */
async function reset(sdk: Sdk, opfs: boolean): Promise<void> {
  const { DiskInUseError, resetDataDisk } = sdk;
  if (resetting || asking) return;
  asking = true;
  let choice: ResetChoice;
  try {
    choice = await (await import("./reset-ask.ts")).askReset(document, exportNow !== null && !ui.button("export").disabled);
  } catch {
    // The dialog's code did not load: the browser's own question instead.
    choice = confirm(MSG.reset.ask) ? "reset" : null;
  } finally {
    asking = false;
  }
  if (!choice || resetting) return;
  if (choice === "export") {
    if (!(await exportNow?.())) return; // the banner says why; nothing is reset
    await new Promise((done) => setTimeout(done, EXPORT_SETTLE_MS));
    if (resetting) return;
  }
  resetting = true;
  aborted = true;
  const resetButton = ui.button("reset");
  resetButton.disabled = true;
  ui.button("export").disabled = true;
  checks.disable();
  commands.disable();
  ui.state(MSG.state.resetting);
  try {
    // A machine still being created must finish first: its worker holds the disk.
    // If it never does, the disk stays in use and the Reset fails with Reload offered.
    const vm = await settled(creating, CREATE_WAIT_MS);
    await resetLab({
      vm,
      resetDisk: opfs ? () => resetDataDisk({ name: dataDiskName(config.id), backend: "opfs" }) : async () => {},
      inUse: (e) => e instanceof DiskInUseError,
      clear: () => {
        clearResults(pageStore, config.id);
        clearHelp(pageStore, config.id);
      },
    });
    // A pause's file too; its record at least, if pause.ts cannot load.
    if (pageStore.getItem(pausedKey(config.id)) !== null) await import("./pause.ts").then((p) => p.drop(config.id), () => pageStore.removeItem(pausedKey(config.id)));
    location.reload();
  } catch (e) {
    // The machine is stopped (or never started), so the page shows that, as when it powers off.
    // Reset stays available: a retry here is as good as one after a reload.
    resetting = false;
    enterStopped();
    resetButton.disabled = false;
    rareBanner((t) => t.resetFailed(reason(e)), reason(e), { label: MSG.reload, run: () => location.reload() });
  }
}

async function main(): Promise<void> {
  // The page says "Loading the page" until the SDK and the terminal have arrived.
  const [sdk, { WTerm }] = await Promise.all([import("unkernel/web"), import("@wterm/dom")]);
  const { checkSupport, createKernel, dataDiskInfo, opfsAvailable } = sdk;
  ui.state(MSG.state.checking);
  const support = await checkSupport();
  if (!support.ok) {
    ui.state(MSG.state.unsupported, "none");
    rareBanner((t) => t.unsupported(support.problems), support.problems.join("; "));
    return;
  }
  const isolation = await ensureIsolation();
  if (isolation === "no-worker") {
    ui.state(MSG.state.unsupported, "none");
    rareBanner((t) => t.noWorker, "");
    return;
  }
  const isolated = isolation === "isolated";
  if (!isolated) void rare().then((t) => ui.notice(t.oneCpu), () => {});
  if (!(await holdLabLock(config.id))) {
    ui.state(MSG.state.elsewhere, "none");
    rareBanner((t) => t.elsewhere, "");
    return;
  }
  // A web lab's Browser tab code (and wland's) loads while the machine boots.
  const browserCode = config.vm.browser ? import("./browser.ts") : null;
  browserCode?.catch(() => {});
  // The lab's files download while the storage plan is made. A failure waits for its await below.
  const bundle = fetchBundle(config.bundle);
  bundle.catch(() => {});
  const name = dataDiskName(config.id);
  const storage = await storagePlan(
    browserStorage(navigator, opfsAvailable, () => dataDiskInfo({ name, backend: "opfs" }).then((i) => i.exists)),
  );
  // That the browser may clear the files is said while the machine starts, not above the work (a notice).
  for (const n of storage.notices) {
    const note = n === "notPersisted" ? document.querySelector(".boot-note") : null;
    if (note) note.textContent += ` ${MSG.notPersisted}`;
    else if (n === "notPersisted") ui.notice(MSG.notPersisted);
    else void rare().then((t) => ui.notice(t[n]), () => {});
  }
  const resetButton = ui.button("reset");
  resetButton.disabled = false;
  resetButton.addEventListener("click", () => void reset(sdk, storage.opfs));
  // Export's code comes now if it is all that keeps the work: a deploy would take it away.
  if (!storage.dataDisk) void import("./export-run.ts").catch(() => {});
  watchForUpdate([config.disk.url, new URL(import.meta.url).pathname, config.help, config.checkText].filter((url) => url !== undefined), () => {
    if (!stopped && !aborted) ui.notice(MSG.updated(storage.dataDisk));
  });
  if (diskChanged(pageStore, config.id, config.disk.sha256)) void rare().then((t) => ui.notice(t.diskChanged), () => {});

  ui.state(MSG.state.starting);
  const tree = bundleToTree(await bundle);
  if (aborted) return;
  const opts = kernelOptions({
    config,
    origin: location.origin,
    isolated,
    threads: navigator.hardwareConcurrency,
    dataDisk: storage.dataDisk,
    tree,
    onProgress: (p) => {
      if (!aborted) ui.state(MSG.progress(p, false), p.stage === "download" && p.total > 0 ? p.loaded / p.total : "busy", MSG.progress(p));
    },
    onDiskError: () => {
      if (!aborted) rareBanner((t) => t.diskError, "", { label: MSG.reload, run: () => location.reload() });
    },
    log: (msg) => console.debug(`[unkernel] ${msg}`),
  });
  // A paused machine goes on where it was (pause.ts); one that cannot boots afresh, its files kept.
  let resumed = null as Resumed | null;
  performance.mark(MARK.boot);
  creating =
    storage.dataDisk && pageStore.getItem(pausedKey(config.id)) !== null
      ? import("./pause.ts").then(
          (p) => p.resume({ ui, id: config.id, disk: config.disk.sha256, opts, create: createKernel, gone: () => aborted, got: (r) => (resumed = r) }),
          () => createKernel(opts),
        )
      : createKernel(opts);
  const vm = await creating;
  if (aborted) {
    // A Reset came while the machine was being created; if it gave up waiting, this stops it.
    void vm.stop().catch(() => {});
    return;
  }
  // Keep the student's latest work when the tab is hidden or closed (spec 8.7).
  // A guest sync first (vm.sync() alone can answer before the guest has written back: files written
  // in the last seconds came back empty), then the host flush; 3 s + 2 s at most, so a hung guest
  // cannot hold the tab. One save at a time.
  let saving = false;
  const save = () => {
    if (stopped || aborted || saving) return;
    saving = true;
    void saveDataDisk(vm, { guestMs: 3_000, flushMs: 2_000 }).finally(() => {
      saving = false;
    });
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") save();
  });
  addEventListener("pagehide", save);
  const t = new Terminals(document, vm, WTerm, config.termWasm, config.title);
  terms = t;
  exportNow = wireExport({
    ui,
    vm,
    config,
    started,
    transcripts: () => t.transcripts(),
    results: () => loadResults(pageStore, config.id),
    gone: () => stopped || aborted,
  });
  void vm.exited.then((r) => {
    if (aborted) return;
    enterStopped();
    rareBanner((t) => t.stopped(reason(r.reason || r.kind), storage.dataDisk), reason(r.reason || r.kind), { label: MSG.restart, run: () => location.reload() });
  });

  if (!resumed) ui.state(MSG.state.settingUp);
  const setup = resumed ? Promise.resolve(true) : runSetup(vm, t);
  const opening = resumed ? t.resume(resumed.tabs, resumed.shown) : t.openAll(config.terminals, setup);
  // Firefox starts with the setup, not after it: its first start takes about 20 s on 4 CPUs (40 s
  // on 2), longer than most setups, so the two overlap (measured 2026-12-26). It waits for the
  // first prompt, though: its disk reads would slow the prompt's on a slow connection. Its window
  // shows the lab's site, which the setup starts.
  const browser = browserCode ? openBrowser(vm, t, browserCode) : Promise.resolve(null);
  void Promise.race([t.prompted, setup]).then(() => browser).then((b) => b?.start({ fresh: true }));
  const [, ok] = await Promise.all([opening, setup]);
  if (stopped || aborted) return;
  // The keyboard stays where the student is (reading, perhaps with a screen reader): the top bar's
  // status says Ready, and the skip link or a click goes to the terminal.
  const use = () =>
    commands.enable({
      paste: (text) => t.paste(text),
      save: (name, text) => saveAnswer(vm, name, text),
      firefox: () => t.selectBrowser(),
    });
  use();
  if (ok) {
    ui.state(config.vm.browser ? MSG.state.firefox : MSG.state.ready);
    checks.enable(vm);
    // Firefox started with the setup; nothing waits for its window, but the top bar says Ready only once it shows.
    void browser.then((b) => {
      if (!b) return ui.state(MSG.state.ready);
      void b.windowShown.then(() => !stopped && !aborted && ui.state(MSG.state.ready));
    });
    // Pause (spec 8.7) needs the data disk: the save is the machine's memory, its files are there.
    const pause = ui.button("pause");
    pause.hidden = !storage.dataDisk;
    pause.disabled = false;
    /** Off while a Pause saves the machine; on again if it fails, and the machine runs on. */
    const live = (on: boolean) => {
      aborted = !on;
      for (const b of [pause, ui.button("export"), resetButton]) b.disabled = !on;
      if (!on) return checks.disable(), commands.disable();
      use();
      checks.enable(vm);
      ui.state(MSG.state.ready);
      void browser.then((b) => b?.start());
    };
    pause.addEventListener("click", () => {
      if (aborted) return;
      live(false);
      void import("./pause.ts")
        .then((p) => p.pauseLab({ ui, vm, id: config.id, disk: config.disk.sha256, cpus: opts.cpus!, terms: t, browser: !!config.vm.browser }))
        .catch((e: unknown) => (ui.banner(reason(e)), false))
        .then((paused) => (paused ? (resetButton.disabled = false) : live(true)));
    });
  } else {
    ui.state(MSG.state.setupFailed, "none");
    rareBanner((t) => t.setupFailed, "", { label: MSG.resetLab, run: () => void reset(sdk, storage.opfs) });
  }
}

main().catch((e: unknown) => {
  console.error(e);
  if (stopped || aborted) return;
  ui.state(MSG.state.failed, "none");
  rareBanner((t) => t.bootFailed(reason(e)), reason(e));
});
