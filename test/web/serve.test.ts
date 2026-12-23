import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseRange, serveSite, type SiteServer } from "../../site/serve.ts";

let dir: string;
let server: SiteServer;
before(async () => {
  dir = mkdtempSync(join(tmpdir(), "webseed-serve-"));
  mkdirSync(join(dir, "site", "labs", "x"), { recursive: true });
  writeFileSync(join(dir, "site", "index.html"), "<p>home</p>");
  writeFileSync(join(dir, "site", "labs", "x", "index.html"), "<p>lab</p>");
  writeFileSync(join(dir, "site", "data.bin"), Buffer.from(Array.from({ length: 100 }, (_, i) => i)));
  writeFileSync(join(dir, "site", "mark.svg"), "<svg xmlns=\"http://www.w3.org/2000/svg\"/>");
  writeFileSync(join(dir, "secret.txt"), "SECRET");
  symlinkSync(join(dir, "secret.txt"), join(dir, "site", "link.txt"));
  symlinkSync(dir, join(dir, "site", "linkdir"));
  server = await serveSite(join(dir, "site"));
});
after(async () => {
  await server.close();
  rmSync(dir, { recursive: true, force: true });
});

/** A raw request: the path reaches the server exactly as written (a URL string would be normalised first). */
function get(path: string, headers: Record<string, string> = {}, method = "GET"): Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: Buffer }> {
  return new Promise((done, fail) => {
    const req = request({ hostname: "127.0.0.1", port: Number(new URL(server.url).port), path, method, headers }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => done({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on("error", fail);
    req.end();
  });
}

test("parseRange", () => {
  assert.deepEqual(parseRange("bytes=0-9", 100), [0, 9]);
  assert.deepEqual(parseRange("bytes=90-", 100), [90, 99]);
  assert.deepEqual(parseRange("bytes=-10", 100), [90, 99]);
  assert.deepEqual(parseRange("bytes=95-200", 100), [95, 99]);
  assert.equal(parseRange("bytes=100-", 100), "bad");
  assert.equal(parseRange("bytes=0-1,5-6", 100), null);
  assert.equal(parseRange(undefined, 100), null);
});

test("serves files with Pages-like headers, and no isolation headers", async () => {
  const r = await get("/");
  assert.equal(r.status, 200);
  assert.equal(r.body.toString(), "<p>home</p>");
  assert.equal(r.headers["content-type"], "text/html; charset=utf-8");
  assert.equal(r.headers["cache-control"], "max-age=600");
  assert.ok(r.headers.etag);
  assert.equal(r.headers["cross-origin-opener-policy"], undefined);
  assert.equal(r.headers["cross-origin-embedder-policy"], undefined);
});

test("serves SVG as an image, as GitHub Pages does", async () => {
  const r = await get("/mark.svg");
  assert.equal(r.status, 200);
  assert.equal(r.headers["content-type"], "image/svg+xml");
});

test("answers range requests", async () => {
  const r = await get("/data.bin", { Range: "bytes=10-19" });
  assert.equal(r.status, 206);
  assert.equal(r.headers["content-range"], "bytes 10-19/100");
  assert.deepEqual([...r.body], [10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
  assert.equal((await get("/data.bin", { Range: "bytes=200-" })).status, 416);
});

test("answers a matching ETag with 304", async () => {
  const first = await get("/data.bin");
  const again = await get("/data.bin", { "If-None-Match": String(first.headers.etag) });
  assert.equal(again.status, 304);
  assert.equal(again.body.length, 0);
});

test("redirects a directory to its slash, and 404s what is missing", async () => {
  const r = await get("/labs/x");
  assert.equal(r.status, 301);
  assert.equal(r.headers.location, "/labs/x/");
  assert.equal((await get("/labs/x/")).body.toString(), "<p>lab</p>");
  assert.equal((await get("/nothing.html")).status, 404);
});

// The URL parser collapses "/../" and "%2e%2e" before the server's own ".." test,
// so these cases prove the end result; the symlink test below reaches the
// realpath guard.
test("never serves anything outside its directory", async () => {
  for (const path of ["/../secret.txt", "/%2e%2e/secret.txt", "/labs/%2e%2e/%2e%2e/secret.txt"]) {
    const r = await get(path);
    assert.ok(r.status === 400 || r.status === 404, `${path}: ${r.status}`);
    assert.doesNotMatch(r.body.toString(), /SECRET/);
  }
});

test("does not follow a symlink out of its directory", async () => {
  for (const path of ["/link.txt", "/linkdir/secret.txt"]) {
    const r = await get(path);
    assert.equal(r.status, 404, path);
    assert.doesNotMatch(r.body.toString(), /SECRET/);
  }
});

test("answers 400 to a target that is not a URL, and keeps serving", async () => {
  for (const path of ["//", "///"]) assert.equal((await get(path)).status, 400, path);
  assert.equal((await get("/")).status, 200);
});

test("redirects with a single leading slash", async () => {
  const r = await get("/.//labs");
  assert.equal(r.status, 301);
  assert.equal(r.headers.location, "/labs/");
});

test("refuses other methods, and counts the bytes it sends", async () => {
  assert.equal((await get("/", {}, "POST")).status, 405);
  server.resetBytes();
  await get("/data.bin");
  await get("/data.bin", { Range: "bytes=0-9" });
  assert.equal(server.bytes, 110);
  assert.deepEqual(server.paths, ["/data.bin", "/data.bin"]);
});
