// Copies each lab's measured first-visit download into site/measured.json,
// which the home page shows (spec 8.1). It reads the deployed site's
// measurements (out/measurements/browser-remote.json) when they exist, else the
// local ones (browser.json). Usage: node scripts/update-measured.ts
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { MEASUREMENTS_DIR } from "../src/measure.ts";
import { ROOT } from "../src/paths.ts";

interface Row {
  first?: { bytes?: unknown };
  at?: unknown;
}

const source = ["browser-remote", "browser"].map((n) => join(MEASUREMENTS_DIR, `${n}.json`)).find((f) => existsSync(f));
if (!source) throw new Error(`no browser measurements in ${MEASUREMENTS_DIR}: run test/web/budgets.test.ts first`);
const rows = JSON.parse(readFileSync(source, "utf8")) as Record<string, Row>;
const out: Record<string, { bytes: number; date: string }> = {};
for (const id of Object.keys(rows).sort()) {
  const { first, at } = rows[id];
  if (typeof first?.bytes === "number" && typeof at === "string") out[id] = { bytes: first.bytes, date: at.slice(0, 10) };
}
writeFileSync(join(ROOT, "site", "measured.json"), `${JSON.stringify(out, null, 2)}\n`);
console.log(`site/measured.json: ${Object.keys(out).length} labs, from ${relative(ROOT, source)}`);
