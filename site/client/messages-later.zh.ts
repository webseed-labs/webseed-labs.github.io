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
};
