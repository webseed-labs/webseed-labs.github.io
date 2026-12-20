import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { saveDataDisk } from "../../src/lab/persist.ts";
import { bootVm, debianImage, newDataDisk, run, sh, stream } from "../../src/vm/boot.ts";

describe("the VM harness, on unkernel's Debian", { timeout: 600_000 }, () => {
  let distro: string;
  before(async () => {
    distro = await debianImage();
  });

  test("boots, runs programs as root and as a user, and times out runs", async () => {
    const m = await bootVm({ distro });
    try {
      assert.ok(m.promptMs > 0 && m.bytesReadAtPrompt > 0);
      assert.equal((await sh(m.vm, "uname -m")).trim(), "aarch64");
      assert.equal((await sh(m.vm, "id -un")).trim(), "root");
      assert.equal((await sh(m.vm, "id -un", { user: "user" })).trim(), "user");
      assert.equal((await run(m.vm, "echo out; echo err >&2; exit 3")).exitCode, 3);
      assert.equal(await sh(m.vm, "cat", { input: "piped" }), "piped");
      await assert.rejects(run(m.vm, "sleep 30", { timeoutMs: 1000 }));
      await assert.rejects(sh(m.vm, "exit 1"), /exit 1: exit 1/);
      assert.equal(await stream(m.vm, "bash", ["-c", "echo streamed; exit 4"]), 4);
    } finally {
      await m.stop();
    }
  });

  test("mounts host trees, and keeps data-disk changes across boots", async () => {
    const dir = await mkdtemp(join(tmpdir(), "webseed-harness-"));
    const data = join(dir, "data.img");
    try {
      await newDataDisk(data);
      let m = await bootVm({ distro, dataDisk: data, mounts: { "/opt/t": { fs: { "a.txt": "hello" }, readOnly: true } } });
      try {
        assert.equal(await sh(m.vm, "cat /opt/t/a.txt"), "hello");
        await sh(m.vm, "echo kept > /root/marker");
        assert.equal(await saveDataDisk(m.vm), true);
      } finally {
        await m.stop();
      }
      m = await bootVm({ distro, dataDisk: data });
      try {
        assert.equal((await sh(m.vm, "cat /root/marker")).trim(), "kept");
      } finally {
        await m.stop();
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("appends to the kernel command line", async () => {
    const m = await bootVm({ distro, cmdline: "webseed.test=1" });
    try {
      assert.match(await sh(m.vm, "cat /proc/cmdline"), /webseed\.test=1/);
    } finally {
      await m.stop();
    }
  });
});
