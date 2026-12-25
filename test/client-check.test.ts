import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { NOT_READY, TIMEOUT_HINT } from "../src/lab/check.ts";
import { MSG } from "../site/client/messages.ts";
import { check, reflow, type CheckRunner } from "../site/client/tasks.ts";

const runner = (result: { stdout?: string; stderr?: string; exitCode: number | null } | Error): CheckRunner & { calls: unknown[][] } => {
  const calls: unknown[][] = [];
  return {
    calls,
    exec: async (file, args, opts) => {
      calls.push([file, args, opts.user, opts.signal instanceof AbortSignal]);
      if (result instanceof Error) throw result;
      return { stdout: result.stdout ?? "", stderr: result.stderr ?? "", exitCode: result.exitCode };
    },
  };
};

test("a check runs checks/NN.sh as root with a time limit", async () => {
  const vm = runner({ exitCode: 0, stdout: "ok\n" });
  assert.deepEqual(await check(vm, "03"), { passed: true, hint: "ok", finished: true });
  assert.deepEqual(vm.calls, [["bash", ["/opt/seed/lab/checks/03.sh"], "root", true]]);
});

test("a failing check gives its cleaned output as the hint", async () => {
  assert.deepEqual(await check(runner({ exitCode: 1, stdout: "\x1b[31mnot yet\x1b[0m\n" }), "01"), { passed: false, hint: "not yet", finished: true });
});

test("a check that runs out of time, or cannot run, did not finish", async () => {
  const aborted = Object.assign(new Error("aborted"), { code: "ABORTED" });
  assert.deepEqual(await check(runner(aborted), "01"), { passed: false, hint: TIMEOUT_HINT, finished: false });
  assert.deepEqual(await check(runner(new Error("no connection")), "01"), { passed: false, hint: "no connection", finished: false });
});

test("a Check that could not check just now is not a result, and Firefox starting is said in the page's words", async () => {
  assert.deepEqual(await check(runner({ exitCode: 1, stdout: `${NOT_READY.BUSY}\n` }), "02"), { passed: false, hint: NOT_READY.BUSY, finished: false, notReady: true });
  const starting = await check(runner({ exitCode: 1, stdout: NOT_READY.STARTING }), "02");
  assert.deepEqual(starting, { passed: false, hint: MSG.check.starting, finished: false, notReady: true });
  // The same text in a passing Check, or inside a longer hint, is the Check's own result.
  assert.deepEqual(await check(runner({ exitCode: 0, stdout: NOT_READY.BUSY }), "02"), { passed: true, hint: NOT_READY.BUSY, finished: true });
  assert.equal((await check(runner({ exitCode: 1, stdout: `Not yet.\n${NOT_READY.BUSY}` }), "02")).notReady, undefined);
});

test("the not-ready hints are victim.py's own, word for word", async () => {
  const src = await readFile(new URL("../disk/rootfs/usr/local/lib/seed/victim.py", import.meta.url), "utf8");
  for (const [name, text] of Object.entries(NOT_READY)) {
    const m = new RegExp(`^${name} = (".*")$`, "m").exec(src);
    assert.ok(m, `victim.py defines ${name}`);
    assert.equal(JSON.parse(m[1]!), text, name);
  }
});

test("a Check's hint reads as prose: wrapped lines join, paragraphs, list lines and indented lines keep their breaks", () => {
  assert.equal(reflow("Your key does not decrypt\nthe file yet."), "Your key does not decrypt the file yet.");
  assert.equal(reflow("One.\n\nTwo\nlines."), "One.\n\nTwo lines.");
  assert.equal(reflow("Try:\n- one\n- two\n  more\n1. first"), "Try:\n- one\n- two\n  more\n1. first");
});
