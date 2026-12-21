import { test } from "node:test";
import assert from "node:assert/strict";
import type { PageConfig } from "../site/client/config.ts";
import { LAB_MOUNT, dataDiskName, kernelOptions } from "../site/client/machine.ts";

const config: PageConfig = {
  id: "tcp-attacks",
  title: "TCP Attacks",
  category: "network",
  vm: { memoryMiB: 1024, cpus: 2, browser: false },
  terminals: [{ label: "seed@VM" }],
  checks: [],
  bundle: "/labs/tcp-attacks/bundle-1.json",
  disk: { url: "/disk/seed-0123456789abcdef.erofs", sha256: "ab".repeat(32) },
  termWasm: "/vendor/wterm-0.6.1/wterm.wasm",
  build: "b",
};
const noop = () => {};
const base = { config, origin: "https://webseed-labs.github.io", tree: {}, onProgress: noop, onDiskError: noop, log: noop };

test("the machine runs in a worker with the lab's memory, the disk by absolute URL, and the bundle read-only", () => {
  const o = kernelOptions({ ...base, isolated: true, dataDisk: true });
  assert.equal(o.worker, true);
  assert.equal(o.cpus, 2);
  assert.equal(o.memoryMiB, 1024);
  assert.deepEqual(o.distro, {
    kind: "http",
    url: "https://webseed-labs.github.io/disk/seed-0123456789abcdef.erofs",
    chunkSize: 65536,
    ignoreValidator: true,
    sha256: "ab".repeat(32),
  });
  assert.deepEqual(o.disks, [{ kind: "data", template: "bundled", backend: "opfs", name: "seed-tcp-attacks" }]);
  assert.deepEqual(o.mounts, { [LAB_MOUNT]: { fs: {}, readOnly: true } });
  assert.equal(o.net, undefined, "no network");
});

test("without isolation it asks for one CPU; without a data disk it has no disks", () => {
  const o = kernelOptions({ ...base, isolated: false, dataDisk: false });
  assert.equal(o.cpus, 1);
  assert.deepEqual(o.disks, []);
  assert.equal(dataDiskName("x"), "seed-x");
});

test("a browser lab gets the shared memory Firefox's window is drawn into, and no GL", () => {
  const browser: PageConfig = { ...config, id: "browser", category: "web", vm: { memoryMiB: 2048, cpus: 2, browser: true } };
  const o = kernelOptions({ ...base, config: browser, isolated: true, dataDisk: true });
  assert.equal(o.shm, true);
  // Firefox draws in software (Plan 4 decision 2) and starts through the guest's wland launcher (decision 3).
  for (const k of ["gl", "gpu", "kernel", "cmdline"]) assert.equal(k in o, false, `no ${k}`);
  assert.equal("shm" in kernelOptions({ ...base, isolated: true, dataDisk: true }), false, "other labs get no shared memory");
});
