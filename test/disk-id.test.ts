import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { diskId, provisionStamp } from "../disk/id.ts";
import { ROOT, diskPath } from "../src/paths.ts";

test("the disk id names the build's inputs", () => {
  assert.match(diskId(), /^seed-[0-9a-f]{12}$/);
  assert.equal(diskId(), diskId());
  assert.match(provisionStamp(), /^[0-9a-f]{64}$/);
  assert.notEqual(diskId().slice(5), provisionStamp().slice(0, 12), "packing is part of the id, not of the provisioning stamp");
});

const meta = join(dirname(diskPath()), "disk.json");
test("it matches the id of the disk built from these inputs", { skip: !existsSync(meta) && "no local disk" }, () => {
  assert.equal(diskId(), JSON.parse(readFileSync(meta, "utf8")).id);
});

// Boot 1 (provision.sh) reruns only when its own inputs change; WebSeed's helpers
// (disk/rootfs) are installed by the pack boot, so they name the disk but not boot 1.
// These tests change a copy of disk/ in a temporary directory, never the repository's.
function withDiskCopy(f: (dir: string) => void) {
  const dir = mkdtempSync(join(tmpdir(), "disk-id-"));
  try {
    cpSync(join(ROOT, "disk"), dir, { recursive: true });
    f(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("a copy of disk/ has the id of disk/", () => {
  withDiskCopy((dir) => {
    assert.equal(diskId(dir), diskId());
    assert.equal(provisionStamp(dir), provisionStamp());
  });
});

test("a helper changes the disk id but not the provisioning stamp", () => {
  withDiskCopy((dir) => {
    const before = { id: diskId(dir), provision: provisionStamp(dir) };
    writeFileSync(join(dir, "rootfs", "usr", "local", "lib", "seed", "disk-id-test.tmp"), "# a temporary file of test/disk-id.test.ts\n");
    assert.notEqual(diskId(dir), before.id);
    assert.equal(provisionStamp(dir), before.provision);
  });
});

for (const name of ["images.sh", "images.json", "elgg/php84.diff"]) {
  test(`${name} changes both the disk id and the provisioning stamp`, () => {
    withDiskCopy((dir) => {
      const before = { id: diskId(dir), provision: provisionStamp(dir) };
      const file = join(dir, name);
      writeFileSync(file, Buffer.concat([readFileSync(file), Buffer.from("\n")]));
      assert.notEqual(diskId(dir), before.id);
      assert.notEqual(provisionStamp(dir), before.provision);
    });
  });
}

// Boot 2's own inputs: how the image is packed and laid out.
for (const name of ["pack.sh", "erofs-utils.sh", "erofs-utils.patch", "sources.json", "order/boot.txt", "order/web.txt", "order/labs.txt", "header.ts", "build.ts"]) {
  test(`${name} changes the disk id but not the provisioning stamp`, () => {
    withDiskCopy((dir) => {
      const before = { id: diskId(dir), provision: provisionStamp(dir) };
      const file = join(dir, name);
      writeFileSync(file, Buffer.concat([readFileSync(file), Buffer.from("\n")]));
      assert.notEqual(diskId(dir), before.id);
      assert.equal(provisionStamp(dir), before.provision);
    });
  });
}
