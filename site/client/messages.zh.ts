// messages.ts in Simplified Chinese (Chinese site spec): the Chinese pages' build of the client takes
// this file in its place (site/build.ts). Its type is messages.ts's, so the two keep the same messages.
import type { BootProgress } from "unkernel/web";

/** A message's type with its words widened to string: the translation's words are its own. */
export type Widen<T> = T extends string ? string : T extends (...a: infer A) => infer R ? (...a: A) => Widen<R> : T extends object ? { [K in keyof T]: Widen<T[K]> } : T;

const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1e6));

export const MSG: Widen<typeof import("./messages.ts").MSG> = {
  state: {
    checking: "正在检查你的浏览器",
    unsupported: "无法在这里运行",
    elsewhere: "已在另一个标签页打开",
    starting: "正在启动实验机器",
    settingUp: "正在准备实验",
    ready: "就绪",
    firefox: "就绪；Firefox 正在启动",
    setupFailed: "准备失败",
    stopped: "已停止",
    failed: "无法启动",
    resetting: "正在重置实验",
  },
  notPersisted: "存储空间不足时，浏览器可能会清除这个实验的文件。请不时用导出保存一份你的工作。",
  updated: (saved) =>
    `WebSeed 更新了，这个页面的某些部分可能会无法加载。${saved ? "方便时请重新加载页面：你的文件会保留。" : "请先用导出保存一份你的工作，然后重新加载页面。"}`,
  reset: {
    ask: "要重置这个实验吗？这会删除你在这个实验里的文件、检查结果和打开过的帮助，并启动一台新机器。",
  },
  restart: "重新启动",
  reload: "重新加载",
  resetLab: "重置实验",
  newTerminal: "再打开一个 seed@VM 终端",
  closeTerminal: (label) => `关闭 ${label}`,
  terminalName: (label) => `${label} 终端`,
  split: {
    label: "调整说明栏的宽度",
    hint: "拖动调整宽度，双击恢复",
  },
  dismiss: "关闭",
  sessionEnded: "[这个终端的会话已结束。]",
  terminalClosed: "[这个终端已关闭。]",
  waitingForSetup: "[实验准备完后，这台主机才会启动。]",
  transcriptDropped: "[更早的输出没有保留：WebSeed 只保留每个终端最后的 2 MB。]",
  check: {
    running: "正在检查…",
    slow: "仍在检查… 一次检查最多可能需要 45 秒。",
    passed: "通过",
    notYet: "尚未通过",
    unfinished: "检查没有完成",
    notChecked: "未检查",
    starting: "实验机器里的 Firefox 还在启动。它的窗口出现后再等一分钟，然后再运行一次检查。",
  },
  commands: {
    copy: "复制",
    copied: "已复制",
    copyFailed: "无法复制：请手动选中命令",
    notCopied: "未复制",
    notSaved: "未保存",
    paste: "粘贴到终端",
    pasted: (label) => `已粘贴到 ${label}。在那里按 Enter 运行。`,
    busy: "不在提示符下",
    notPasted: (label) => `没有粘贴：${label} 正在运行一个程序。等它显示提示符后再粘贴。`,
    copyFailedText: "无法复制：请手动选中文本",
    save: "保存到实验",
    savedShort: "已保存",
    saved: (name) => `已保存到 ~/lab/answers/${name}`,
    saveFailed: (why) => `无法保存：${why}`,
    firefox: "复制到 Firefox",
    firefoxShort: "已复制：在 Firefox 里按 Ctrl+V",
    firefoxCopied: "已复制。在 Firefox 里按 Ctrl+V（Mac 上是 ⌘V）粘贴。",
  },
  help: {
    failed: "无法加载提示。检查一下网络连接，然后再试一次。",
  },
  exported: "已导出",
  steps: { passed: "，已通过", notyet: "，尚未通过", done: "，已标记完成" },
  browser: {
    tab: "浏览器",
    waiting: "实验机器启动后，Firefox 才会启动。",
    starting: "正在启动 Firefox… 第一次启动大约需要半分钟。",
    closed: "Firefox 已关闭。",
    noWindow: "Firefox 还没有打开它的窗口。",
    start: "启动 Firefox",
    failed: (details) => `Firefox 没有启动。\n详情：${details}`,
    stopped: "实验机器已停止，Firefox 也随之停止。",
  },
  exporting: "正在导出…",
  exportFailed: (reason) => `导出失败（${reason}）。`,
  progress(p: BootProgress, detailed = true): string {
    if (p.stage === "download") {
      return detailed && p.total > 0 ? `正在下载实验机器（${mb(p.loaded)} / ${mb(p.total)} MB）` : "正在下载实验机器";
    }
    if (p.stage === "compile" || p.stage === "compiled") return "正在准备实验机器";
    return "正在启动实验机器";
  },
};

export const SUPPORT: Widen<typeof import("./messages.ts").SUPPORT> = {
  ok: "这个浏览器具备实验需要的 WebAssembly 功能。",
  phone: "这个浏览器具备实验需要的 WebAssembly 功能，但你似乎在用手机或平板：实验需要笔记本或台式机。",
  no: "这个浏览器缺少实验需要的一项 WebAssembly 功能（JavaScript Promise Integration）。请使用上面列出的浏览器。",
};
