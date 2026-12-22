import { test } from "node:test";
import assert from "node:assert/strict";
import type { ExecResult } from "unkernel/web";
import { buildArchive, type GuestExec } from "../site/client/archive.ts";

interface Call {
  file: string;
  args: string[];
  user?: string | number;
}

/** A machine that records every command; mktemp prints `made`, and staging fails for `failPath`. */
function machine(made: string, failPath?: string) {
  const calls: Call[] = [];
  const bytes = (s: string) => new TextEncoder().encode(s);
  const vm: GuestExec = {
    async exec(file, args, opts) {
      const a = [...(args ?? [])];
      calls.push({ file, args: a, user: opts.user });
      let out = "";
      let code = 0;
      if (file === "mktemp") out = `${made}\n`;
      else if (file === "bash" && a[2] === "export.sh") out = "archive";
      else if (file === "bash" && failPath && a[3]?.endsWith(failPath)) code = 1;
      return { stdout: bytes(out), stderr: bytes(""), exitCode: code, signal: null } satisfies ExecResult<Uint8Array>;
    },
  };
  return { vm, calls };
}

const FILES = [
  { path: "transcripts/01-seed@vm.txt", data: "hi\n" },
  { path: "meta.json", data: "{}\n" },
];

test("Export stages the page's files in a new directory that one root mktemp made, and nowhere else", async () => {
  for (const made of ["/tmp/webseed-export.Ab3dE6gH9j", "/tmp/webseed-export.zZ0yY1xX2w"]) {
    const { vm, calls } = machine(made);
    assert.equal(new TextDecoder().decode(await buildArchive(vm, FILES, "SCRIPT")), "archive");
    // First, as root: mktemp -d, so the directory did not exist before and only root may enter it.
    assert.deepEqual(calls[0], { file: "mktemp", args: ["-d", "/tmp/webseed-export.XXXXXXXXXX"], user: "root" });
    // Every later command works in that directory only: no rm, mkdir or write of a fixed path first.
    const rest = calls.slice(1);
    assert.deepEqual(rest.map((c) => c.file), ["bash", "bash", "bash"]);
    assert.deepEqual(rest.slice(0, 2).map((c) => c.args[3]), FILES.map((f) => `${made}/${f.path}`));
    assert.deepEqual(rest[2].args.slice(2), ["export.sh", made]);
    for (const c of calls) assert.equal(c.user, "root");
  }
});

test("Export stops before writing anything if mktemp does not print a new staging directory", async () => {
  for (const made of ["", "/tmp/webseed-export", "/tmp/webseed-export.short", "/tmp/webseed-export.Ab3dE6gH9j/../x", "/root/x"]) {
    const { vm, calls } = machine(made);
    await assert.rejects(buildArchive(vm, FILES, "SCRIPT"), /could not make the staging directory/, made);
    assert.equal(calls.length, 1, made);
  }
});

test("Export removes its staging directory if a page file cannot be staged", async () => {
  const made = "/tmp/webseed-export.Ab3dE6gH9j";
  const { vm, calls } = machine(made, "meta.json");
  await assert.rejects(buildArchive(vm, FILES, "SCRIPT"), /could not stage meta\.json/);
  assert.deepEqual(calls.at(-1), { file: "rm", args: ["-rf", made], user: "root" });
});
