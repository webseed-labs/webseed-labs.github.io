// messages-later.ts in Simplified Chinese (Chinese site spec): the Chinese pages' build of the client
// takes this file in its place (site/build.ts). Its type is messages-later.ts's.

import type { Widen } from "./messages.zh.ts";

export const LATER: Widen<typeof import("./messages-later.ts").LATER> = {
  help: {
    next: "再显示一条提示",
    answer: "显示答案",
    hint: (n) => `提示 ${n}`,
    answerLabel: "答案",
    confirm: "在终端里试过这些提示了吗？答案会把整个任务的做法都告诉你。",
    confirmYes: "显示答案",
    confirmNo: "再试试",
    before: (level, hints) => (level > hints ? "你打开过提示和答案。" : level > 1 ? "你打开过提示 1 和提示 2。" : "你打开过提示 1。"),
    show: "再次显示",
    hide: "隐藏",
    loading: "正在加载提示…",
  },
  reset: {
    exportFirst: "先导出，再重置",
    only: "不保存，直接重置",
    cancel: "取消",
  },
  exportTooLarge: (detail) => `导出停止了：${detail}\n先从 ~/lab 删掉或移走不需要的文件，然后再试一次。`,
  exportNote:
    "This archive was made by WebSeed on the student's own computer. It records their work, but it is not tamper-proof: anyone can change its files. (本存档由 WebSeed 在学生自己的电脑上生成，记录了他们的工作，但不能防篡改：任何人都可以修改其中的文件。)",
  pause: {
    pausing: "正在暂停实验…",
    paused: "已暂停",
    done: "实验已暂停。你可以关掉这个标签页：下次在这个浏览器里访问时，实验会从你离开的地方继续。",
    resume: "立即继续",
    failed: (reason) => `暂停没有完成（${reason}）。实验仍在运行。`,
    noTabs: "没有打开的终端",
    noRecord: "这个浏览器没能保存暂停",
    resuming: "正在恢复实验",
    notResumed: "暂停的实验没能从你离开的地方继续（WebSeed 已更新，或者保存的内容读不出来），所以实验重新启动了。你的文件还在，但之前运行的程序没有保留。",
  },
  /** The boot's rare outcomes, loaded only when one happens (boot.ts). */
  boot: {
    unsupported: (problems) =>
      `这个浏览器运行不了实验机器（${problems.join("；")}）。请使用 Chrome 或 Edge 137 及以上、Firefox 153 及以上，或 Safari 27 及以上。说明照样能读。`,
    noWorker: "这个页面没能启动它的 service worker，而实验机器的磁盘要靠它传送。你的浏览器可能对本站禁用了它（例如本站不允许保存数据时）。允许之后，重新加载页面。说明照样能读。",
    oneCpu: "这个页面没有跨源隔离，所以实验机器只能用一个 CPU，会慢一些。",
    elsewhere: "这个实验已在另一个标签页打开。先在那里关掉它，再重新加载这个页面。",
    noOpfs: "这个浏览器无法在这里保存实验的文件（例如在隐私窗口中），关掉标签页后你的工作就会丢失。请用导出保存一份。",
    lowSpace: "浏览器留给本站的存储空间不多了，所以实验在运行时不会保存你的文件。请用导出保存一份你的工作。",
    lowSpaceSaved: "浏览器留给本站的存储空间不多了。请用导出保存一份你的工作。",
    diskChanged: "你上次访问后，实验机器的磁盘更新过。如果有异常，先导出，再重置实验。",
    diskError: "实验机器无法写入它的磁盘，可能是浏览器的存储空间满了。先用导出保存一份你的工作，再重新加载页面。",
    setupFailed: "实验没有准备完。输出在第一个终端里。重置实验会在一台新机器上重新开始。",
    stopped: (reason, saved) =>
      saved ? `实验机器停止了（${reason}）。你的文件已保存。` : `实验机器停止了（${reason}）。这次访问中的文件没有保存，重新启动后不会有它们。`,
    bootFailed: (reason) => `实验机器无法启动（${reason}）。重新加载页面再试一次。`,
    resetFailed: (reason) => `重置没有完成（${reason}）。重新加载页面再试一次。`,
  },
};
