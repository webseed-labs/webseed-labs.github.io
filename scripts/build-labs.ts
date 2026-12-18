// Builds every lab's prebuilt programs (build.sh) into out/prebuilt/<id>/,
// inside unkernel. Usage: node scripts/build-labs.ts [--force] [id...]
import { loadLabs } from "../src/lab/load.ts";
import { buildPrebuilt } from "../src/vm/lab.ts";

const args = process.argv.slice(2);
const force = args.includes("--force");
const ids = args.filter((a) => !a.startsWith("--"));
for (const lab of await loadLabs()) {
  if (ids.length > 0 && !ids.includes(lab.manifest.id)) continue;
  const t0 = performance.now();
  const result = await buildPrebuilt(lab, { force });
  console.log(`${lab.manifest.id}: ${result} (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
}
