// One tab per lab (spec 4, step 4): the lab's data disk can be open in one
// place only. The lock is held until the page goes away.

/** True if this page now holds the lab's lock; false if another tab has it. */
export function holdLabLock(id: string, locks: LockManager = navigator.locks): Promise<boolean> {
  return new Promise((resolve, reject) => {
    locks
      .request(`webseed:${id}`, { ifAvailable: true }, (lock) => {
        resolve(lock !== null);
        // Returning a promise that never settles keeps the lock.
        return lock === null ? undefined : new Promise<void>(() => {});
      })
      .catch(reject);
  });
}
