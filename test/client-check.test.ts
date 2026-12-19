import { test } from "node:test";
import assert from "node:assert/strict";
import { TIMEOUT_HINT } from "../src/lab/check.ts";
import { check, type CheckRunner } from "../site/client/tasks.ts";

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
