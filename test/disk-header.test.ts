import { test } from "node:test";
import assert from "node:assert/strict";
import { readDistroHeader } from "unkernel/node";
import { distroHeader, HEADER_BYTES } from "../disk/header.ts";

test("the distro header disk/build.ts writes is the one unkernel reads", () => {
  const size = 400 * 1024 * 1024;
  const head = new Uint8Array(65536);
  head.set(distroHeader({ size, prefetch: 30_000_000, distro: "seed", image: "seed-0123456789ab" }));
  assert.equal(HEADER_BYTES, 136);
  assert.deepEqual(readDistroHeader(head, size), { size, prefetch: 30_000_000, background: 0, distro: "seed", image: "seed-0123456789ab" });
  // A header for an image of another size is not this image's.
  assert.equal(readDistroHeader(head, size + 4096), null);
});

test("a header that cannot be right is refused", () => {
  assert.throws(() => distroHeader({ size: 4096, prefetch: 8192, distro: "seed", image: "x" }), /past the image's end/);
  assert.throws(() => distroHeader({ size: 4096, prefetch: -1, distro: "seed", image: "x" }), /prefetch is -1/);
  assert.throws(() => distroHeader({ size: 4096, prefetch: 0, distro: "d".repeat(33), image: "x" }), /longer than the header's 32 bytes/);
});
