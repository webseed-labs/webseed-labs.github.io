import { test } from "node:test";
import assert from "node:assert/strict";
import { usable, type Paused } from "../site/client/pause.ts";

const now = { disk: "d1", sdk: "/sdk/0.3.0/web.mjs", cpus: 4 };
const record: Paused = { v: 1, ...now, size: 1000, tabs: [{ label: "Terminal", id: "s1" }, { label: "Host A", host: "hosta", id: "s2" }], shown: 1 };
const text = (o: object) => JSON.stringify({ ...record, ...o });

test("a pause resumes only on the machine it was saved on", () => {
  assert.deepEqual(usable(text({}), now), record);
  // A deploy that changed the disk (Pages keeps only the current disk), the SDK (another kernel), or the CPUs.
  assert.equal(usable(text({}), { ...now, disk: "d2" }), null);
  assert.equal(usable(text({}), { ...now, sdk: "/sdk/0.4.0/web.mjs" }), null);
  assert.equal(usable(text({}), { ...now, cpus: 2 }), null);
});

test("a record that is not a pause's is not used", () => {
  for (const bad of [null, "", "{", "null", "[]", text({ v: 2 }), text({ size: 0 }), text({ size: 1.5 }), text({ tabs: [] }), text({ tabs: [{ label: "T" }] }), text({ tabs: [{ label: "T", id: "s", host: 3 }] })]) {
    assert.equal(usable(bad, now), null, String(bad));
  }
});

test("a shown tab out of range shows the first", () => {
  assert.equal(usable(text({ shown: 5 }), now)?.shown, 0);
  assert.equal(usable(text({ shown: -1 }), now)?.shown, 0);
});

test("saveAndStop syncs first, tries a snapshot that did not park again, and never a failed commit", async () => {
  const { saveAndStop } = await import("../src/lab/pause.ts");
  class CommitError extends Error {}
  const machine = (fails: Error[]) => {
    const calls: string[] = [];
    return {
      calls,
      exec: async (file: string) => void calls.push(`exec ${file}`),
      sync: async () => (calls.push("sync"), true),
      snapshot: async () => {
        calls.push("snapshot");
        const e = fails.shift();
        if (e) throw e;
        return "snap";
      },
    };
  };
  const o = { isCommitError: (e: unknown) => e instanceof CommitError, sleep: async () => {} };
  const busy = () => new Error("snapshot: errno 16, kworker/2:1[150]:D did not park");

  const m = machine([busy(), busy()]);
  const retried: unknown[] = [];
  assert.equal(await saveAndStop(m, () => {}, { ...o, onRetry: (e) => retried.push(e) }), "snap");
  assert.deepEqual(m.calls, ["sync", "exec sync", "sync", "snapshot", "snapshot", "snapshot"]);
  assert.equal(retried.length, 2);

  const full = machine([new CommitError("quota")]);
  await assert.rejects(saveAndStop(full, () => {}, o), CommitError);
  assert.equal(full.calls.filter((c) => c === "snapshot").length, 1);

  const stuck = machine([busy(), busy(), busy(), busy(), busy()]);
  await assert.rejects(saveAndStop(stuck, () => {}, o), /did not park/);
  assert.equal(stuck.calls.filter((c) => c === "snapshot").length, 4);
});
