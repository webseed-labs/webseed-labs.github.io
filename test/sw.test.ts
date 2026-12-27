// site/sw.js, run in a node:vm context as a service worker: a fake `self`, and
// a fake server with a 35-byte disk in 10-byte pieces.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const SOURCE = readFileSync(new URL("../site/sw.js", import.meta.url), "utf8");
const ORIGIN = "https://webseed.test";
const ID = "seed-0123456789abcdef";
const DISK = Uint8Array.from({ length: 35 }, (_, i) => i * 7 + 1);
const PIECE = 10;

interface FakeEvent {
  request: { url: string; method: string; mode: string; cache: string; headers: Headers };
  respondWith(p: Response | Promise<Response>): void;
  waitUntil(p: Promise<unknown>): void;
}

interface Server {
  /** A status to answer a path with instead (once, if `once`). */
  fail?: (path: string) => number | undefined;
  /** Send whole pieces, whatever the Range header says. */
  ignoreRange?: boolean;
  /** Called when a piece's body is given up on. */
  onCancel?: (path: string) => void;
}

function worker(server: Server = {}) {
  let onFetch: ((e: FakeEvent) => void) | undefined;
  const fetched: string[] = [];
  const fakeFetch = async (input: string | { url: string }, init: { headers?: Record<string, string>; cache?: string } = {}): Promise<Response> => {
    const url = new URL(typeof input === "string" ? input : input.url, ORIGIN);
    const range = init.headers?.range;
    fetched.push([url.pathname, range, init.cache].filter(Boolean).join(" "));
    const status = server.fail?.(url.pathname);
    if (status) return new Response(null, { status });
    if (url.pathname === `/disk/${ID}/index.json`) return Response.json({ size: DISK.length, piece: PIECE });
    const m = /^\/disk\/seed-[0-9a-f]{16}\/(\d+)$/.exec(url.pathname);
    if (!m) return new Response("page", { headers: { "content-type": "text/html" } });
    const bytes = DISK.subarray(Number(m[1]) * PIECE, Number(m[1]) * PIECE + PIECE);
    if (bytes.length === 0) return new Response(null, { status: 404 });
    const r = /^bytes=(\d+)-(\d+)$/.exec(range ?? "");
    if (!r || server.ignoreRange) return new Response(bytes.slice());
    const a = Number(r[1]), b = Math.min(Number(r[2]), bytes.length - 1);
    if (server.onCancel) return new Response(new ReadableStream({ cancel: () => server.onCancel!(url.pathname) }), { status: 206, headers: { "content-range": `bytes ${a}-${b}/${bytes.length}` } });
    return new Response(bytes.slice(a, b + 1), { status: 206, headers: { "content-range": `bytes ${a}-${b}/${bytes.length}` } });
  };
  const self = {
    location: { origin: ORIGIN },
    clients: { claim: async () => {} },
    skipWaiting() {},
    addEventListener(type: string, fn: (e: FakeEvent) => void) {
      if (type === "fetch") onFetch = fn;
    },
  };
  vm.runInNewContext(SOURCE, { self, fetch: fakeFetch, Response, Headers, URL, TransformStream, Blob });
  /** The worker's answer, or undefined if it let the request through. */
  async function ask(path: string, o: { range?: string; method?: string; mode?: string; cache?: string; origin?: string } = {}) {
    let answer: Promise<Response> | undefined;
    const waits: Promise<unknown>[] = [];
    const headers = new Headers(o.range ? { range: o.range } : {});
    onFetch!({
      request: { url: (o.origin ?? ORIGIN) + path, method: o.method ?? "GET", mode: o.mode ?? "cors", cache: o.cache ?? "default", headers },
      respondWith: (p) => (answer = Promise.resolve(p)),
      waitUntil: (p) => void waits.push(p),
    });
    if (!answer) return undefined;
    const response = await answer;
    return { response, bytes: async () => new Uint8Array(await response.arrayBuffer()), settled: () => Promise.all(waits) };
  }
  return { ask, fetched };
}

const disk = `/disk/${ID}.erofs`;

test("a range within one piece is answered from that piece", async () => {
  const w = worker();
  const a = (await w.ask(disk, { range: "bytes=12-15" }))!;
  assert.equal(a.response.status, 206);
  assert.equal(a.response.headers.get("content-range"), "bytes 12-15/35");
  assert.equal(a.response.headers.get("content-length"), "4");
  assert.deepEqual(await a.bytes(), DISK.slice(12, 16));
  assert.deepEqual(w.fetched, [`/disk/${ID}/index.json`, `/disk/${ID}/1 bytes=2-5 default`]);
});

test("a range across pieces is their parts, in order", async () => {
  const w = worker();
  const a = (await w.ask(disk, { range: "bytes=5-33" }))!;
  assert.equal(a.response.status, 206);
  assert.equal(a.response.headers.get("content-range"), "bytes 5-33/35");
  assert.deepEqual(await a.bytes(), DISK.slice(5, 34));
  await a.settled();
  assert.deepEqual(w.fetched.slice(1), [`/disk/${ID}/0 bytes=5-9 default`, `/disk/${ID}/1 bytes=0-9 default`, `/disk/${ID}/2 bytes=0-9 default`, `/disk/${ID}/3 bytes=0-3 default`]);
});

