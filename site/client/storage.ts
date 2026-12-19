// Where the lab keeps the student's files (spec 8.7 and 12): a data disk in
// OPFS when the browser allows, with notices when it may not last.
import { MSG } from "./messages.ts";

/** Below this much free quota, a new lab runs without a data disk. */
export const LOW_SPACE_BYTES = 256 * 1024 * 1024;

export interface StorageDeps {
  opfsAvailable(): Promise<boolean>;
  /** The lab's data disk already exists in OPFS. */
  hasDataDisk(): Promise<boolean>;
  estimate(): Promise<{ quota?: number; usage?: number }>;
  persisted(): Promise<boolean>;
  persist(): Promise<boolean>;
}

export interface StoragePlan {
  /** OPFS answers here. */
  opfs: boolean;
  /** Boot with the lab's data disk. */
  dataDisk: boolean;
  /** Notices to show before boot. */
  notices: string[];
}

/** How long the boot waits for persist(): Firefox may ask the student, and the answer can take any time. */
export const PERSIST_TIMEOUT_MS = 1000;

/** persist() raced against a timeout; a request that has not settled by then counts as refused. */
function persistOrTimeout(deps: StorageDeps, timeoutMs: number): Promise<boolean> {
  return new Promise((done) => {
    const timer = setTimeout(() => done(false), timeoutMs);
    Promise.resolve().then(() => deps.persist()).then(
      (ok) => (clearTimeout(timer), done(ok)),
      () => (clearTimeout(timer), done(false)),
    );
  });
}

export async function storagePlan(deps: StorageDeps, persistTimeoutMs = PERSIST_TIMEOUT_MS): Promise<StoragePlan> {
  if (!(await deps.opfsAvailable().catch(() => false))) return { opfs: false, dataDisk: false, notices: [MSG.noOpfs] };
  const { quota, usage = 0 } = await deps.estimate().catch(() => ({ quota: undefined, usage: 0 }));
  if (quota !== undefined && quota - usage < LOW_SPACE_BYTES) {
    return (await deps.hasDataDisk().catch(() => false))
      ? { opfs: true, dataDisk: true, notices: [MSG.lowSpaceSaved] }
      : { opfs: true, dataDisk: false, notices: [MSG.lowSpace] };
  }
  const persisted = (await deps.persisted().catch(() => false)) || (await persistOrTimeout(deps, persistTimeoutMs));
  return { opfs: true, dataDisk: true, notices: persisted ? [] : [MSG.notPersisted] };
}

export function browserStorage(nav: Navigator, opfsAvailable: () => Promise<boolean>, hasDataDisk: () => Promise<boolean>): StorageDeps {
  return {
    opfsAvailable,
    hasDataDisk,
    estimate: () => nav.storage.estimate(),
    persisted: () => nav.storage.persisted(),
    persist: () => nav.storage.persist(),
  };
}

export const diskKey = (id: string) => `webseed:${id}:disk`;

/** The page's localStorage, read only when used: reading the global itself throws when the browser blocks site data. */
export const pageStore: Pick<Storage, "getItem" | "setItem" | "removeItem"> = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key),
};

/** Notes this visit's disk; true when an earlier visit saw a different one (spec 12: a deploy changed the disk). */
export function diskChanged(store: Pick<Storage, "getItem" | "setItem">, id: string, sha256: string): boolean {
  try {
    const before = store.getItem(diskKey(id));
    store.setItem(diskKey(id), sha256);
    return before !== null && before !== sha256;
  } catch {
    // The browser refused storage (for example, it blocks site data): no notice, and the boot goes on.
    return false;
  }
}
