import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { parseManifest } from "../src/lab/manifest.ts";

const valid = () => ({
  id: "buffer-overflow-arm64",
  title: "Buffer Overflow Attack Lab (ARM64)",
  category: "software",
  status: "faithful",
  seed: "https://seedsecuritylabs.org/Labs_20.04/Software/Buffer_Overflow_Server_ARM64/",
  vm: { memoryMiB: 512, cpus: 2, browser: false },
  terminals: [{ label: "seed@VM", welcome: ["The attacker, `10.9.0.1`.", "Start with Task 1: `cd ~/lab/shellcode`"] }, { label: "victim", host: "victim" }],
  tasks: [
    { id: "01", title: "Get familiar with the shellcode", check: false },
    { id: "02", title: "Level-1 attack", check: true },
  ],
});

test("a valid manifest parses unchanged", () => {
  assert.deepEqual(parseManifest(valid()), valid());
});

test("a task may have a goal", () => {
  const m: any = valid();
  m.tasks[1].goal = "Get a root shell from the Level-1 server.";
  assert.equal(parseManifest(m).tasks[1].goal, "Get a root shell from the Level-1 server.");
});

const cases: Array<[string, (m: any) => void, RegExp]> = [
  ["an unknown field", (m) => { m.extra = 1; }, /extra: unknown field/],
  ["a bad id", (m) => { m.id = "Buffer_Overflow"; }, /id: must be lowercase words joined by hyphens/],
  ["an empty title", (m) => { m.title = " "; }, /title: must be a non-empty string/],
  ["an unknown category", (m) => { m.category = "misc"; }, /category: must be one of crypto, software, network, web/],
  ["an unknown status", (m) => { m.status = "later"; }, /status: must be one of faithful, adapted/],
  ["a seed link elsewhere", (m) => { m.seed = "https://example.com/"; }, /seed: must be a https:\/\/seedsecuritylabs.org\/ URL/],
  ["memory over the category budget", (m) => { m.vm.memoryMiB = 1024; }, /vm.memoryMiB: must be at most 512 for software labs/],
  ["memory that is not an integer", (m) => { m.vm.memoryMiB = "512"; }, /vm.memoryMiB: must be an integer of at least 256/],
  ["an unknown vm field", (m) => { m.vm.gpu = true; }, /vm.gpu: unknown field/],
  ["too many CPUs", (m) => { m.vm.cpus = 8; }, /vm.cpus: must be an integer from 1 to 4/],
  ["a browser without 2048 MiB", (m) => { m.category = "web"; m.vm.browser = true; m.vm.memoryMiB = 1024; }, /vm.browser: needs vm.memoryMiB of at least 2048/],
  ["no terminals", (m) => { m.terminals = []; }, /terminals: must be a non-empty array/],
  ["a bad host name", (m) => { m.terminals[1].host = "Host A"; }, /terminals\[1\].host: must be a namespace name/],
  ["a host name too long for a veth", (m) => { m.terminals[1].host = "averylonghostname"; }, /terminals\[1\].host: must be a namespace name/],
  ["a welcome that is not a list of lines", (m) => { m.terminals[0].welcome = "hello"; }, /terminals\[0\].welcome: must be a list of 1 to 8 lines/],
  ["too many welcome lines", (m) => { m.terminals[0].welcome = Array(9).fill("a line"); }, /terminals\[0\].welcome: must be a list of 1 to 8 lines/],
  ["a welcome line with a control character", (m) => { m.terminals[0].welcome[1] = "red \x1b[31mtext"; }, /terminals\[0\].welcome\[1\]: must be plain text of 1 to 200 characters/],
  ["a welcome line too long", (m) => { m.terminals[0].welcome[0] = "x".repeat(201); }, /terminals\[0\].welcome\[0\]: must be plain text of 1 to 200 characters/],
  ["no tasks", (m) => { m.tasks = []; }, /tasks: must be a non-empty array/],
  ["a task id that is not two digits", (m) => { m.tasks[0].id = "1"; }, /tasks\[0\].id: must be two digits/],
  ["a duplicate task id", (m) => { m.tasks[1].id = "01"; }, /tasks\[1\].id: duplicate id 01/],
  ["a check that is not a boolean", (m) => { m.tasks[0].check = "yes"; }, /tasks\[0\].check: must be true or false/],
  ["a goal that is not a string", (m) => { m.tasks[0].goal = 3; }, /tasks\[0\].goal: must be one sentence of plain text/],
  ["an empty goal", (m) => { m.tasks[0].goal = ""; }, /tasks\[0\].goal: must be one sentence of plain text/],
  ["a goal too long", (m) => { m.tasks[0].goal = "x".repeat(161); }, /tasks\[0\].goal: must be one sentence of plain text/],
  ["a goal with Markdown", (m) => { m.tasks[0].goal = "Run `ls` first."; }, /tasks\[0\].goal: must be one sentence of plain text/],
  ["a goal with spaces around it", (m) => { m.tasks[0].goal = " Run it. "; }, /tasks\[0\].goal: must be one sentence of plain text/],
];

for (const [name, change, message] of cases) {
  test(`rejects ${name}`, () => {
    const m = valid();
    change(m);
    assert.throws(() => parseManifest(m), message);
  });
}

describe("the seed link of a lab with no page on seedsecuritylabs.org", () => {
  const dir = "https://github.com/seed-labs/seed-labs/tree/8b961448e7929ff175ded62d9b557a3dcb9c9510/category-network/DNS_in_a_Box";
  const withSeed = (seed: string) => {
    const m: any = valid();
    m.seed = seed;
    return m;
  };
  test("accepts a directory of seed-labs/seed-labs at the pinned commit", () => {
    assert.equal(parseManifest(withSeed(dir)).seed, dir);
  });
  for (const [name, url] of [
    ["another commit", dir.replace("8b961448e7929ff175ded62d9b557a3dcb9c9510", "0000000000000000000000000000000000000000")],
    ["another repository", dir.replace("seed-labs/seed-labs/", "seed-labs/other/")],
    ["another owner", dir.replace("github.com/seed-labs/", "github.com/someone/")],
    ["http", dir.replace("https:", "http:")],
    ["another host", dir.replace("github.com", "github.com.evil.example")],
    ["a .. segment", dir.replace("/category-network/DNS_in_a_Box", "/../../../x/y")],
    ["a . segment", dir + "/./x"],
    ["an encoded .. segment", dir.replace("/category-network/", "/%2e%2E/")],
    ["a trailing ..", dir + "/.."],
  ] as const) {
    test(`rejects ${name}`, () => {
      assert.throws(() => parseManifest(withSeed(url)), /seed: must be a https:\/\/seedsecuritylabs.org\/ URL/);
    });
  }
});

test("reports every problem at once", () => {
  const m: any = valid();
  m.id = "X";
  m.tasks = [];
  assert.throws(() => parseManifest(m), (e: Error) => /\bid:/.test(e.message) && /\btasks:/.test(e.message));
});

test("rejects a value that is not an object", () => {
  assert.throws(() => parseManifest([]), /lab.json: must be an object/);
});
