import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { diskId, provisionStamp } from "../disk/id.ts";
import { diskPath } from "../src/paths.ts";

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
