// Pause and resume (spec 8.7): the lab machine saved whole, so the next visit in this browser
// goes on where the student left off, terminals and running programs included. Loaded only
// when used: a Pause click, or a visit that finds a paused machine (boot.ts).
//
// A Pause stops a web lab's Firefox first (the page is its compositor, so its window cannot be
// kept) and saves the machine with snapshot({ commit }): its memory, gzipped, to a file in the
// site's private storage (OPFS), and a small record in localStorage. A failed save leaves the
// machine running. A resume reads the file and deletes the save (one resume per pause); one the
// record does not fit (a new disk or SDK, another CPU count) is dropped, and the lab boots as usual.
import type { CreateKernelOptions, KernelSnapshot, TtySessionSnapshot, WorkerKernel } from "unkernel/web";
import { cleanText } from "../../src/lab/check.ts";
import { saveAndStop } from "../../src/lab/pause.ts";
import { LATER } from "./messages-later.ts";
import { MSG } from "./messages.ts";
import { pageStore, pausedKey } from "./storage.ts";
import type { SavedTab, Terminals } from "./terminals.ts";
import type { Ui } from "./ui.ts";

/** What a Pause keeps in localStorage beside its file. */
export interface Paused {
  v: 1;
  /** The disk's sha256: Pages keeps only the current disk's pieces. */
  disk: string;
  /** The SDK's URL (its version): another kernel build refuses the snapshot. */
  sdk: string;
  cpus: number;
  /** encodeSnapshot()'s length, before gzip. */
  size: number;
  tabs: SavedTab[];
  shown: number;
}

/** The machine as found now, which a Paused record must match. */
export interface Machine {
  disk: string;
  sdk: string;
  cpus: number;
}

/** How long writing the save may take (snapshot's commitTimeoutMs): a web lab's is about 60 MB. */
const COMMIT_MS = 120_000;
/** A web lab's seed-browser stop takes up to 15 s. */
const FIREFOX_STOP_MS = 30_000;
/** The slices the snapshot is gzipped in. */
const SLICE = 1 << 20;

const fileName = (id: string) => `webseed-paused-${id}.gz`;
const sdkUrl = () => import.meta.resolve("unkernel/web");
const reason = (e: unknown) => cleanText(e instanceof Error ? e.message : String(e), 300);

/** The record, if it is one and fits this machine. */
export function usable(text: string | null, now: Machine): Paused | null {
  let p: Partial<Paused>;
  try {
    p = JSON.parse(text ?? "null") as Partial<Paused>;
  } catch {
    return null;
  }
  if (!p || p.v !== 1 || p.disk !== now.disk || p.sdk !== now.sdk || p.cpus !== now.cpus) return null;
  if (!Number.isSafeInteger(p.size) || p.size! <= 0 || !Array.isArray(p.tabs) || p.tabs.length === 0) return null;
  const tabs = p.tabs.filter((t) => t && typeof t.label === "string" && typeof t.id === "string" && (t.host === undefined || typeof t.host === "string"));
  if (tabs.length !== p.tabs.length) return null;
  const shown = Number.isInteger(p.shown) && p.shown! >= 0 && p.shown! < tabs.length ? p.shown! : 0;
  return { ...(p as Paused), tabs, shown };
}

/** Deletes a lab's save, if it has one. Never throws. */
export async function drop(id: string): Promise<void> {
  pageStore.removeItem(pausedKey(id));
  try {
    await (await navigator.storage.getDirectory()).removeEntry(fileName(id));
  } catch {
    // None there, or no OPFS.
  }
}

export interface PauseRun {
  ui: Ui;
  vm: WorkerKernel;
  id: string;
  disk: string;
  cpus: number;
  terms: Terminals;
  /** A web lab: Firefox is stopped first. */
  browser: boolean;
}

/**
 * Saves the machine and stops it there. True once saved, or if the machine ended meanwhile (the
 * page then says it stopped); false if it runs on, and the banner says why.
 */
