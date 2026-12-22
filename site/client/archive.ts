// Builds the Export archive in the guest (spec 8.6, R1). The page stages its
// own files in a new directory, then export.sh adds the student's work and
// packs it. No DOM here: test/vm/export.test.ts runs it under Node.
import type { ExecOptions, ExecResult } from "unkernel/web";
import { cleanText } from "../../src/lab/check.ts";

/**
 * The staging directory's name, before mktemp's random part. Each Export stages in a new directory
 * that one root command makes (mktemp -d: created only if it did not exist, mode 700), so seed cannot
 * have put a link at its path first.
 */
export const STAGE_PREFIX = "/tmp/webseed-export.";
const STAGE = new RegExp(`^${STAGE_PREFIX.replaceAll(".", "\\.")}[A-Za-z0-9]{10}$`);
const MAX_ARCHIVE_BUFFER = 64 * 1024 * 1024;
/** Relative paths whose segments start with a letter or digit: nothing can leave the stage. */
const SAFE_PATH = /^[a-z0-9][a-z0-9@._-]*(\/[a-z0-9][a-z0-9@._-]*)*$/;

/** What the archive needs of the machine: WorkerKernel and the Node KernelInstance fit it. */
export interface GuestExec {
  exec(file: string, args: readonly string[] | undefined, opts: ExecOptions & { encoding: "buffer" }): Promise<ExecResult<Uint8Array>>;
}

export interface PageFile {
  /** Relative to the archive's root. */
  path: string;
  data: string;
}

/** The archive would be over 50 MB. `detail` (from export.sh) names the largest files. */
export class ExportTooLarge extends Error {
  detail: string;
  constructor(detail: string) {
    super(detail);
    this.name = "ExportTooLarge";
    this.detail = detail;
  }
}

const text = (b: Uint8Array) => new TextDecoder().decode(b);

export async function buildArchive(vm: GuestExec, files: PageFile[], script: string): Promise<Uint8Array> {
  for (const f of files) if (!SAFE_PATH.test(f.path)) throw new Error(`bad export path: ${JSON.stringify(f.path)}`);
  const asRoot = { user: "root", encoding: "buffer" } as const;
  const made = await vm.exec("mktemp", ["-d", `${STAGE_PREFIX}XXXXXXXXXX`], asRoot);
  const stage = text(made.stdout).trim();
  if (made.exitCode !== 0 || !STAGE.test(stage)) throw new Error(`could not make the staging directory: ${cleanText(text(made.stderr))}`);
  for (const f of files) {
    const r = await vm.exec("bash", ["-c", 'mkdir -p "$(dirname "$1")" && cat > "$1"', "stage", `${stage}/${f.path}`], { ...asRoot, input: f.data });
    if (r.exitCode !== 0) {
      await vm.exec("rm", ["-rf", stage], asRoot);
      throw new Error(`could not stage ${f.path}: ${cleanText(text(r.stderr))}`);
    }
  }
  // export.sh removes the stage when it ends.
  const r = await vm.exec("bash", ["-c", script, "export.sh", stage], { ...asRoot, maxBuffer: MAX_ARCHIVE_BUFFER });
  if (r.exitCode === 0) return r.stdout;
  const err = cleanText(text(r.stderr)).trim();
  if (r.exitCode === 3) throw new ExportTooLarge(err);
  throw new Error(err || `export.sh exited with status ${r.exitCode}`);
}
