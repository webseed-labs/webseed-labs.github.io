import { test } from "node:test";
import assert from "node:assert/strict";
import { resetLab, retryWhileInUse } from "../site/client/reset.ts";

class InUse extends Error {}
const inUse = (e: unknown) => e instanceof InUse;
const noSleep = async () => {};

test("retryWhileInUse retries while the disk is still held, then succeeds", async () => {
  let tries = 0;
  const r = await retryWhileInUse(
    async () => {
      if (++tries < 3) throw new InUse();
      return "done";
    },
    { inUse, sleep: noSleep },
  );
  assert.equal(r, "done");
  assert.equal(tries, 3);
});

test("retryWhileInUse gives up after its attempts, and does not retry other errors", async () => {
  let tries = 0;
  await assert.rejects(retryWhileInUse(async () => { tries++; throw new InUse(); }, { inUse, attempts: 4, sleep: noSleep }), InUse);
  assert.equal(tries, 4);
  tries = 0;
  await assert.rejects(retryWhileInUse(async () => { tries++; throw new Error("other"); }, { inUse, sleep: noSleep }), /other/);
  assert.equal(tries, 1);
});

test("resetLab stops the machine before deleting its disk, then clears the results", async () => {
  const steps: string[] = [];
  await resetLab({
    vm: { stop: async () => void steps.push("stop") },
    resetDisk: async () => void steps.push("disk"),
    inUse,
    clear: () => void steps.push("clear"),
  });
  assert.deepEqual(steps, ["stop", "disk", "clear"]);
});

test("resetLab works with no machine, and goes on if stopping fails", async () => {
  const steps: string[] = [];
  await resetLab({ vm: null, resetDisk: async () => void steps.push("disk"), inUse, clear: () => void steps.push("clear") });
  await resetLab({
    vm: { stop: async () => { throw new Error("already stopped"); } },
    resetDisk: async () => void steps.push("disk"),
    inUse,
    clear: () => void steps.push("clear"),
  });
  assert.deepEqual(steps, ["disk", "clear", "disk", "clear"]);
});
