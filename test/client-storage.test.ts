import { test } from "node:test";
import assert from "node:assert/strict";
import { MSG } from "../site/client/messages.ts";
import { LOW_SPACE_BYTES, diskChanged, pageStore, storagePlan, type StorageDeps } from "../site/client/storage.ts";

const GB = 1024 ** 3;
function deps(o: Partial<{ opfs: boolean; exists: boolean; quota: number; usage: number; persisted: boolean; persist: boolean | "throws" }> = {}): StorageDeps {
  return {
    opfsAvailable: async () => o.opfs ?? true,
    hasDataDisk: async () => o.exists ?? false,
    estimate: async () => ({ quota: o.quota ?? 10 * GB, usage: o.usage ?? 0 }),
    persisted: async () => o.persisted ?? false,
    persist: async () => {
      if (o.persist === "throws") throw new Error("no");
      return o.persist ?? true;
    },
  };
}

test("normally the lab keeps its files on a data disk, with no notices", async () => {
  assert.deepEqual(await storagePlan(deps()), { opfs: true, dataDisk: true, notices: [] });
  assert.deepEqual(await storagePlan(deps({ persisted: true, persist: false })), { opfs: true, dataDisk: true, notices: [] });
});

test("without OPFS there is no data disk, and a notice says so", async () => {
  assert.deepEqual(await storagePlan(deps({ opfs: false })), { opfs: false, dataDisk: false, notices: [MSG.noOpfs] });
});

test("a refused persist() gives a notice", async () => {
  assert.deepEqual((await storagePlan(deps({ persist: false }))).notices, [MSG.notPersisted]);
  assert.deepEqual((await storagePlan(deps({ persist: "throws" }))).notices, [MSG.notPersisted]);
});

test("a persist() that never settles does not hold the boot: it counts as refused", async () => {
  const stuck = { ...deps(), persist: () => new Promise<boolean>(() => {}) };
  assert.deepEqual(await storagePlan(stuck, 20), { opfs: true, dataDisk: true, notices: [MSG.notPersisted] });
});

test("little space left: a new lab runs without a data disk, an existing one keeps its disk", async () => {
  const low = { quota: LOW_SPACE_BYTES, usage: 1 };
  assert.deepEqual(await storagePlan(deps(low)), { opfs: true, dataDisk: false, notices: [MSG.lowSpace] });
  const kept = await storagePlan(deps({ ...low, exists: true }));
  assert.equal(kept.dataDisk, true);
  assert.deepEqual(kept.notices, [MSG.lowSpaceSaved]);
});

test("diskChanged is true only when a different disk was seen before", () => {
  const map = new Map<string, string>();
  const store = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
  assert.equal(diskChanged(store, "x", "aaa"), false, "first visit");
  assert.equal(diskChanged(store, "x", "aaa"), false, "same disk");
  assert.equal(diskChanged(store, "x", "bbb"), true, "new disk");
  assert.equal(diskChanged(store, "x", "bbb"), false, "noted");
  assert.equal(map.get("webseed:x:disk"), "bbb");
});

test("diskChanged gives false, and does not throw, when the browser refuses storage", () => {
  const refused = () => {
    throw new Error("SecurityError: access is denied for this document");
  };
  const store = { getItem: refused, setItem: refused };
  assert.equal(diskChanged(store, "x", "aaa"), false);
});

test("pageStore reads localStorage only when used, so a blocked localStorage cannot stop the boot", () => {
  const saved = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new Error("SecurityError: access is denied for this document");
    },
  });
  try {
    assert.equal(diskChanged(pageStore, "x", "aaa"), false);
  } finally {
    if (saved) Object.defineProperty(globalThis, "localStorage", saved);
    else delete (globalThis as { localStorage?: unknown }).localStorage;
  }
});
