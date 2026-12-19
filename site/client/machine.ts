// The createKernel() options for a lab (spec 4, step 5).
import type { BootProgress, CreateKernelOptions, FsTree } from "unkernel/web";
import type { PageConfig } from "./config.ts";

export const LAB_MOUNT = "/opt/seed/lab";
export const dataDiskName = (id: string) => `seed-${id}`;

export interface MachinePlan {
  config: PageConfig;
  /** The page's origin: the disk's URL must be absolute, because the worker fetches it. */
  origin: string;
  /** Cross-origin isolated: CPU threads are possible. */
  isolated: boolean;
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
    cpus: p.isolated ? p.config.vm.cpus : 1,
    memoryMiB: p.config.vm.memoryMiB,
    distro: { kind: "http", url: new URL(p.config.disk.url, p.origin).href, ignoreValidator: true, sha256: p.config.disk.sha256 },
    disks: p.dataDisk ? [{ kind: "data", template: "bundled", backend: "opfs", name: dataDiskName(p.config.id) }] : [],
    mounts: { [LAB_MOUNT]: { fs: p.tree, readOnly: true } },
    onProgress: p.onProgress,
    onDiskError: p.onDiskError,
    log: p.log,
  };
}
