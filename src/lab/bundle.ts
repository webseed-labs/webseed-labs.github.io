// The lab bundle: the part of a lab package the guest needs, as one JSON file
// (labs/<id>/bundle.json on the site), mounted read-only at /opt/seed/lab.
import type { Lab, LabFile } from "./load.ts";
import type { Bundle, BundleFile } from "./bundle-tree.ts";
export { bundleToTree, type Bundle, type BundleFile } from "./bundle-tree.ts";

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
