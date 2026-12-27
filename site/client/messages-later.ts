// The messages only code loaded on first use needs (help.ts, reset-ask.ts, export-run.ts), and the
// boot's rare outcomes (boot.ts loads them only then): they come with that code, not with every lab
// page (spec 10's page-code budget). The rest are messages.ts.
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
  /** Pause and resume (site/client/pause.ts). */
  pause: {
    pausing: "Pausing the lab…",
    paused: "Paused",
    done: "Lab paused. You can close this tab: on your next visit in this browser, the lab goes on where you left off.",
    resume: "Resume now",
    failed: (reason: string) => `Pause did not finish (${reason}). The lab is still running.`,
    noTabs: "no terminal is open",
    noRecord: "this browser would not keep the pause",
    resuming: "Resuming the lab",
    notResumed: "Your paused lab could not go on where you left off (WebSeed has been updated, or the save could not be read), so it started again. Your files are kept; the programs that were running are not.",
  },
  /** The boot's rare outcomes, loaded only when one happens (boot.ts). */
  boot: {
    unsupported: (problems: string[]) =>
      `This browser cannot run the lab machine (${problems.join("; ")}). Use Chrome or Edge 137 or later, Firefox 153 or later, or Safari 27 or later. The instructions still work.`,
    noWorker: "This page could not start its service worker, which brings the lab machine its disk. Your browser may block it for this site (for example, if the site may not keep data). Allow that, then reload the page. The instructions still work.",
    oneCpu: "This page is not cross-origin isolated, so the lab machine runs on one CPU and is slower.",
    elsewhere: "This lab is open in another tab. Close it there, then reload this page.",
    noOpfs: "This browser cannot store the lab's files here (for example, in a private window), so your work is lost when you close the tab. Use Export to keep a copy.",
    lowSpace: "Your browser has little storage space left for this site, so the lab runs without saving your files. Use Export to keep a copy of your work.",
    lowSpaceSaved: "Your browser has little storage space left for this site. Use Export to keep a copy of your work.",
    diskChanged: "The lab machine's disk has been updated since your last visit. If anything misbehaves, use Export, then Reset lab.",
    diskError: "The lab machine could not save to its disk, perhaps because your browser's storage is full. Use Export to keep a copy of your work, then reload the page.",
    setupFailed: "The lab's setup did not finish. Its output is in the first terminal. Reset lab starts the lab again on a fresh machine.",
    stopped: (reason: string, saved: boolean) =>
      saved
        ? `The lab machine stopped (${reason}). Your files are saved.`
        : `The lab machine stopped (${reason}). Your files from this visit are not saved, and Restart starts again without them.`,
    bootFailed: (reason: string) => `The lab machine could not start (${reason}). Reload the page to try again.`,
    resetFailed: (reason: string) => `Reset did not finish (${reason}). Reload the page and try again.`,
  },
};
