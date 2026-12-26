// The createKernel() options for a lab (spec 4, step 5).
import type { BootProgress, CreateKernelOptions, FsTree } from "unkernel/web";
import type { PageConfig } from "./config.ts";

export const LAB_MOUNT = "/opt/seed/lab";
/**
 * The disk's fetch granularity. A boot reads many small files spread over the
 * image, and each read fetches whole chunks: unkernel's default, 256 KiB, made
 * a first visit fetch about 26 MB of disk before the prompt (the files read
 * are 9.3 MB), over the 40 MB budget with the kernel (spec 10). 64 KiB halves
 * that for twice the lazy requests; 32 KiB saved only 2 MB more (measured
 * 2026-12-19, Task 10).
 */
export const DISK_CHUNK_BYTES = 64 * 1024;
export const dataDiskName = (id: string) => `seed-${id}`;

/**
 * The CPUs a lab boots on: what its lab.json asks for, but no more than half the computer's
 * threads (as unkernel.dev does), and never fewer than 2. A web lab asks for 4: its setup and
 * Firefox start together, and Firefox starts about a quarter faster on 4 (measured 2026-12-26).
 */
export function labCpus(asked: number, threads: number): number {
  return Math.min(asked, Math.max(2, Math.floor(threads / 2)));
}

export interface MachinePlan {
  config: PageConfig;
  /** The page's origin: the disk's URL must be absolute, because the worker fetches it. */
  origin: string;
  /** Cross-origin isolated: CPU threads are possible. */
  isolated: boolean;
  /** The computer's hardware threads (navigator.hardwareConcurrency; 0 or missing: unknown). */
  threads?: number;
  /** Boot with the lab's OPFS data disk (storagePlan). */
  dataDisk: boolean;
  /** The lab bundle (bundleToTree). */
  tree: FsTree;
  onProgress: (p: BootProgress) => void;
  onDiskError: (index: number, error: unknown) => void;
  log: (msg: string) => void;
}

export function kernelOptions(p: MachinePlan): CreateKernelOptions & { worker: true } {
  return {
    worker: true,
    cpus: p.isolated ? labCpus(p.config.vm.cpus, p.threads ?? 0) : 1,
    memoryMiB: p.config.vm.memoryMiB,
    distro: {
      kind: "http",
      url: new URL(p.config.disk.url, p.origin).href,
      chunkSize: DISK_CHUNK_BYTES,
      ignoreValidator: true,
      sha256: p.config.disk.sha256,
    },
    disks: p.dataDisk ? [{ kind: "data", template: "bundled", backend: "opfs", name: dataDiskName(p.config.id) }] : [],
    mounts: { [LAB_MOUNT]: { fs: p.tree, readOnly: true } },
    // A web lab's Firefox draws in software into shared memory (vm.shm), which the
    // Browser tab shows through wland: no GL, so the page never loads virgl (spec 8.4).
    ...(p.config.vm.browser ? { shm: true } : {}),
    onProgress: p.onProgress,
    onDiskError: p.onDiskError,
    log: p.log,
  };
}
