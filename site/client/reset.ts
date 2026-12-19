// Reset lab (spec 8.7): stop the machine, delete the lab's data disk and its
// stored Check results. The page then reloads, which boots a fresh machine.

/** Runs `run`, retrying while the disk is still held by a closing worker. */
export async function retryWhileInUse<T>(
  run: () => Promise<T>,
  o: { inUse: (e: unknown) => boolean; attempts?: number; delayMs?: number; sleep?: (ms: number) => Promise<void> },
): Promise<T> {
  const attempts = o.attempts ?? 10;
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  for (let i = 1; ; i++) {
    try {
      return await run();
    } catch (e) {
      if (!o.inUse(e) || i >= attempts) throw e;
      await sleep(o.delayMs ?? 500);
    }
  }
}

export async function resetLab(o: {
  vm: { stop(): Promise<unknown> } | null;
  resetDisk: () => Promise<void>;
  inUse: (e: unknown) => boolean;
  clear: () => void;
}): Promise<void> {
  await o.vm?.stop().catch(() => undefined);
  await retryWhileInUse(o.resetDisk, { inUse: o.inUse });
  o.clear();
}
