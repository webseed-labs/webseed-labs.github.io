// Builds the Export archive in the guest (spec 8.6, R1). The page stages its
// own files under STAGE, then export.sh adds the student's work and packs it.
// No DOM here: test/vm/export.test.ts runs it under Node.
import type { ExecOptions, ExecResult } from "unkernel/web";
import { cleanText } from "../../src/lab/check.ts";

export const STAGE = "/tmp/webseed-export";
const MAX_ARCHIVE_BUFFER = 64 * 1024 * 1024;
/** Relative paths whose segments start with a letter or digit: nothing can leave STAGE. */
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
  await vm.exec("rm", ["-rf", STAGE], asRoot);
  for (const f of files) {
    const r = await vm.exec("bash", ["-c", 'mkdir -p "$(dirname "$1")" && cat > "$1"', "stage", `${STAGE}/${f.path}`], { ...asRoot, input: f.data });
    if (r.exitCode !== 0) throw new Error(`could not stage ${f.path}: ${cleanText(text(r.stderr))}`);
  }
  const r = await vm.exec("bash", ["-c", script, "export.sh", STAGE], { ...asRoot, maxBuffer: MAX_ARCHIVE_BUFFER });
  if (r.exitCode === 0) return r.stdout;
  const err = cleanText(text(r.stderr)).trim();
  if (r.exitCode === 3) throw new ExportTooLarge(err);
  throw new Error(err || `export.sh exited with status ${r.exitCode}`);
}
