// Turns the failing-tests summary of `node --test --test-reporter=spec` logs into one GitHub error
// annotation per log. Annotations can be read without signing in to GitHub; a job's log cannot.
// Usage (in a CI step that runs on failure): node scripts/annotate-failures.ts out/vm-tests.log …
import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";

const esc = (s: string) => s.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");

for (const path of process.argv.slice(2)) {
  if (!existsSync(path)) continue;
  const log = readFileSync(path, "utf8").replace(/\x1b\[[0-9;]*m/g, "");
  const at = log.indexOf("failing tests:");
  const lines = at >= 0 ? log.slice(at).split("\n") : log.split("\n").filter((l) => l.includes("✖"));
  if (lines.length) console.log(`::error title=Failed tests (${basename(path)})::${esc(lines.slice(0, 200).join("\n"))}`);
}
