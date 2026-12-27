import { test } from "node:test";
import assert from "node:assert/strict";
import * as english from "../site/client/lang.ts";
import * as chinese from "../site/client/lang.zh.ts";
import { MSG as ZH } from "../site/client/messages.zh.ts";
import { welcomeBanner } from "../site/client/welcome.ts";

const ANSI = /\x1b\[[0-9;]*m/g;
/** The banner as it looks on screen: one string per row, colours removed. */
const rows = (s: string) => s.replace(ANSI, "").split("\r\n").filter((r) => r !== "");

const lab = {
  title: "Buffer Overflow Attack Lab (ARM64)",
  label: "seed@VM",
  lines: ["The attacker's machine, `10.9.0.1`.", "Start with Task 1: `cd ~/lab/shellcode`"],
};

test("sets the lab's title and lines beside a rule down the left", () => {
  const r = rows(welcomeBanner({ ...lab, cols: 100 }));
  for (const row of r) assert.match(row, /^│( |$)/);
  assert.ok(!r.some((row) => /[╭╮╰╯─]/.test(row) || /│.*│/.test(row)), "no top, bottom or right edge");
  assert.ok(r.some((row) => row === "│"), "a bare rule separates the title from the lines");
  const text = r.join("\n");
  assert.match(text, /WebSeed/);
  assert.match(text, /Buffer Overflow Attack Lab \(ARM64\)/);
  assert.match(text, /seed@VM/);
  assert.match(text, /› The attacker's machine, 10\.9\.0\.1\./);
  assert.match(text, /› Start with Task 1: cd ~\/lab\/shellcode/);
});

test("rows end at their text: no padding to a common width", () => {
  const r = rows(welcomeBanner({ ...lab, cols: 200 }));
  for (const row of r) assert.doesNotMatch(row, / $/, `"${row}" ends in a space`);
  assert.ok(new Set(r.map((row) => row.length)).size > 1);
});

test("colours what is written in backticks, and drops the backticks", () => {
  const raw = welcomeBanner({ ...lab, cols: 100 });
  // A colour starts right before the command, and nothing but the command follows until the colour ends.
  assert.match(raw, /Start with Task 1: \x1b\[[0-9;]*mcd ~\/lab\/shellcode\x1b\[/);
  assert.match(raw, /machine, \x1b\[[0-9;]*m10\.9\.0\.1\x1b\[/);
  assert.doesNotMatch(raw.replace(ANSI, ""), /`/);
});

test("wraps a long line inside a narrow terminal", () => {
  const long = "Watch what a server prints with `tail -f /var/log/seed/bof-server-1.log` while you attack it from the other terminal.";
  const r = rows(welcomeBanner({ ...lab, lines: [long], cols: 44 }));
  for (const row of r) assert.ok(row.length <= 44, `"${row}" is wider than 44`);
  const at = r.findIndex((row) => row.includes("›"));
  const words = r.slice(at).map((row) => row.slice(1).trim()).join(" ").replace(/^.*?›\s*/, "");
  assert.match(words.replace(/\s+/g, " "), /Watch what a server prints with tail -f \/var\/log\/seed\/bof-server-1\.log while you attack it from the other terminal\./);
});

test("a terminal too narrow for a box gets the lines without one", () => {
  const r = rows(welcomeBanner({ ...lab, cols: 24 }));
  assert.ok(!r.some((row) => /[╭╰│]/.test(row)), "no box");
  for (const row of r) assert.ok(row.length <= 24, `"${row}" is wider than 24`);
  assert.match(r.join(" "), /WebSeed/);
});

test("control characters in the text are dropped", () => {
  const r = welcomeBanner({ ...lab, title: "Evil\x1b]0;title\x07 lab", lines: ["a\x1b[2Jb"], cols: 80 });
  // Only the banner's own colours and row ends remain.
  assert.doesNotMatch(r.replace(ANSI, "").replace(/\r\n/g, ""), /[\x00-\x1f\x7f-\x9f]/);
});

test("rows are never wider than 60 columns, so a terminal made narrower later wraps text, not box art", () => {
  const long = "Watch what a server prints with `tail -f /var/log/seed/bof-server-1.log` while you attack it from the other terminal.";
  const r = rows(welcomeBanner({ ...lab, lines: [long], cols: 200 }));
  for (const row of r) assert.ok(row.length <= 60, `"${row}" is ${row.length} wide`);
  assert.ok(r.filter((row) => row.length > 1).length > 2, "the long line wraps");
});

/** The screen columns of a row: Chinese takes two. */
const cols = (row: string) => [...row].reduce((n, ch) => n + (/[　-〿一-鿿＀-｠]/.test(ch) ? 2 : 1), 0);

test("in Chinese, a character takes two columns, and a line breaks between characters, not before closing punctuation", async () => {
  const { bannerIn } = await import("../site/build.ts");
  const zh = await bannerIn("zh");
  const line = "这是实验机器。Elgg（`www.seed-server.com`）和防御网站（`www.example32.com`）在 `10.9.0.5`，Elgg 的 MySQL 数据库在 `10.9.0.6`。";
  for (const width of [34, 44, 60, 100]) {
    const r = rows(zh({ title: "跨站脚本（XSS）攻击实验", label: "seed@VM", lines: [line], cols: width }));
    for (const row of r) assert.ok(cols(row) <= Math.min(width, 60), `${width}: "${row}" is ${cols(row)} columns`);
    for (const row of r.slice(1)) assert.doesNotMatch(row, /^│ {1,3}[，。、；：）]/, `${width}: "${row}" starts with closing punctuation`);
    // Nothing is lost or doubled: the rows hold the line's characters, in order.
    const text = r.join("").replace(/[│›\s]/g, "");
    assert.ok(text.includes(line.replace(/[`\s]/g, "")), `${width}: ${text}`);
  }
  // Rows fill: a Chinese sentence does not move whole to the next row.
  const prose = "实验说明就在这个终端旁边。检查用来测试一个任务；导出会保存一份你的工作。实验机器没有互联网连接，你的文件只留在这个浏览器里。";
  const filled = rows(zh({ title: "实验", label: "seed@VM", lines: [prose], cols: 60 })).filter((r) => /^│ [› ] /.test(r));
  assert.ok(filled.length >= 3);
  for (const row of filled.slice(0, -1)) assert.ok(cols(row) >= 58, `"${row}" is ${cols(row)} columns`);
});

test("in English, the build leaves out the code that measures Chinese", async () => {
  const { build } = await import("esbuild");
  const out = await build({ entryPoints: [new URL("../site/client/welcome.ts", import.meta.url).pathname], bundle: true, minify: true, format: "esm", write: false, logLevel: "silent" });
  assert.doesNotMatch(out.outputFiles[0].text, /tight/);
});

test("a line's rows on the screen: a wide character that does not fit moves to the next row", () => {
  assert.equal(english.lineRows("a".repeat(80), 80), 1);
  assert.equal(english.lineRows("a".repeat(81), 80), 2);
  assert.equal(english.lineRows("a", 0), 1, "a terminal not laid out yet");
  assert.equal(chinese.lineRows("实".repeat(40), 80), 1);
  assert.equal(chinese.lineRows("实".repeat(41), 80), 2);
  // 9 columns hold four wide characters.
  assert.equal(chinese.lineRows("实".repeat(8), 9), 2);
  assert.equal(chinese.lineRows("实".repeat(9), 9), 3);
  // The line a host's tab shows until the setup ends: more columns than characters.
  assert.equal(chinese.lineRows(ZH.waitingForSetup, ZH.waitingForSetup.length), 2);
});
