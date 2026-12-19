import { test } from "node:test";
import assert from "node:assert/strict";
import { holdLabLock } from "../site/client/lock.ts";

type Callback = (lock: object) => Promise<void>;
/** A LockManager with one lock name: a request waits until the holder lets go, or until its signal aborts. */
function fakeLocks(held: { release?: () => void }): LockManager {
  return {
    request: (_name: string, opts: { signal?: AbortSignal }, cb: Callback) =>
      new Promise((resolve, reject) => {
        const grant = () => void cb({}).then(resolve, reject);
        if (!held.release) return grant();
        held.release = grant;
        opts.signal?.addEventListener("abort", () => reject(opts.signal?.reason));
      }),
  } as unknown as LockManager;
}

test("a free lock is held at once", async () => {
  assert.equal(await holdLabLock("x", fakeLocks({}), 50), true);
});

test("a lock still held by another tab after the wait is reported as taken", async () => {
  assert.equal(await holdLabLock("x", fakeLocks({ release: () => {} }), 30), false);
});

test("a lock the old page lets go of within the wait is held", async () => {
  const held = { release: () => {} };
  const got = holdLabLock("x", fakeLocks(held), 2000);
  setTimeout(() => held.release(), 20);
  assert.equal(await got, true);
});
