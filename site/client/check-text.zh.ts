// A Check's hint in Chinese (Chinese site spec), line by line: the lab's messages from its
// zh/checks.json (a file the page's configuration names, checkText) and the lab machine's own below.
// site/client/lang.zh.ts loads this when the page first shows a hint.
import { CHECK_TIMEOUT_MS, NOT_READY, TIMEOUT_HINT } from "../../src/lab/check.ts";
import { translateLine, type CheckText } from "../../src/lab/hint.ts";
import { readConfig } from "./config.ts";

/** What the lab machine says when a Check could not look just now (victim.py), and a Check's time limit. */
const OWN: CheckText[] = [
  [NOT_READY.BUSY, "另一个检查正在使用浏览器。过一分钟再试。"],
  [NOT_READY.NOT_RUNNING, "Firefox 没有运行。打开“浏览器”标签页，等 Firefox 启动后，再运行一次检查。"],
  [NOT_READY.STARTING, "Firefox 还在启动。等它的窗口出现后，再运行一次检查。"],
  [NOT_READY.STUCK, "Firefox 的远程控制卡住了，所以 Firefox 已重启。过一分钟再运行一次检查。"],
  [NOT_READY.TIMEOUT, "浏览器没有及时回应。再运行一次检查。"],
  [NOT_READY.ENDED, "这次检查的浏览器会话已经结束。再运行一次检查。"],
  [TIMEOUT_HINT, `检查没有在 ${CHECK_TIMEOUT_MS / 1000} 秒内完成。`],
];

/** Translates a hint, once the lab's messages are here; with the lab machine's own only if they cannot be fetched. */
export async function translator(): Promise<(hint: string) => string> {
  let texts = OWN;
  try {
    const url = readConfig(document).checkText;
    if (url) texts = [...((await (await fetch(url)).json()) as CheckText[]), ...OWN];
  } catch {
    // The lab machine's own messages, then.
  }
  return (hint) =>
    hint
      .split("\n")
      .map((line) => translateLine(line, texts))
      .join("\n");
}
