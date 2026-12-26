import { test } from "node:test";
import assert from "node:assert/strict";
import { placeholders, translateLine, type CheckText } from "../src/lab/hint.ts";

const texts: CheckText[] = [
  ["No file named secret.txt in ~/lab yet.", "~/lab 里还没有名为 secret.txt 的文件。"],
  ["The cache maps $ip to $mac, not the attacker's ${ATTACKER_MAC}.", "缓存把 $ip 映射到 $mac，而不是攻击者的 ${ATTACKER_MAC}。"],
  ["Expected {want} bytes, got {got}.", "应为 {want} 字节，实际为 {got}。"],
  ["got no answer$([ \"$STATUS\" = GAVEUP ] && echo ' in time (the Check gave up)').", "没有得到回答$([ \"$STATUS\" = GAVEUP ] && echo ' in time (the Check gave up)')。"],
  [" in time (the Check gave up)", "（检查超时，已放弃）"],
  ["Run \\\"make\\\" in \\$HOME first.", "先在 $HOME 里运行 \"make\"。"],
  ["$out", "这不应匹配任何一行"],
];

test("a line that is a message is shown in its translation, with what the placeholders matched in their places", () => {
  assert.equal(translateLine("No file named secret.txt in ~/lab yet.", texts), "~/lab 里还没有名为 secret.txt 的文件。");
  assert.equal(
    translateLine("The cache maps 10.9.0.5 to 02:42:0a:09:00:69, not the attacker's 02:42:0a:09:00:01.", texts),
    "缓存把 10.9.0.5 映射到 02:42:0a:09:00:69，而不是攻击者的 02:42:0a:09:00:01。",
  );
  assert.equal(translateLine("Expected 16 bytes, got 0.", texts), "应为 16 字节，实际为 0。");
});

test("a line keeps its indent, and a line no message matches stays as it is", () => {
  assert.equal(translateLine("  No file named secret.txt in ~/lab yet.", texts), "  ~/lab 里还没有名为 secret.txt 的文件。");
  for (const line of ["", "   ", "cat: secret.txt: No such file or directory", "No file named secret.txt in ~/lab yet. Really."]) assert.equal(translateLine(line, texts), line);
});

test("what a nested command printed is translated too, and may be nothing", () => {
  assert.equal(translateLine("got no answer in time (the Check gave up).", texts), "没有得到回答（检查超时，已放弃）。");
  assert.equal(translateLine("got no answer.", texts), "没有得到回答。");
});

test("a message is matched as the script prints it: its escapes are the characters they stand for", () => {
  assert.equal(translateLine('Run "make" in $HOME first.', texts), '先在 $HOME 里运行 "make"。');
});

test("a message of placeholders alone matches nothing", () => {
  assert.equal(translateLine("anything at all", texts), "anything at all");
});

test("placeholders: each once, in order, escapes left out", () => {
  assert.deepEqual(placeholders("a $x b ${y} c {z} $x $(echo hi) \\$no %s"), ["$x", "${y}", "{z}", "$(echo hi)", "%s"]);
});
