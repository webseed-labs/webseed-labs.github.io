// Makes the data disk hold what the guest has written (spec 8.7). No DOM and no
// Node: the page (WorkerKernel) and the Node harness (KernelInstance) both use it.
//
// vm.sync() asks the guest kernel to sync (an interrupt) and waits for the host
// side of the disk to flush, but it can answer true before the guest's own
// write-back has finished: a machine stopped right after it came back with files
// the guest had written (ext4 delayed allocation) at zero length (measured in
// test/vm/persistence.test.ts). A sync run in the guest as a program ends only
// when the kernel is done, so it comes first; vm.sync() then flushes the host side.

/** What saving needs of a machine: WorkerKernel and the Node KernelInstance fit it. */
export interface SaveTarget {
  exec(file: string, args: readonly string[], opts: { user: string; signal: AbortSignal }): Promise<unknown>;
  sync(opts?: { timeout?: number }): Promise<boolean>;
}

/** The longest the guest's own sync may take before the host flush is asked for anyway. */
export const GUEST_SYNC_MS = 4_000;

/**
 * Syncs the guest's file systems, then flushes the data disk. Bounded: the guest
 * sync gets `guestMs` and the flush `flushMs` (a hung guest cannot hold the caller).
 * Never rejects. Resolves true only when both finished in time.
 */
export async function saveDataDisk(vm: SaveTarget, o: { guestMs?: number; flushMs?: number } = {}): Promise<boolean> {
  // A quick flush first (it answers in about 10 ms and starts the guest's write-back at once), so a
  // tab that is closing gets at least what the old single vm.sync() gave it.
  await vm.sync({ timeout: o.flushMs ?? 2_000 }).catch(() => false);
  const guest = await vm
    .exec("sync", [], { user: "root", signal: AbortSignal.timeout(o.guestMs ?? GUEST_SYNC_MS) })
    .then(() => true, () => false);
  const flushed = await vm.sync({ timeout: o.flushMs ?? 2_000 }).catch(() => false);
  return guest && flushed;
}
