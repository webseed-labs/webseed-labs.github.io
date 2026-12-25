// The messages only code loaded on first use needs (help.ts, reset-ask.ts, export-run.ts): they come
// with that code, not with every lab page (spec 10's page-code budget). The rest are messages.ts.
export const LATER = {
  /** Hints and answers (hints and answers spec 4.3): each task's row, and its parts' labels. */
  help: {
    next: "Show another hint",
    answer: "Show the answer",
    hint: (n: number) => `Hint ${n}`,
    answerLabel: "Answer",
    confirm: "Tried the hints in the terminal? The answer gives the whole task away.",
    confirmYes: "Show the answer",
    confirmNo: "Keep trying",
    /** A row whose help a past visit (or this one) opened, folded away: what was opened. `hints` is the task's number of hints. */
    before: (level: number, hints: number) =>
      level > hints ? "You opened the hints and the answer." : level > 1 ? "You opened hints 1 and 2." : "You opened hint 1.",
    show: "Show again",
    hide: "Hide",
    loading: "Loading the hints…",
  },
  /** Reset lab's answers (site/client/reset-ask.ts). */
  reset: {
    exportFirst: "Export, then reset",
    only: "Reset without a copy",
    cancel: "Cancel",
  },
  exportTooLarge: (detail: string) => `Export stopped: ${detail}\nDelete or move files you do not need from ~/lab, then try again.`,
  /** meta.json's note (spec 8.6). */
  exportNote:
    "This archive was made by WebSeed on the student's own computer. It records their work, but it is not tamper-proof: anyone can change its files.",
};
