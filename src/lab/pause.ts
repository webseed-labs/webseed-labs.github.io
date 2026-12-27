// Saves a lab machine and stops it there, for a Pause (spec 8.7). No DOM and no Node: the page
// (site/client/pause.ts, a WorkerKernel) and the VM tests (a KernelInstance) both use it.
//
// snapshot({ commit }) waits for every task to park at a consistent point. A kernel thread busy
// with disk I/O (D state) may not park in time, and the snapshot then fails with EBUSY ("... did
// not park"; seen on the XSS lab right after Firefox stopped, 2026-12-28) and the machine runs
// on. So the guest's dirty data is written back first (saveDataDisk), which leaves the
// snapshot's own write-back little to do, and such a failure is tried again after a pause. A
// failed commit (the store failed) is not tried again: it would fail the same way.
import { saveDataDisk, type SaveTarget } from "./persist.ts";

export interface SnapshotTarget<S> extends SaveTarget {
  snapshot(o: { commit: (snap: S, signal: AbortSignal) => unknown; commitTimeoutMs?: number }): Promise<S>;
}

export interface SaveAndStopOptions {
  /** How long the commit may take (snapshot's commitTimeoutMs). */
  commitMs?: number;
  /** The commit failed (the SDK's SnapshotCommitError): not tried again. */
  isCommitError: (e: unknown) => boolean;
  /** Attempts in all (default 4). */
  tries?: number;
  /** The wait between attempts (default 1 s). */
  waitMs?: number;
  /** Told of each failure that is tried again. */
  onRetry?: (e: unknown) => void;
  /** For tests. */
  sleep?: (ms: number) => Promise<void>;
}

/** The machine saved by `commit` and stopped there; rejects (the machine running on) if every attempt failed. */
export async function saveAndStop<S>(vm: SnapshotTarget<S>, commit: (snap: S, signal: AbortSignal) => unknown, o: SaveAndStopOptions): Promise<S> {
  const tries = o.tries ?? 4;
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  await saveDataDisk(vm, { guestMs: 15_000, flushMs: 5_000 });
  for (let i = 1; ; i++) {
    try {
      return await vm.snapshot({ commit, commitTimeoutMs: o.commitMs });
    } catch (e) {
      if (i >= tries || o.isCommitError(e)) throw e;
      o.onRetry?.(e);
      await sleep(o.waitMs ?? 1_000);
    }
  }
}