test("?kwb= names the same file, an open range runs to its end, and no Range is the whole file", async () => {
  const w = worker();
  const kwb = (await w.ask(`${disk}?kwb=1`, { range: "bytes=10-19" }))!;
  assert.deepEqual(await kwb.bytes(), DISK.slice(10, 20));
  const open = (await w.ask(disk, { range: "bytes=30-" }))!;
  assert.equal(open.response.headers.get("content-range"), "bytes 30-34/35");
  assert.deepEqual(await open.bytes(), DISK.slice(30));
  const long = (await w.ask(disk, { range: "bytes=34-99" }))!;
  assert.equal(long.response.headers.get("content-range"), "bytes 34-34/35");
  assert.deepEqual(await long.bytes(), DISK.slice(34));
  const whole = (await w.ask(disk))!;
  assert.equal(whole.response.status, 200);
  assert.equal(whole.response.headers.get("content-range"), null);
  assert.equal(whole.response.headers.get("content-length"), "35");
  assert.deepEqual(await whole.bytes(), DISK);
  assert.equal(w.fetched.filter((f) => f.endsWith("index.json")).length, 1, "the index is fetched once");
});

test("a range it cannot serve is 416, with the size", async () => {
  const w = worker();
  for (const range of ["bytes=35-40", "bytes=9-3", "bytes=-5", "bytes=0-1,4-5", "items=0-1"]) {
    const a = (await w.ask(disk, { range }))!;
    assert.equal(a.response.status, 416, range);
    assert.equal(a.response.headers.get("content-range"), "bytes */35", range);
  }
});

test("a server that sends whole pieces still gives the bytes asked for", async () => {
  const w = worker({ ignoreRange: true });
  assert.deepEqual(await (await w.ask(disk, { range: "bytes=3-24" }))!.bytes(), DISK.slice(3, 25));
});

test("the request's cache mode goes to the pieces", async () => {
  const w = worker();
  // The SDK's first request: the size comes from its Content-Range.
  const opening = (await w.ask(disk, { range: "bytes=0-4", cache: "no-cache" }))!;
  assert.equal(opening.response.headers.get("content-range"), "bytes 0-4/35");
  await opening.bytes();
  await (await w.ask(disk, { range: "bytes=0-4", cache: "force-cache" }))!.bytes();
  assert.deepEqual(w.fetched.slice(1), [`/disk/${ID}/0 bytes=0-4 no-cache`, `/disk/${ID}/0 bytes=0-4 force-cache`]);
});

test("a missing index or piece fails the request with its status; the index is asked for again next time", async () => {
  let indexFails = true;
  const w = worker({ fail: (path) => (path.endsWith("index.json") && indexFails ? 503 : path.endsWith("/2") ? 404 : undefined) });
  assert.equal((await w.ask(disk, { range: "bytes=0-1" }))!.response.status, 503);
  indexFails = false;
  assert.deepEqual(await (await w.ask(disk, { range: "bytes=0-1" }))!.bytes(), DISK.slice(0, 2));
  assert.equal((await w.ask(disk, { range: "bytes=21-22" }))!.response.status, 404);
  // A later piece that fails ends the body with an error, not with short data.
  const across = (await w.ask(disk, { range: "bytes=15-25" }))!;
  assert.equal(across.response.status, 206);
  await assert.rejects(across.bytes());
});

test("/.sw says which worker this is; other requests pass through; pages get the isolation headers", async () => {
  const w = worker();
  assert.equal(await (await w.ask("/.sw"))!.response.text(), "2");
  assert.equal(await w.ask("/sw.js"), undefined);
  assert.equal(await w.ask("/disk/seed-0123456789abcdef/0"), undefined);
  assert.equal(await w.ask(disk, { origin: "https://elsewhere.test" }), undefined);
  assert.equal(await w.ask(disk, { method: "POST" }), undefined);
  const page = (await w.ask("/labs/xss/", { mode: "navigate" }))!;
  assert.equal(page.response.headers.get("cross-origin-opener-policy"), "same-origin");
  assert.equal(page.response.headers.get("cross-origin-embedder-policy"), "require-corp");
  assert.equal(await page.response.text(), "page");
});

test("when the first piece fails, the pieces already asked for after it are given up", async () => {
  const given: string[] = [];
  const w = worker({ fail: (p) => (p === `/disk/${ID}/0` ? 503 : undefined), onCancel: (p) => given.push(p) });
  const r = (await w.ask(disk, { range: "bytes=0-34" }))!;
  assert.equal(r.response.status, 503);
  await new Promise((done) => setImmediate(done));
  const asked = w.fetched.map((f) => f.split(" ")[0]).filter((p) => /\/[1-9]$/.test(p));
  assert.ok(asked.length > 0);
  assert.deepEqual(given.sort(), asked.sort());
});
