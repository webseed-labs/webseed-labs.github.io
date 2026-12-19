// One tab per lab (spec 4, step 4): the lab's data disk can be open in one
// place only. The lock is held until the page goes away.

/**
 * How long a new page waits for the lock. Restart and Reset reload the page, and the new
 * document can ask before the old one has let go; a lock still held after this is another tab.
 */
export const LOCK_WAIT_MS = 3000;

/** True if this page now holds the lab's lock; false if another tab still has it after `waitMs`. */
export function holdLabLock(id: string, locks: LockManager = navigator.locks, waitMs = LOCK_WAIT_MS): Promise<boolean> {
  return new Promise((resolve, reject) => {
    locks
      .request(`webseed:${id}`, { signal: AbortSignal.timeout(waitMs) }, () => {
        resolve(true);
        // Returning a promise that never settles keeps the lock.
        return new Promise<void>(() => {});
      })
      .catch((e: unknown) => {
        // The timeout aborts the request with a TimeoutError.
        if (e instanceof DOMException && (e.name === "TimeoutError" || e.name === "AbortError")) resolve(false);
        else reject(e);
      });
  });
}
