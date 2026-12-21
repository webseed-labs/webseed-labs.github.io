// Performance marks the budget tests read (test/web/budgets.test.ts).
export const MARK = {
  boot: "webseed:boot",
  prompt: "webseed:prompt",
  setupStart: "webseed:setup-start",
  setupDone: "webseed:setup-done",
  setupFailed: "webseed:setup-failed",
  /** A web lab's Firefox (site/client/browser.ts): the page runs seed-browser start or restart. */
  firefoxStart: "webseed:firefox-start",
  /** Its first window mapped after a start. */
  firefoxWindow: "webseed:firefox-window",
  /** Its last window closed. */
  firefoxGone: "webseed:firefox-gone",
} as const;

/** The measure each Check records, from click to result. */
export const checkMeasure = (id: string) => `webseed:check:${id}`;
