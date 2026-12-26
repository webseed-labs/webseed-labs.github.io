// The lab page's configuration (spec 4): written into the page by
// site/build.ts and read by the client.
import type { Category, LabManifest, Terminal } from "../../src/lab/manifest.ts";

export interface PageConfig {
  id: string;
  title: string;
  category: Category;
  vm: LabManifest["vm"];
  terminals: Terminal[];
  /** Ids of the tasks that have a Check. */
  checks: string[];
  /** URL of the lab's bundle (bundle-<hash>.json). */
  bundle: string;
  /** The disk, named by its sha256. */
  disk: { url: string; sha256: string };
  /** URL of the terminal's wasm. */
  termWasm: string;
  /** Identifies this build of the site (Export's meta.json). */
  build: string;
  /** URL of wland's wasm (wland-<hash>.wasm), for labs with vm.browser only. */
  wlandWasm?: string;
  /** URL of the lab's hints and answers (help-<hash>.json), for labs with help only. */
  help?: string;
  /** URL of a translated page's Check messages (checks-<hash>.json): each English one beside its translation (src/lab/locale.ts). */
  checkText?: string;
}

export const CONFIG_ID = "webseed-config";

/** The page's configuration, from its <script type="application/json" id="webseed-config">. */
export function readConfig(doc: Document): PageConfig {
  const text = doc.getElementById(CONFIG_ID)?.textContent;
  if (!text) throw new Error("this page has no WebSeed configuration");
  return JSON.parse(text) as PageConfig;
}

/** JSON that is safe inside a <script> element: "<" is escaped, so "</script>" cannot end it. */
export function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
