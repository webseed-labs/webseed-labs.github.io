// Measurements from the VM tests (budgets and spikes), kept in out/measurements/.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { OUT } from "./paths.ts";

export const MEASUREMENTS_DIR = join(OUT, "measurements");

/** Merges `data` (with the time) into out/measurements/<name>.json under `key`. */
export function record(name: string, key: string, data: object): void {
  mkdirSync(MEASUREMENTS_DIR, { recursive: true });
  const file = join(MEASUREMENTS_DIR, `${name}.json`);
  const all = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  all[key] = { ...data, at: new Date().toISOString() };
  writeFileSync(file, `${JSON.stringify(all, null, 2)}\n`);
}
