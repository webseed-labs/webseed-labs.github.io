// Runs a lab package in unkernel under Node as the site runs it in the
// browser: the bundle mounted read-only at /opt/seed/lab, setup.sh as root at
// boot, and checks as root with a 45 s limit (spec 4 and 8.5).
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { PtyError, nodeFs, type MountsOption } from "unkernel/node";
import { bundleToTree, makeBundle } from "../lab/bundle.ts";
import { CHECK_TIMEOUT_MS, TIMEOUT_HINT, checkCommand, checkHint, type CheckResult } from "../lab/check.ts";
export type { CheckResult } from "../lab/check.ts";
import { byPath, type Lab, type LabFile } from "../lab/load.ts";
import { saveDataDisk } from "../lab/persist.ts";
import { OUT, diskPath } from "../paths.ts";
import { bootVm, newDataDisk, run, sh, stream, type RunResult, type Vm } from "./boot.ts";

export const PREBUILT_DIR = join(OUT, "prebuilt");

const BUILD_TIMEOUT_MS = 20 * 60_000;
/** seed-browser wait's limit for Firefox to start (the budget is 90 s, spec 10). */
const FIREFOX_WAIT_S = 120;

export interface LabVm extends Vm {
  lab: Lab;
  /** The setup.sh run at boot. */
  setup: RunResult;
  /** The data disk image. A temporary one is deleted by close(). */
  dataDisk: string;
  /** For a lab with vm.browser: from "seed-browser start --headless" to Firefox ready for a Check (seed-browser wait). */
  firefoxReadyMs?: number;
  /** Syncs the data disk, stops the machine, and deletes a temporary data disk. */
  close(): Promise<void>;
}

/**
 * Files under dir, as posix relative paths. A build guest writes into this
 * directory, so this never follows symlinks and rejects anything but regular
 * files and directories.
 */
export function filesUnder(dir: string, base = dir): LabFile[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = join(dir, e.name);
    const rel = relative(base, full).split(sep).join("/");
    if (e.isDirectory()) return filesUnder(full, base);
    if (e.isFile()) return [{ path: rel, data: new Uint8Array(readFileSync(full)) }];
    throw new Error(`prebuilt output has a non-regular file: ${rel}`);
  });
}

const hasBuild = (lab: Lab) => lab.files.some((f) => f.path === "build.sh");

/** Identifies the disk build: disk.json's sha256 next to the disk, else the disk file's size and time. */
function diskIdentity(): string {
  const meta = join(dirname(diskPath()), "disk.json");
  if (existsSync(meta)) {
    const { sha256 } = JSON.parse(readFileSync(meta, "utf8")) as { sha256?: unknown };
    if (typeof sha256 === "string" && /^[0-9a-f]{64}$/.test(sha256)) return `sha256 ${sha256}`;
  }
  const disk = statSync(diskPath());
  return `size ${disk.size} mtime ${disk.mtimeMs}`;
}

export function prebuiltStamp(lab: Lab): string {
  const h = createHash("sha256");
  h.update(`disk ${diskIdentity()}\n`);
  for (const f of lab.files) {
    if (f.path !== "build.sh" && !/^(service|files)\//.test(f.path)) continue;
    h.update(`${f.path} ${f.data.length}\n`);
    h.update(f.data);
  }
  return h.digest("hex");
}

/** Runs the lab's build.sh in a build guest into out/prebuilt/<id>/, unless that is up to date. */
export async function buildPrebuilt(lab: Lab, { force = false } = {}): Promise<"built" | "up to date" | "none"> {
  if (!hasBuild(lab)) return "none";
  const dir = join(PREBUILT_DIR, lab.manifest.id);
  const stampFile = join(dir, ".stamp");
  const stamp = prebuiltStamp(lab);
  if (!force && existsSync(stampFile) && readFileSync(stampFile, "utf8") === stamp) return "up to date";
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const m = await bootVm({
    memoryMiB: 1024,
    cpus: 2,
    mounts: { "/opt/seed/lab-src": { fs: nodeFs(lab.dir), readOnly: true }, "/opt/seed/out": nodeFs(dir) },
  });
  let timer: NodeJS.Timeout | undefined;
  try {
    const running = stream(m.vm, "bash", ["/opt/seed/lab-src/build.sh", "/opt/seed/out"]);
    running.catch(() => {}); // after a timeout, stop() ends the stream; its rejection is not ours to report
    const expired = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`build.sh for ${lab.manifest.id} did not finish within ${BUILD_TIMEOUT_MS / 60_000} min`)),
        BUILD_TIMEOUT_MS,
      );
    });
    const code = await Promise.race([running, expired]);
    if (code !== 0) throw new Error(`${lab.manifest.id}: build.sh failed (exit ${code})`);
    if (!(await saveDataDisk(m.vm, { guestMs: 60_000, flushMs: 60_000 }))) throw new Error(`${lab.manifest.id}: the build output did not reach the data disk`);
  } finally {
    clearTimeout(timer);
    await m.stop();
  }
  writeFileSync(stampFile, stamp);
  return "built";
}

