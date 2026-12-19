// Performance marks the budget tests read (test/web/budgets.test.ts).
export const MARK = {
  boot: "webseed:boot",
  prompt: "webseed:prompt",
  setupStart: "webseed:setup-start",
  setupDone: "webseed:setup-done",
  setupFailed: "webseed:setup-failed",
} as const;

/** The measure each Check records, from click to result. */
export const checkMeasure = (id: string) => `webseed:check:${id}`;
