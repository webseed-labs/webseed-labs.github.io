import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BUDGET, SLACK, VICTIM_CHECK_MARK } from "../../src/budgets.ts";
import { MEMORY_BUDGET_MIB } from "../../src/lab/manifest.ts";
import { loadLabs } from "../../src/lab/load.ts";
import { record } from "../../src/measure.ts";
import { runCheck, startLab } from "../../src/vm/lab.ts";

for (const lab of await loadLabs()) {
  const { id, category, vm, tasks } = lab.manifest;
  const checkFile = (task: string) => new TextDecoder().decode(lab.files.find((f) => f.path === `checks/${task}.sh`)?.data);
  // A Check that plays a victim in Firefox gets BUDGET.victimCheckMs; every other Check BUDGET.checkMs.
  const checkBudgetMs = (task: string) => (checkFile(task).includes(VICTIM_CHECK_MARK) ? BUDGET.victimCheckMs : BUDGET.checkMs) * SLACK;
  describe(`budgets: ${id}`, { timeout: 1_200_000 }, () => {
    test("meets spec section 10", async () => {
      assert.ok(vm.memoryMiB <= MEMORY_BUDGET_MIB[category]);
      const dir = await mkdtemp(join(tmpdir(), `webseed-budget-${id}-`));
      const data = join(dir, "data.img");
      try {
        const first = await startLab(lab, { dataDisk: data });
        const checks: Record<string, number> = {};
        try {
          assert.equal(first.setup.exitCode, 0, first.setup.stdout + first.setup.stderr);
          for (const t of tasks.filter((t) => t.check)) checks[t.id] = (await runCheck(first, t.id)).ms;
        } finally {
          await first.close();
        }
        // A returning student starts on the same data disk: setup.sh must work and meet the same budget.
        const warm = await startLab(lab, { dataDisk: data });
        await warm.close();
        const row = {
          memoryMiB: vm.memoryMiB,
          bytesReadAtPrompt: first.bytesReadAtPrompt,
          promptFirstMs: first.promptMs,
          promptWarmMs: warm.promptMs,
          setupFirstMs: first.setup.ms,
          setupWarmMs: warm.setup.ms,
          ...(vm.browser ? { firefoxFirstMs: first.firefoxReadyMs, firefoxWarmMs: warm.firefoxReadyMs } : {}),
          checks,
        };
        console.log(id, row);
        record("budgets", id, row);
        assert.ok(first.bytesReadAtPrompt <= BUDGET.fetchBeforePromptBytes, `read ${first.bytesReadAtPrompt} bytes before the prompt`);
        assert.ok(first.promptMs <= BUDGET.promptFirstMs * SLACK, `first prompt after ${Math.round(first.promptMs)} ms`);
        assert.ok(warm.promptMs <= BUDGET.promptWarmMs * SLACK, `warm prompt after ${Math.round(warm.promptMs)} ms`);
        assert.ok(first.setup.ms <= BUDGET.setupMs[category] * SLACK, `setup.sh took ${Math.round(first.setup.ms)} ms`);
        assert.equal(warm.setup.exitCode, 0, `warm setup.sh failed: ${warm.setup.stdout}${warm.setup.stderr}`);
        assert.ok(warm.setup.ms <= BUDGET.setupMs[category] * SLACK, `warm setup.sh took ${Math.round(warm.setup.ms)} ms`);
        if (vm.browser) {
          assert.ok(first.firefoxReadyMs !== undefined, "startLab did not start Firefox");
          assert.ok(first.firefoxReadyMs <= BUDGET.firefoxFirstMs * SLACK, `Firefox was ready after ${Math.round(first.firefoxReadyMs)} ms`);
        }
        for (const [task, ms] of Object.entries(checks)) assert.ok(ms <= checkBudgetMs(task), `check ${task} took ${Math.round(ms)} ms`);
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    });
  });
}
