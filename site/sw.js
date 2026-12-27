// WebSeed's service worker (spec 8.8). It does three things:
//
// 1. Page loads get the headers that make a page cross-origin isolated, which
//    the lab machine needs for more than one CPU and GitHub Pages cannot send.
// 2. The disk is served in pieces. The site has no disk/seed-<id>.erofs, only
//    disk/seed-<id>/0, 1, ... (PIECE bytes each, the last shorter) and
//    disk/seed-<id>/index.json ({ size, piece }). The lab machine reads the
//    disk with Range requests for /disk/seed-<id>.erofs (and ?kwb=<n>, the
//    same file), and this answers them from the pieces, as a server answers
//    ranges of the whole file. A CDN edge node that does not hold a file
//    fetches all of it before it answers a range: 21 s for the 445 MB disk
//    (measured 2026-12-26), and 4 MiB of it for a piece.
// 3. /.sw answers VERSION, so a page can tell that this worker (not an older
//    one, or none) serves its requests, its kernel worker's too (isolation.ts).
//
// Nothing is cached here; the browser's HTTP cache keeps the pieces.
const VERSION = "2";
const DISK = /^\/disk\/(seed-[0-9a-f]{16})\.erofs$/;
/** Pieces fetched at once for a range across several (in order, as the body is read). */
const AHEAD = 4;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.mode === "navigate") return event.respondWith(isolate(request));
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/.sw") return event.respondWith(new Response(VERSION, { headers: { "cache-control": "no-store" } }));
  const disk = DISK.exec(url.pathname);
  if (disk && (request.method === "GET" || request.method === "HEAD")) event.respondWith(serveDisk(event, request, disk[1]));
});

async function isolate(request) {
  const response = await fetch(request);
  if (response.type === "opaqueredirect" || response.status === 0) return response;
  const headers = new Headers(response.headers);
  headers.set("Cross-Origin-Opener-Policy", "same-origin");
  headers.set("Cross-Origin-Embedder-Policy", "require-corp");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

/** Each disk's index, while this worker runs (a failed fetch is tried again next time). */
const indexes = new Map();

function diskIndex(id) {
  let p = indexes.get(id);
  if (!p) {
    p = fetch(`/disk/${id}/index.json`).then(async (r) => {
      if (!r.ok) throw new HttpError(r.status);
      const { size, piece } = await r.json();
      if (!(Number.isSafeInteger(size) && size > 0 && Number.isSafeInteger(piece) && piece > 0)) throw new HttpError(502);
      return { size, piece };
    });
    p.catch(() => indexes.delete(id));
    indexes.set(id, p);
  }
  return p;
}

class HttpError extends Error {
  constructor(status) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

/** The bytes a Range header asks for, [first, last], within size; undefined: the whole file; null: none it can serve (416). */
function byteRange(header, size) {
  if (header === null) return undefined;
  const m = /^bytes=(\d+)-(\d*)$/.exec(header.trim());
  if (!m) return null;
  const first = Number(m[1]);
  const last = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  return first <= last ? [first, last] : null;
}

async function serveDisk(event, request, id) {
  let index;
  try {
    index = await diskIndex(id);
  } catch (e) {
    if (e instanceof HttpError) return new Response(null, { status: e.status });
    throw e;
  }
  const { size, piece } = index;
  const range = byteRange(request.headers.get("range"), size);
  if (range === null) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
  const [first, last] = range ?? [0, size - 1];
  const headers = { "content-type": "application/octet-stream", "content-length": String(last - first + 1), "accept-ranges": "bytes" };
  if (range) headers["content-range"] = `bytes ${first}-${last}/${size}`;
  const status = range ? 206 : 200;
  if (request.method === "HEAD") return new Response(null, { status, headers });
  // The pieces' bodies, in order: AHEAD fetches at a time.
  const from = Math.floor(first / piece), to = Math.floor(last / piece);
  const part = (n) => fetchPiece(id, n, Math.max(first, n * piece) - n * piece, Math.min(last, n * piece + piece - 1) - n * piece, request.cache);
  const queue = [];
  let next = from;
  const fill = () => {
    while (next <= to && queue.length < AHEAD) {
      const p = part(next++);
      p.catch(() => {}); // a failure is met when its turn comes
      queue.push(p);
    }
  };
  /** Gives up the pieces asked for and not used. */
  const drop = () => {
    for (const p of queue) p.then((b) => b.cancel(), () => {});
  };
  fill();
  let body;
  try {
    body = await queue.shift();
  } catch (e) {
    drop();
    if (e instanceof HttpError) return new Response(null, { status: e.status });
    throw e;
  }
  if (from === to) return new Response(body, { status, headers });
  const { readable, writable } = new TransformStream();
  const copying = (async () => {
    try {
      for (;;) {
        await body.pipeTo(writable, { preventClose: true });
        fill();
        const p = queue.shift();
        if (!p) break;
        body = await p;
      }
      await writable.close();
    } catch (e) {
      drop();
      await writable.abort(e).catch(() => {});
    }
  })();
  event.waitUntil(copying);
  return new Response(readable, { status, headers });
}

/** Bytes first..last of piece n, as a body; HttpError if the server says no. */
async function fetchPiece(id, n, first, last, cache) {
  const init = { headers: { range: `bytes=${first}-${last}` }, cache };
  if (cache === "only-if-cached") init.mode = "same-origin";
  const r = await fetch(`/disk/${id}/${n}`, init);
  if (r.status === 206) {
    const m = /^bytes (\d+)-(\d+)\//.exec(r.headers.get("content-range") ?? "");
    if (m && Number(m[1]) === first && Number(m[2]) === last) return r.body;
  } else if (r.status === 200) {
    // A server or cache that sends the whole piece: the part asked for.
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.length > last) return new Blob([bytes.subarray(first, last + 1)]).stream();
  }
  r.body?.cancel().catch(() => {});
  throw new HttpError(r.ok ? 502 : r.status);
}
