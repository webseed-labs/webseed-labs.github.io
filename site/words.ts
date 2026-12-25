// The lab page's own words that the build writes into its HTML (site/instructions.ts and render.ts).
// They stay out of site/client/messages.ts, which every lab page downloads as code: the page's code
// never sets them.
export const WORDS = {
  outline: "In this step",
  goal: "Goal",
  /** The step bar's label for a task 0, which prepares for the others. */
  prep: "Prep",
  taskList: { heading: "The tasks", check: "Check" },
  /** A task's help row's first button (site/client/help.ts names the later ones). */
  helpFirst: "Stuck? Show a hint",
  /** A task without a Check: the student marks it done themselves (site/client/tasks.ts). */
  mark: {
    note: "This task has no Check. Mark it done once you are happy with your work, and the step bar ticks it.",
    button: (n: number) => `Mark task ${n} done`,
  },
  /** The lab's end, on its last step. */
  finish: {
    heading: "Your progress",
    export: "Export saves a copy of your work: your files in ~/lab, your shell history, the terminals' transcripts and your Check results.",
    next: "Next in the catalogue:",
    all: "All labs",
  },
  /** Under the lab's film, at the top of its first step; `length` is like "1 min 34 s". */
  film: (length: string) => `A ${length} film of this lab's ideas, with sound and captions. Watch it first, then read on.`,
  /** In the page's HTML, until its code runs. */
  loading: "Loading the page",
  /** Shown on a phone or tablet only (style.css): a coarse pointer on a small screen. */
  phone: "This looks like a phone or tablet. The lab machine needs a laptop or desktop with 8 GB of memory; the instructions still work here.",
  /** The skip links: into the terminal, and back from the workspace to the step shown. */
  skip: "Go to the terminal",
  back: "Back to the instructions",
  /** The keys that leave a terminal or Firefox (wterm's, and browser.ts's). */
  keys: { terminal: "Esc, then Tab: leave the terminal", browser: "Esc, then Tab: leave Firefox" },
  /** Under the progress bar while the machine starts; `mb` is the lab's measured first download. */
  bootNote: (mb: number | null) =>
    `You can read the instructions while the lab machine starts.${mb ? ` The first visit downloads about ${mb} MB; later visits use the browser's cache.` : ""}`,
};
