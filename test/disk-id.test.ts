import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
const DISK = join(ROOT, "disk");

test("a helper changes the disk id but not the provisioning stamp", () => {
  const before = { id: diskId(), provision: provisionStamp() };
  const extra = join(DISK, "rootfs", "usr", "local", "lib", "seed", "disk-id-test.tmp");
  writeFileSync(extra, "# a temporary file of test/disk-id.test.ts\n");
  try {
    assert.notEqual(diskId(), before.id);
    assert.equal(provisionStamp(), before.provision);
  } finally {
    rmSync(extra, { force: true });
  }
  assert.equal(diskId(), before.id);
});

for (const name of ["images.sh", "images.json", "elgg/php84.diff"]) {
  test(`${name} changes both the disk id and the provisioning stamp`, () => {
    const before = { id: diskId(), provision: provisionStamp() };
    const file = join(DISK, name);
    const original = readFileSync(file);
    writeFileSync(file, Buffer.concat([original, Buffer.from("\n")]));
    try {
      assert.notEqual(diskId(), before.id);
      assert.notEqual(provisionStamp(), before.provision);
    } finally {
      writeFileSync(file, original);
    }
    assert.equal(provisionStamp(), before.provision);
  });
}
