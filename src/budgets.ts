// The performance budgets of spec section 10, for the VM tests.
import type { Category } from "./lab/manifest.ts";

/** Scales the time budgets for slower machines (CI): WEBSEED_BUDGET_SLACK=2 doubles them. */
export const SLACK = Number(process.env.WEBSEED_BUDGET_SLACK ?? "1");

export const BUDGET = {
  fetchBeforePromptBytes: 40_000_000,
  promptWarmMs: 3_000,
  promptFirstMs: 15_000,
  checkMs: 5_000,
  /** A web lab's Firefox, from its start after setup until a Check can use it, on a first start (headless under Node). */
  firefoxFirstMs: 90_000,
  setupMs: { crypto: 5_000, software: 5_000, network: 10_000, web: 60_000 } as Record<Category, number>,
  /** Spike S5: compiling a lab program. */
  compileMs: 10_000,
  /** Our own page code per lab page (HTML, CSS and client JS, gzip), by category (spec 10). Bytes, so no SLACK. */
  pageCodeBytes: { crypto: 100_000, software: 100_000, network: 100_000, web: 150_000 } as Record<Category, number>,
};
