// Splits test/vm's test files into N shards of about equal running time, for CI's parallel VM jobs.
// Every file lands in exactly one shard; a file the table does not know counts as DEFAULT_SECONDS.
// Usage: node scripts/vm-shard.ts N I   prints shard I (1 to N) as test/vm/… paths, one per line.
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const DIR = fileURLToPath(new URL("../test/vm/", import.meta.url));

/** Each file's running time in seconds, M3 Pro, the full VM suite run of 2026-12-24 (GitHub's runners take about 1.7 times as long). */
export const SECONDS: Record<string, number> = {
  "labs-smoke.test.ts": 628,
  "budgets.test.ts": 616,
  "lab-xss.test.ts": 551,
  "web-helpers.test.ts": 450,
  "lab-csrf.test.ts": 302,
  "lab-dns-rebinding.test.ts": 210,
  "lab-clickjacking.test.ts": 134,
  "lab-sql-injection.test.ts": 91,
  "lab-dns-local.test.ts": 81,
  "lab-sniffing-spoofing.test.ts": 63,
  "s5-compute.test.ts": 52,
  "lab-firewall.test.ts": 43,
  "lab-vpn.test.ts": 43,
  "lab-firewall-evasion.test.ts": 37,
  "lab-md5-collision.test.ts": 37,
  "lab-pki.test.ts": 33,
  "lab-vpn-tunnel.test.ts": 31,
  "lab-environment-variable-setuid.test.ts": 31,
  "lab-format-string.test.ts": 31,
  "lab-dns-in-a-box.test.ts": 25,
  "helpers.test.ts": 25,
  "lab-tls.test.ts": 24,
  "lab-arp-cache-poisoning.test.ts": 17,
  "s2-netns.test.ts": 16,
  "lab-shellcode.test.ts": 15,
  "disk.test.ts": 15,
  "lab-icmp-redirect.test.ts": 14,
  "export.test.ts": 14,
  "lab-hash-length-extension.test.ts": 11,
  "lab-buffer-overflow-arm64.test.ts": 8,
  "lab-tcp-attacks.test.ts": 7,
  "lab-secret-key-encryption.test.ts": 6,
  "lab-shellshock.test.ts": 5,
  "persistence.test.ts": 38,
  "pause.test.ts": 52,
  "lab-rsa.test.ts": 4,
  "lab-race-condition.test.ts": 3,
  "harness.test.ts": 3,
  "lab-random-number.test.ts": 2,
  "lab-padding-oracle.test.ts": 2,
  "lab-mitnick.test.ts": 2,
  "lab-runtime.test.ts": 1,
};

/** What a file the table does not know counts as: a lab's own test usually takes under a minute. */
const DEFAULT_SECONDS = 60;

/** test/vm's test files, sorted. */
export function vmTestFiles(): string[] {
  return readdirSync(DIR).filter((f) => f.endsWith(".test.ts")).sort();
}

/** Shard i (1 to n) of `files`: the longest file first, each to the shard with the least time so far (ties: the lowest shard). */
export function shard(files: string[], n: number, i: number): string[] {
  if (!Number.isInteger(n) || n < 1 || !Number.isInteger(i) || i < 1 || i > n) throw new Error(`bad shard ${i} of ${n}`);
  const time = (f: string) => SECONDS[f] ?? DEFAULT_SECONDS;
  const order = [...files].sort((a, b) => time(b) - time(a) || a.localeCompare(b));
  const load = new Array<number>(n).fill(0);
  const mine: string[] = [];
  for (const f of order) {
    const k = load.indexOf(Math.min(...load));
    load[k] += time(f);
    if (k === i - 1) mine.push(f);
  }
  return mine.sort();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [n, i] = process.argv.slice(2).map(Number);
  for (const f of shard(vmTestFiles(), n, i)) console.log(`test/vm/${f}`);
}
