// A static file server that behaves like GitHub Pages, for the Chrome tests and
// for maintainers. It answers Range requests and sends ETag and 304, with
// `Cache-Control: max-age=600` and no COOP/COEP headers; the service worker
// adds those. It counts the body bytes it sends, for the budget tests.
// Usage: node site/serve.ts DIR [PORT]
import { createReadStream, realpathSync, statSync, type Stats } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join, resolve, sep } from "node:path";
import { pipeline } from "node:stream";

export interface SiteServer {
  /** http://127.0.0.1:PORT, with no trailing slash. */
  url: string;
  /** Body bytes sent since the start or the last resetBytes(). */
  readonly bytes: number;
  /** Paths asked for since the start or the last resetBytes(), in order. */
  readonly paths: readonly string[];
  resetBytes(): void;
  close(): Promise<void>;
}

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
  ".svg": "image/svg+xml",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

function typeOf(file: string): string {
  const ext = extname(file);
  return TYPES[ext] ?? (ext === "" ? "text/plain; charset=utf-8" : "application/octet-stream");
}

/** The byte range a Range header asks for, inclusive; "bad" when it cannot be met; null for the whole file. */
export function parseRange(header: string | undefined, size: number): [number, number] | "bad" | null {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  // Several ranges, or a malformed header: send the whole file, as HTTP allows.
  if (!m || (m[1] === "" && m[2] === "")) return null;
  if (m[1] === "") {
    const n = Number(m[2]);
    return n === 0 || size === 0 ? "bad" : [Math.max(0, size - n), size - 1];
  }
  const start = Number(m[1]);
  const end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  return start >= size || start > end ? "bad" : [start, end];
}

function statOrNull(file: string): Stats | null {
  try {
    return statSync(file);
  } catch {
    return null;
  }
}

function inside(root: string, file: string): boolean {
  try {
    return realpathSync(file).startsWith(root + sep);
  } catch {
    return false;
  }
}

function handle(root: string, req: IncomingMessage, res: ServerResponse, sent: (n: number) => void, asked: (p: string) => void): void {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  let url: URL;
  let path: string;
  try {
    // A target such as "//" is not a valid URL; new URL throws on it.
    url = new URL(req.url ?? "/", "http://localhost");
    path = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  asked(path);
  // new URL() has already collapsed "." and ".." segments (also %2e%2e), so the
  // ".." test is defence in depth only. The realpath check in inside() below is
  // the real guard: it stops symlinks that lead out of the root.
  if (path.includes("\0") || path.split("/").includes("..")) {
    res.writeHead(400).end();
    return;
  }
  let file = join(root, path);
  let stat = statOrNull(file);
  if (stat?.isDirectory()) {
    if (!path.endsWith("/")) {
      // One leading slash only: "//labs/" would be a protocol-relative URL.
      res.writeHead(301, { Location: `/${url.pathname.replace(/^\/+/, "")}/${url.search}` }).end();
      return;
    }
    file = join(file, "index.html");
    stat = statOrNull(file);
  }
  if (!stat?.isFile() || !inside(root, file)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found\n");
    return;
  }
  const etag = `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
  const headers: Record<string, string | number> = {
    "Content-Type": typeOf(file),
    "Cache-Control": "max-age=600",
    ETag: etag,
    "Last-Modified": stat.mtime.toUTCString(),
    "Accept-Ranges": "bytes",
    "Access-Control-Allow-Origin": "*",
  };
  if (req.headers["if-none-match"] === etag) {
    res.writeHead(304, headers).end();
    return;
  }
  const range = parseRange(req.headers.range, stat.size);
  if (range === "bad") {
    res.writeHead(416, { ...headers, "Content-Range": `bytes */${stat.size}` }).end();
    return;
  }
  const [start, end] = range ?? [0, stat.size - 1];
  const length = stat.size === 0 ? 0 : end - start + 1;
  if (range) headers["Content-Range"] = `bytes ${start}-${end}/${stat.size}`;
  res.writeHead(range ? 206 : 200, { ...headers, "Content-Length": length });
  if (req.method === "HEAD" || length === 0) {
    res.end();
    return;
  }
  // pipeline destroys the file stream when the client aborts (and res when the
  // file fails). The bytes are counted as read, so an abort can over-count.
  const body = createReadStream(file, { start, end }).on("data", (chunk) => sent(chunk.length));
  pipeline(body, res, () => {});
}

/** Serves `root` on 127.0.0.1 (port 0: any free port). */
export function serveSite(root: string, port = 0): Promise<SiteServer> {
  const realRoot = realpathSync(resolve(root));
  let bytes = 0;
  let paths: string[] = [];
  const server = createServer((req, res) =>
    handle(realRoot, req, res, (n) => { bytes += n; }, (p) => { paths.push(p); }),
  );
  return new Promise((resolveServer, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      const { port: actual } = server.address() as AddressInfo;
      resolveServer({
        url: `http://127.0.0.1:${actual}`,
        get bytes() {
          return bytes;
        },
        get paths() {
          return paths;
        },
        resetBytes() {
          bytes = 0;
          paths = [];
        },
        close: () =>
          new Promise<void>((done) => {
            server.closeAllConnections();
            server.close(() => done());
          }),
      });
    });
  });
}

if (import.meta.main) {
  const [dir = "out/site", port = "8080"] = process.argv.slice(2);
  const s = await serveSite(dir, Number(port));
  console.log(`Serving ${dir} at ${s.url}/ (Ctrl-C to stop)`);
}
