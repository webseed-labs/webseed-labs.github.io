// Measurements from the VM tests (budgets and spikes), kept in out/measurements/.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { OUT } from "./paths.ts";

export const MEASUREMENTS_DIR = join(OUT, "measurements");

/** Merges `data` (with the time) into out/measurements/<name>.json under `key`. */
export function record(name: string, key: string, data: object): void {
  mkdirSync(MEASUREMENTS_DIR, { recursive: true });
  const file = join(MEASUREMENTS_DIR, `${name}.json`);
  let all: Record<string, unknown> = {};
  if (existsSync(file)) {
    try {
      const parsed = JSON.parse(readFileSync(file, "utf8"));
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) all = parsed;
      else throw new Error("not a JSON object");
    } catch {
      console.warn(`measure: ${file} is not valid JSON; starting from {}`);
    }
  }
  all[key] = { ...data, at: new Date().toISOString() };
  // Write to a temp file in the same directory, then rename over the target, so a crash never leaves a truncated file.
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(all, null, 2)}\n`);
  renameSync(tmp, file);
}
