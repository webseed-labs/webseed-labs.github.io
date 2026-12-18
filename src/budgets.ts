// The performance budgets of spec section 10, for the VM tests.
import type { Category } from "./lab/manifest.ts";

/** Scales the time budgets for slower machines (CI): WEBSEED_BUDGET_SLACK=2 doubles them. */
export const SLACK = Number(process.env.WEBSEED_BUDGET_SLACK ?? "1");

export const BUDGET = {
  fetchBeforePromptBytes: 40_000_000,
  promptWarmMs: 3_000,
  promptFirstMs: 15_000,
  checkMs: 5_000,
  setupMs: { crypto: 5_000, software: 5_000, network: 10_000, web: 60_000 } as Record<Category, number>,
  /** Spike S5: compiling a lab program. */
  compileMs: 10_000,
};
