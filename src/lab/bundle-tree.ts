// The lab bundle as the guest sees it: the Bundle format and its conversion
// to a file tree for createKernel's `mounts`. No Node imports, so the page
// (site/client) uses it too.
import type { FsTree } from "unkernel/web";

export interface BundleFile {
  text?: string;
  base64?: string;
}

export interface Bundle {
  v: 1;
  id: string;
  /** Paths relative to /opt/seed/lab, sorted. */
  files: Record<string, BundleFile>;
}

function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** The bundle as a file tree for createKernel's `mounts`. */
export function bundleToTree(bundle: Bundle): FsTree {
  if (bundle.v !== 1) throw new Error(`bundle ${bundle.id}: unknown version ${bundle.v}`);
  const root: FsTree = {};
  for (const [path, file] of Object.entries(bundle.files)) {
    const parts = path.split("/");
    // "__proto__" cannot be stored as a key: assigning it sets the prototype.
    if (parts.some((p) => p === "" || p === "." || p === ".." || p === "__proto__")) {
      throw new Error(`bundle ${bundle.id}: bad path ${path}`);
    }
    if (file.text === undefined && file.base64 === undefined) {
      throw new Error(`bundle ${bundle.id}: ${path} has neither text nor base64`);
    }
    let dir = root;
    for (const part of parts.slice(0, -1)) {
      // Own properties only: inherited names such as "constructor" are absent.
      if (!Object.hasOwn(dir, part)) dir[part] = {};
      const next = dir[part];
      if (typeof next === "string" || typeof next === "function" || next instanceof Uint8Array) {
        throw new Error(`bundle ${bundle.id}: ${path} is under a file`);
      }
      dir = next;
    }
    const name = parts[parts.length - 1];
    if (Object.hasOwn(dir, name)) throw new Error(`bundle ${bundle.id}: ${path} is under a file or given twice`);
    dir[name] = file.text ?? fromBase64(file.base64 ?? "");
  }
  return root;
}