/** The files build.sh made, for the bundle's prebuilt/. */
export function prebuiltFiles(lab: Lab): LabFile[] {
  if (!hasBuild(lab)) return [];
  const dir = join(PREBUILT_DIR, lab.manifest.id);
  const stampFile = join(dir, ".stamp");
  if (!existsSync(stampFile) || readFileSync(stampFile, "utf8") !== prebuiltStamp(lab)) {
    throw new Error(`${dir} is missing or out of date: run "npm run labs:build"`);
  }
  return filesUnder(dir).filter((f) => f.path !== ".stamp").sort(byPath);
}

export function runSetup(m: Vm): Promise<RunResult> {
  return run(m.vm, "bash /opt/seed/lab/setup.sh", { timeoutMs: 120_000 });
}

export async function runCheck(m: Vm, id: string): Promise<CheckResult> {
  const t0 = performance.now();
  const [file, args] = checkCommand(id);
  let r;
  try {
    r = await m.vm.exec(file, args, { user: "root", signal: AbortSignal.timeout(CHECK_TIMEOUT_MS) });
  } catch (e) {
    if (e instanceof PtyError && e.code === "ABORTED") return { passed: false, hint: TIMEOUT_HINT, ms: performance.now() - t0 };
    throw e;
  }
  return { passed: r.exitCode === 0, hint: checkHint(r.stdout, r.stderr), ms: performance.now() - t0 };
}

/** Starts the student's Firefox headless, as the page starts its window with setup; resolves with the ms until a Check can use it. */
export async function startFirefox(m: Vm): Promise<number> {
  const t0 = performance.now();
  await sh(m.vm, "seed-browser start --headless");
  await sh(m.vm, `seed-browser wait ${FIREFOX_WAIT_S}`, { timeoutMs: (FIREFOX_WAIT_S + 30) * 1000 });
  return performance.now() - t0;
}

export interface StartLabOptions {
  /** The data disk image (made if missing). Default: a temporary one. */
  dataDisk?: string;
  /** For a lab with vm.browser: start Firefox with setup (default true). */
  browser?: boolean;
  /** More host directories to mount, for tests that put helpers over the disk's. */
  mounts?: MountsOption;
}

/** Boots the lab as the page does: its bundle mounted, then setup.sh, and with it Firefox for a browser lab. */
export async function startLab(lab: Lab, opts: StartLabOptions = {}): Promise<LabVm> {
  const bundle = makeBundle(lab, prebuiltFiles(lab));
  let temp: string | undefined;
  let dataDisk = opts.dataDisk;
  if (!dataDisk) {
    temp = await mkdtemp(join(tmpdir(), `webseed-${lab.manifest.id}-`));
    dataDisk = join(temp, "data.img");
  }
  let m: Vm;
  try {
    if (!existsSync(dataDisk)) await newDataDisk(dataDisk);
    m = await bootVm({
      memoryMiB: lab.manifest.vm.memoryMiB,
      cpus: lab.manifest.vm.cpus,
      dataDisk,
      mounts: { ...opts.mounts, "/opt/seed/lab": { fs: bundleToTree(bundle), readOnly: true } },
    });
  } catch (e) {
    if (temp) await rm(temp, { recursive: true, force: true });
    throw e;
  }
  let closed: Promise<void> | undefined;
  const close = () =>
    (closed ??= (async () => {
      try {
        const synced = await saveDataDisk(m.vm, { guestMs: 30_000, flushMs: 30_000 });
        if (!synced) console.warn(`webseed: the data disk ${dataDisk} did not sync before close`);
      } finally {
        try {
          await m.stop();
        } finally {
          if (temp) await rm(temp, { recursive: true, force: true });
        }
      }
    })());
  try {
    // As the page does, Firefox starts with setup; headless here, since Node has no compositor.
    const firefox = lab.manifest.vm.browser && opts.browser !== false ? startFirefox(m) : undefined;
    firefox?.catch(() => {});
    const setup = await runSetup(m);
    // As the page does: what setup wrote (the student's ~/lab copy) is saved at once, so a stop soon after keeps it.
    await saveDataDisk(m.vm, { guestMs: 30_000, flushMs: 30_000 });
    if (firefox) return { ...m, lab, setup, dataDisk, close, firefoxReadyMs: await firefox };
    return { ...m, lab, setup, dataDisk, close };
  } catch (e) {
    await close().catch(() => {});
    throw e;
  }
}
