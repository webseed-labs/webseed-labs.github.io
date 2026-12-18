// The lab bundle: the part of a lab package the guest needs, as one JSON file
// (labs/<id>/bundle.json on the site), mounted read-only at /opt/seed/lab.
import type { FsTree } from "unkernel/node";
import type { Lab, LabFile } from "./load.ts";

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

/** Whether a lab file goes into the bundle (spec section 6). */
export function inBundle(path: string): boolean {
  return path === "lab.json" || path === "setup.sh" || /^(checks|lib|files)\//.test(path);
}

const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

function toBase64(data: Uint8Array): string {
  let s = "";
  for (let i = 0; i < data.length; i += 0x8000) s += String.fromCharCode(...data.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

function encode(data: Uint8Array): BundleFile {
  if (!data.includes(0)) {
    try {
      return { text: utf8.decode(data) };
    } catch {
      // Not UTF-8: base64 below.
    }
  }
  return { base64: toBase64(data) };
}

export function makeBundle(lab: Lab, prebuilt: LabFile[] = []): Bundle {
  const files: Record<string, BundleFile> = {};
  for (const f of lab.files) if (inBundle(f.path)) files[f.path] = encode(f.data);
  for (const f of prebuilt) files[`prebuilt/${f.path}`] = encode(f.data);
  const sorted: Record<string, BundleFile> = {};
  for (const key of Object.keys(files).sort()) sorted[key] = files[key];
  return { v: 1, id: lab.manifest.id, files: sorted };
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
