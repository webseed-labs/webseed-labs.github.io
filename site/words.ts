// The lab page's own words that the build writes into its HTML (site/instructions.ts, render.ts and
// markdown.ts), in each of the site's languages. They stay out of site/client/messages.ts, which
// every lab page downloads as code: the page's code never sets them.
import type { Lang } from "../src/lab/locale.ts";

export const WORDS = {
  outline: "In this step",
  goal: "Goal",
  /** The step bar's label for a task 0, which prepares for the others. */
  prep: "Prep",
  taskList: { heading: "The tasks", check: "Check" },
  /** The Lab environment step's last card, the same in every lab: what a newcomer to a terminal needs (HTML). */
  terminals101: {
    heading: "Using the terminals",
    items: [
      "To write or change a file, run <code>nano FILE</code>. Ctrl+X, then Y and Enter, saves it and leaves.",
      "In a command, the <code>$</code> or <code>#</code> at the start is the prompt, not something you type. <code>#</code> means a root shell.",
      "Ctrl+C stops a running program. <strong>+</strong> opens another terminal.",
    ],
  },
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
  /** A film's length: "1 min 34 s". */
  minutes: (m: number, s: number) => (m === 0 ? `${s} s` : `${m} min${s ? ` ${s} s` : ""}`),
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
  /** The steps: the step bar's labels and the steps' headings (site/instructions.ts). */
  steps: { label: "Lab steps", concepts: "Concepts", environment: "Environment", environmentHeading: "Lab environment", introduction: "Introduction" },
  task: (n: number, title: string) => `Task ${n}: ${title}`,
  pager: { back: "Back", next: "Next" },
  checkTask: (n: number) => `Check task ${n}`,
  /** The top bar's buttons and the page's regions (site/render.ts). */
  pauseButton: "Pause",
  pauseTitle: "Save the running lab, to go on where you left off on your next visit",
  exportButton: "Export",
  resetButton: "Reset lab",
  instructions: "Instructions",
  workspace: "Workspace",
  terminals: "Terminals",
  terminalsAndBrowser: "Terminals and browser",
  needsJs: "Needs JavaScript",
  /** Without JavaScript, in the workspace; `href` is the home page's requirements. */
  needs: (href: string) =>
    `The lab machine needs JavaScript and a recent Chrome, Edge, Firefox or Safari (see the <a href="${href}">requirements</a>). The instructions work without them.`,
  /** SEED's credit under the instructions; `link` is the SEED lab's name, linked. */
  credit: (link: string) => `Adapted from SEED Labs' ${link}, by Wenliang Du, under CC BY-NC-SA 4.0.`,
  adapted: `WebSeed has adapted this lab: some of SEED's tasks are changed or left out, and the "Differs from SEED" notes say which.`,
  /** The lab Markdown's callouts and self-check questions (site/markdown.ts). */
  callouts: { questions: "Questions", note: "Note", differs: "Differs from SEED" },
  showAnswer: "Show answer",
  hideAnswer: "Hide answer",
  /** The pickers in the top bars (site/render.ts). */
  style: "Style",
  language: "Language",
  /** The language picker's name, with the page's language in it. */
  languageIs: (name: string) => `Language: ${name}`,
};

export type Words = typeof WORDS;

export const WORDS_ZH: Words = {
  outline: "本步内容",
  goal: "目标",
  prep: "准备",
  taskList: { heading: "实验任务", check: "检查" },
  terminals101: {
    heading: "使用终端",
    items: [
      "要新建或修改文件，运行 <code>nano 文件名</code>。按 Ctrl+X，再按 Y 和 Enter，就会保存并退出。",
      "命令开头的 <code>$</code> 或 <code>#</code> 是提示符，不用输入。<code>#</code> 表示 root 的 shell。",
      "Ctrl+C 停止正在运行的程序。<strong>+</strong> 打开另一个终端。",
    ],
  },
  helpFirst: "卡住了？显示提示",
  mark: {
    note: "这个任务没有检查。对结果满意后，把它标记为已完成，步骤栏会打上勾。",
    button: (n) => `标记任务 ${n} 已完成`,
  },
  finish: {
    heading: "你的进度",
    export: "导出会保存一份你的工作：~/lab 里的文件、shell 历史、各终端的记录和检查结果。",
    next: "目录里的下一个实验：",
    all: "全部实验",
  },
  film: (length) => `一段 ${length}的短片，讲这个实验的核心概念，配有声音和字幕。先看短片，再往下读。`,
  minutes: (m, s) => (m === 0 ? `${s} 秒` : `${m} 分${s ? ` ${s} 秒` : "钟"}`),
  loading: "页面加载中",
  phone: "你似乎在用手机或平板。实验机器需要一台有 8 GB 内存的笔记本或台式机；说明在这里照样能读。",
  skip: "跳到终端",
  back: "回到说明",
  keys: { terminal: "先按 Esc，再按 Tab：离开终端", browser: "先按 Esc，再按 Tab：离开 Firefox" },
  bootNote: (mb) => `实验机器启动时，你可以先读说明。${mb ? `第一次访问约下载 ${mb} MB，之后会用浏览器的缓存。` : ""}`,
  steps: { label: "实验步骤", concepts: "概念", environment: "环境", environmentHeading: "实验环境", introduction: "简介" },
  task: (n, title) => `任务 ${n}：${title}`,
  pager: { back: "上一步", next: "下一步" },
  checkTask: (n) => `检查任务 ${n}`,
  pauseButton: "暂停",
  pauseTitle: "保存正在运行的实验，下次访问时从你离开的地方继续",
  exportButton: "导出",
  resetButton: "重置实验",
  instructions: "说明",
  workspace: "工作区",
  terminals: "终端",
  terminalsAndBrowser: "终端和浏览器",
  needsJs: "需要 JavaScript",
  needs: (href) => `实验机器需要 JavaScript，以及较新的 Chrome、Edge、Firefox 或 Safari（见<a href="${href}">运行要求</a>）。没有它们，说明照样能读。`,
  credit: (link) => `改编自 SEED Labs 的 ${link}，作者杜文亮（Wenliang Du），采用 CC BY-NC-SA 4.0 许可。`,
  adapted: "WebSeed 改编了这个实验：SEED 的部分任务有改动或被略去，各处“与 SEED 的不同”写明了具体是哪些。",
  callouts: { questions: "思考题", note: "注意", differs: "与 SEED 的不同" },
  showAnswer: "显示答案",
  hideAnswer: "隐藏答案",
  style: "样式",
  language: "语言",
  languageIs: (name) => `语言：${name}`,
};

/** The lab page's words in `lang`. */
export const wordsFor = (lang: Lang): Words => (lang === "zh" ? WORDS_ZH : WORDS);
