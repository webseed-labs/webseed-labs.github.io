// Every message the lab page shows a student (Global Constraints: plain
// Australian English, no inflated claims). Guest text never goes in here:
// callers pass it through cleanText() and show it as text.
import type { BootProgress } from "unkernel/web";

const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1e6));

export const MSG = {
  state: {
    checking: "Checking your browser",
    unsupported: "Cannot run here",
    elsewhere: "Open in another tab",
    starting: "Starting the lab machine",
    settingUp: "Setting up the lab",
    ready: "Ready",
    /** A web lab: the terminals and Checks are ready, and Firefox is on its way (site/client/browser.ts). */
    firefox: "Ready; Firefox is starting",
    setupFailed: "Setup failed",
    stopped: "Stopped",
    failed: "Could not start",
    resetting: "Resetting the lab",
  },
  unsupported: (problems: string[]) =>
    `This browser cannot run the lab machine (${problems.join("; ")}). Use Chrome or Edge 137 or later, Firefox 153 or later, or Safari 27 or later. The instructions still work.`,
  noWorker: "This page could not start its service worker, which brings the lab machine its disk. Your browser may block it for this site (for example, if the site may not keep data). Allow that, then reload the page. The instructions still work.",
  oneCpu: "This page is not cross-origin isolated, so the lab machine runs on one CPU and is slower.",
  elsewhere: "This lab is open in another tab. Close it there, then reload this page.",
  noOpfs: "This browser cannot store the lab's files here (for example, in a private window), so your work is lost when you close the tab. Use Export to keep a copy.",
  lowSpace: "Your browser has little storage space left for this site, so the lab runs without saving your files. Use Export to keep a copy of your work.",
  lowSpaceSaved: "Your browser has little storage space left for this site. Use Export to keep a copy of your work.",
  notPersisted: "Your browser may clear this lab's files if it runs short of space. Use Export now and then to keep a copy of your work.",
  diskChanged: "The lab machine's disk has been updated since your last visit. If anything misbehaves, use Export, then Reset lab.",
  diskError: "The lab machine could not save to its disk, perhaps because your browser's storage is full. Use Export to keep a copy of your work, then reload the page.",
  setupFailed: "The lab's setup did not finish. Its output is in the first terminal. Reset lab starts the lab again on a fresh machine.",
  stopped: (reason: string, saved: boolean) =>
    saved
      ? `The lab machine stopped (${reason}). Your files are saved.`
      : `The lab machine stopped (${reason}). Your files from this visit are not saved, and Restart starts again without them.`,
  bootFailed: (reason: string) => `The lab machine could not start (${reason}). Reload the page to try again.`,
  resetFailed: (reason: string) => `Reset did not finish (${reason}). Reload the page and try again.`,
  /** Reset lab's question (site/client/reset-ask.ts; boot.ts asks it with the browser's confirm() if that cannot load). Its answers are messages-later.ts. */
  reset: {
    ask: "Reset this lab? This deletes your files, Check results and the help you opened for this lab, and starts a fresh machine.",
  },
  restart: "Restart",
  reload: "Reload",
  resetLab: "Reset lab",
  newTerminal: "Open another seed@VM terminal",
  closeTerminal: (label: string) => `Close ${label}`,
  /** A terminal's accessible name, after its tab. */
  terminalName: (label: string) => `${label} terminal`,
  /** The divider between the instructions and the workspace (site/client/split.ts). */
  split: {
    label: "Resize the instructions",
    hint: "Drag to resize, or double-click to reset",
  },
  dismiss: "Dismiss",
  sessionEnded: "[This terminal's session has ended.]",
  terminalClosed: "[This terminal was closed.]",
  waitingForSetup: "[This host starts when the lab's setup finishes.]",
  transcriptDropped: "[Earlier output was not kept: WebSeed keeps the last 2 MB of each terminal.]",
  check: {
    running: "Checking…",
    /** After a few seconds: a web lab's Check opens a page in Firefox, which takes longer. */
    slow: "Still checking… A Check can take up to 45 seconds.",
    passed: "Passed",
    notYet: "Not yet",
    unfinished: "Check did not finish",
    /** The lab could not check the task just now (Firefox busy or starting): nothing is recorded. */
    notChecked: "Not checked",
    /** victim.py's "still starting" can come while Firefox's window shows but Elgg still loads. */
    starting: "Firefox is still starting up inside the lab machine. Give it a minute after its window appears, then run the Check again.",
  },
  /** The instructions' own words are site/words.ts: the build writes them into the page. */
  /** A command block's buttons (site/client/commands.ts). */
  commands: {
    copy: "Copy",
    copied: "Copied",
    copyFailed: "Could not copy: select the commands instead",
    /** On the button, for a moment, when the clipboard or the machine refused. */
    notCopied: "Not copied",
    notSaved: "Not saved",
    paste: "Paste in terminal",
    pasted: (label: string) => `Pasted into ${label}. Press Enter there to run it.`,
    busy: "Not at a prompt",
    /** Several lines would each run at once in a program that is not bash at its prompt. */
    notPasted: (label: string) => `Not pasted: ${label} is running a program. Paste once it shows a prompt.`,
    /** An answer's other code blocks (hints and answers spec 4.4): files, Firefox payloads and plain code. */
    copyFailedText: "Could not copy: select the text instead",
    /** Where Save to the lab puts a file: before its name, in the block's bar. */
    answersDir: "~/lab/answers/",
    save: "Save to the lab",
    savedShort: "Saved",
    saved: (name: string) => `Saved to ~/lab/answers/${name}`,
    saveFailed: (why: string) => `Could not save: ${why}`,
    firefox: "Copy for Firefox",
    firefoxShort: "Copied: Ctrl+V in Firefox",
    firefoxCopied: "Copied. Paste it in Firefox with Ctrl+V (⌘V on a Mac).",
  },
  /** Hints and answers: the one line the page's own code needs (the rest are messages-later.ts, with help.ts). */
  help: {
    failed: "Could not load the hints. Check your connection, then try again.",
  },

  exported: "Exported",
  /** The step bar's words for a task's Check result, after the task's title (for screen readers). */
  steps: { passed: ", passed", notyet: ", not passed yet", done: ", marked done" },
  /** A web lab's Browser tab (spec 8.4): the lab machine's Firefox. */
  browser: {
    tab: "Browser",
    waiting: "Firefox starts when the lab machine is up.",
    starting: "Starting Firefox… The first start takes about half a minute.",
    closed: "Firefox has closed.",
    noWindow: "Firefox has not opened its window.",
    start: "Start Firefox",
    failed: (details: string) => `Firefox did not start.\nDetails: ${details}`,
    stopped: "The lab machine has stopped, so Firefox has too.",
  },
  exporting: "Exporting…",
  exportFailed: (reason: string) => `Export failed (${reason}).`,
  /** The status line while the machine boots; `detailed` adds the megabytes so far (the workspace's line, not the live top bar's). */
  progress(p: BootProgress, detailed = true): string {
    if (p.stage === "download") {
      return detailed && p.total > 0 ? `Downloading the lab machine (${mb(p.loaded)} of ${mb(p.total)} MB)` : "Downloading the lab machine";
    }
    if (p.stage === "compile" || p.stage === "compiled") return "Preparing the lab machine";
    return "Starting the lab machine";
  },
  /** The home page's line on this browser, under the requirements (site/client/support.ts). */
  support: {
    ok: "This browser has the WebAssembly features the labs need.",
    phone: "This browser has the WebAssembly features the labs need, but this looks like a phone or tablet: a lab needs a laptop or desktop.",
    no: "This browser lacks a WebAssembly feature the labs need (JavaScript Promise Integration). Use one of the browsers above.",
  },
};