export async function pauseLab(r: PauseRun): Promise<boolean> {
  const { ui, vm, id } = r;
  const t = LATER.pause;
  ui.state(t.pausing);
  const { tabs, shown } = r.terms.saved();
  r.terms.paused = true;
  try {
    if (tabs.length === 0) throw new Error(t.noTabs);
    if (r.browser) await vm.exec("/usr/local/bin/seed-browser", ["stop"], { user: "root", signal: AbortSignal.timeout(FIREFOX_STOP_MS) });
    const { encodeSnapshot, SnapshotCommitError } = await import("unkernel/web");
    await saveAndStop(
      vm,
      async (snap, signal) => {
        const bytes = encodeSnapshot(snap);
        const file = await (await navigator.storage.getDirectory()).getFileHandle(fileName(id), { create: true });
        const out = await file.createWritable();
        let at = 0;
        const slices = new ReadableStream<BufferSource>({
          pull(c) {
            if (signal.aborted) return c.error(signal.reason);
            if (at >= bytes.length) return c.close();
            c.enqueue(bytes.slice(at, (at += SLICE))); // a copy: a shared buffer's view is not a BufferSource
          },
        });
        // The file takes its new contents only when the stream closes, so a failed write leaves none.
        await slices.pipeThrough(new CompressionStream("gzip")).pipeTo(out);
        const record: Paused = { v: 1, disk: r.disk, sdk: sdkUrl(), cpus: r.cpus, size: bytes.length, tabs, shown };
        pageStore.setItem(pausedKey(id), JSON.stringify(record));
        if (pageStore.getItem(pausedKey(id)) === null) throw new Error(t.noRecord);
      },
      { commitMs: COMMIT_MS, isCommitError: (e) => e instanceof SnapshotCommitError },
    );
  } catch (e) {
    r.terms.paused = false;
    await drop(id);
    const gone = await Promise.race([vm.exited.then(() => true), new Promise<boolean>((done) => setTimeout(done, 100, false))]);
    if (!gone) {
      ui.banner(t.failed(reason(e)));
      return false;
    }
    // The snapshot made the disks durable first.
    r.terms.endAll();
    ui.state(MSG.state.stopped, "none");
    ui.banner(LATER.boot.stopped(reason(e), true), { label: MSG.restart, run: () => location.reload() });
    return true;
  }
  ui.state(t.paused, "none");
  ui.banner(t.done, { label: t.resume, run: () => location.reload() });
  return true;
}

export interface Resumed {
  snapshot: KernelSnapshot;
  tabs: SavedTab[];
  shown: number;
}

/**
 * The lab's save, read and deleted; null (and a notice) if it does not fit this machine or cannot
 * be read, and the lab boots as usual. Its files are on the data disk either way.
 */
export async function load(ui: Ui, id: string, now: Omit<Machine, "sdk">): Promise<Resumed | null> {
  const t = LATER.pause;
  const p = usable(pageStore.getItem(pausedKey(id)), { ...now, sdk: sdkUrl() });
  try {
    if (!p) throw new Error("stale");
    ui.state(t.resuming);
    const file = await (await (await navigator.storage.getDirectory()).getFileHandle(fileName(id))).getFile();
    const bytes = new Uint8Array(p.size);
    let at = 0;
    const reader = file.stream().pipeThrough(new DecompressionStream("gzip")).getReader();
    for (let c = await reader.read(); !c.done; c = await reader.read()) {
      if (at + c.value.length > bytes.length) throw new Error("the save is longer than its record says");
      bytes.set(c.value, at);
      at += c.value.length;
    }
    if (at !== bytes.length) throw new Error("the save is shorter than its record says");
    const { decodeSnapshot } = await import("unkernel/web");
    const snapshot = decodeSnapshot(bytes);
    // Each tab's session must be one the machine kept.
    const kept = new Set((snapshot.ttys ?? []).map((s: TtySessionSnapshot) => s.id));
    if (!p.tabs.every((s) => kept.has(s.id))) throw new Error("its terminal sessions are not in the save");
    return { snapshot, tabs: p.tabs, shown: p.shown };
  } catch {
    ui.notice(t.notResumed);
    return null;
  } finally {
    await drop(id);
  }
}

export interface ResumeRun {
  ui: Ui;
  id: string;
  disk: string;
  /** The machine's options (kernelOptions): a resume adds the save to them. */
  opts: CreateKernelOptions & { worker: true };
  create: (o: CreateKernelOptions & { worker: true }) => Promise<WorkerKernel>;
  /** A Reset came meanwhile: no fresh boot. */
  gone: () => boolean;
  /** The machine resumed: the tabs to attach again. */
  got: (r: Resumed) => void;
}

/** The lab's machine: the paused one, or, if it cannot resume, a fresh one (with a notice). */
export async function resume(r: ResumeRun): Promise<WorkerKernel> {
  const saved = await load(r.ui, r.id, { disk: r.disk, cpus: r.opts.cpus ?? 1 });
  if (saved) {
    try {
      const vm = await r.create({ ...r.opts, restore: saved.snapshot });
      r.got(saved);
      return vm;
    } catch (e) {
      if (r.gone()) throw e;
      r.ui.notice(LATER.pause.notResumed);
    }
  }
  return r.create(r.opts);
}
