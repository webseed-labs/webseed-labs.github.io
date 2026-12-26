// The performance budgets of spec section 10, for the VM tests.
import type { Category } from "./lab/manifest.ts";

/** Scales the time budgets for slower machines (CI): WEBSEED_BUDGET_SLACK=2 doubles them. */
export const SLACK = Number(process.env.WEBSEED_BUDGET_SLACK ?? "1");

/** What makes a Check a victim Check, with BUDGET.victimCheckMs: its checks/NN.sh imports the victim library. */
export const VICTIM_CHECK_MARK = "from victim import";

export const BUDGET = {
  fetchBeforePromptBytes: 40_000_000,
  promptWarmMs: 3_000,
  promptFirstMs: 15_000,
  checkMs: 5_000,
  /** A Check that plays a victim in Firefox (its checks/NN.sh has VICTIM_CHECK_MARK): Plan 4 R4, decision 6. */
  /** 40 s since 2026-12-24 (was 25 s): GitHub's runners, about 1.7 times slower than the M3 Pro, ran XSS's victim Checks at the old limit. */
  victimCheckMs: 40_000,
  /** A web lab's Firefox, from its start after setup until a Check can use it, on a first start (headless under Node). */
  firefoxFirstMs: 90_000,
  setupMs: { crypto: 5_000, software: 5_000, network: 10_000, web: 60_000 } as Record<Category, number>,
  /** Spike S5: compiling a lab program. */
  compileMs: 10_000,
  /** Our own page code per lab page (HTML, CSS and client JS, gzip), by category (spec 10). Bytes, so no SLACK. */
  pageCodeBytes: { crypto: 100_000, software: 100_000, network: 100_000, web: 155_000 } as Record<Category, number>,
  /**
   * What a lab's page in another language may add to pageCodeBytes (Chinese site spec): the same code with the
   * language's words, and its instructions, which in Chinese take 3 bytes a character and pack less tightly.
   */
  translationExtraBytes: 3_000,
};
