// Boots unkernel under Node for the disk build and the tests: the SDK the site
// uses, with disks as files instead of URLs.
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  bundledBoot,
  bundledKernelUrl,
  createImageFromKwsparse,
  createKernel,
  directBackend,
  fetchDistro,
  loadKernelModule,
  type BlockDevice,
  type KernelInstance,
  type KernelSnapshot,
  type MountsOption,
} from "unkernel/node";
import { OUT, diskPath } from "../paths.ts";

export interface BootOptions {
  /** The distro image (default: diskPath()): a file, or a disk (disk/trace.ts logs one's reads). */
  distro?: string | BlockDevice;
  memoryMiB?: number;
  cpus?: number;
  /** A data disk image (newDataDisk()). Without one, the root's changes stay in memory. */
  dataDisk?: string;
  mounts?: MountsOption;
  /** Appended to the bundled kernel's command line. */
  cmdline?: string;
  /** The host's network (disk builds only: labs run without one). */
  net?: boolean;
  /** Offer kwshm, as a web lab's page does: Firefox in a window draws into it (disk/trace.ts). */
  shm?: boolean;
  /** Resume this snapshot instead of booting (a Pause's, test/vm/pause.test.ts): same CPUs, memory and disks. */
  restore?: KernelSnapshot;
}

export interface Vm {
  vm: KernelInstance;
  /** From createKernel() to the first program run in the guest: the shell prompt's equivalent. */
  promptMs: number;
  /** Bytes read from the disks by then. */
  bytesReadAtPrompt: number;
  /** The last 64 KiB of the console and the SDK's log, for failure messages. */
  console(): string;
  /** Stops the machine at once. Call saveDataDisk(vm) (src/lab/persist.ts) first to keep the data disk's latest writes: vm.sync() alone can leave the guest's recent files at zero length. */
  stop(): Promise<void>;
}

export interface RunOptions {
  /** Default root. */
  user?: string;
  cwd?: string;
  input?: string | Uint8Array;
  /** Default 60 s. The program is killed after it. */
  timeoutMs?: number;
}

export interface RunResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  signal: number | null;
  ms: number;
}

const modules = new Map<boolean, Promise<WebAssembly.Module>>();

/** The bundled kernel, compiled once per process: the SMP build for more than one CPU. */
export function kernelModule(smp: boolean): Promise<WebAssembly.Module> {
  let m = modules.get(smp);
  if (!m) {
    m = loadKernelModule(bundledKernelUrl, { smp });
    modules.set(smp, m);
  }
  return m;
}

/** unkernel's stock Debian image for this unkernel version, downloaded once into out/cache. */
export function debianImage(): Promise<string> {
  return fetchDistro("debian", { cacheDir: join(OUT, "cache") });
}

/**
 * A new data disk from the bundled template: a sparse 4 GiB ext4 labelled
 * kwdata. The guest keeps each distro's root changes under /data/distros/<name>/.
 * Both kernel builds carry the template (the SMP patch keeps the unkernel.*
 * sections), so this uses the SMP one most VMs boot.
 */
export async function newDataDisk(path: string): Promise<void> {
  const { datadisk } = bundledBoot(await kernelModule(true));
  if (!datadisk) throw new Error("the bundled kernel has no data disk template");
  await createImageFromKwsparse(path, datadisk);
}

export async function bootVm(opts: BootOptions = {}): Promise<Vm> {
  const distro = opts.distro ?? diskPath();
  if (typeof distro === "string" && !existsSync(distro)) throw new Error(`${distro} does not exist: run "npm run disk:build", or set WEBSEED_DISK`);
  const cpus = opts.cpus ?? 2;
  const kernel = await kernelModule(cpus > 1);
  let cmdline: string | undefined;
  if (opts.cmdline) {
    const base = bundledBoot(kernel).cmdline;
    if (!base) throw new Error("the bundled kernel has no command line");
    cmdline = `${base} ${opts.cmdline}`;
  }
  let log = "";
  const keep = (s: string) => {
    log = (log + s).slice(-65536);
  };
  const decoder = new TextDecoder();
  const t0 = performance.now();
  const vm = await createKernel({
    kernel,
    distro,
    cpus,
    memoryMiB: opts.memoryMiB ?? 512,
    disks: opts.dataDisk ? [{ kind: "file", path: opts.dataDisk }] : [],
    ...(opts.mounts ? { mounts: opts.mounts } : {}),
    ...(opts.net ? { net: directBackend() } : {}),
    ...(opts.shm ? { shm: true } : {}),
    ...(cmdline ? { cmdline } : {}),
    ...(opts.restore ? { restore: opts.restore } : {}),
    onOutput: (bytes) => keep(decoder.decode(bytes, { stream: true })),
    log: (msg) => keep(`[unkernel] ${msg}\n`),
  });
  try {
    // exec() waits for the guest's terminal server and the host mounts.
    await vm.exec("true", [], { user: "root", timeout: 120_000 });
  } catch (e) {
    await vm.stop().catch(() => undefined);
    throw new Error(`the guest did not start: ${(e as Error).message}\n--- console ---\n${log}`);
  }
  return {
    vm,
    promptMs: performance.now() - t0,
    bytesReadAtPrompt: vm.stats().block.bytesRead,
    console: () => log,
    stop: async () => {
      await vm.stop();
    },
  };
}

/** Runs a bash script in the guest and returns what it printed and how it ended. */
export async function run(vm: KernelInstance, script: string, opts: RunOptions = {}): Promise<RunResult> {
  const t0 = performance.now();
  const r = await vm.exec("bash", ["-c", script], {
    user: opts.user ?? "root",
    signal: AbortSignal.timeout(opts.timeoutMs ?? 60_000),
    ...(opts.cwd !== undefined ? { cwd: opts.cwd } : {}),
    ...(opts.input !== undefined ? { input: opts.input } : {}),
  });
  return { stdout: r.stdout, stderr: r.stderr, exitCode: r.exitCode, signal: r.signal, ms: performance.now() - t0 };
}

/** run(), failing unless the script exits 0. Returns its stdout. */
export async function sh(vm: KernelInstance, script: string, opts: RunOptions = {}): Promise<string> {
  const r = await run(vm, script, opts);
  if (r.exitCode !== 0) {
    const how = r.exitCode === null ? `signal ${r.signal}` : `exit ${r.exitCode}`;
    throw new Error(`${how}: ${script}\n--- stdout ---\n${r.stdout}\n--- stderr ---\n${r.stderr}`);
  }
  return r.stdout;
}

/** Runs a program with its output passed through to this process's. Resolves with its exit code (null for a signal). */
export async function stream(vm: KernelInstance, file: string, args: string[], opts: { user?: string } = {}): Promise<number | null> {
  const p = await vm.spawn(file, args, { pty: false, user: opts.user ?? "root" });
  await p.stdin.close();
  const pump = async (from: ReadableStream<Uint8Array>, to: NodeJS.WriteStream) => {
    const reader = from.getReader();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      to.write(value);
    }
  };
  await Promise.all([pump(p.stdout, process.stdout), pump(p.stderr, process.stderr)]);
  const end = await p.ended;
  return end.type === "exit" ? end.code : null;
}
