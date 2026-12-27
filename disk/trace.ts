// Records which files of the disk a lab's start reads, and in what order, into
// disk/order/ (spec 5.5), so that pack.sh can put them at the image's front
// for the page to fetch in one request. Boots the uncompressed image that
// `node disk/build.ts --trace` made (out/disk/trace.erofs) on a disk that logs
// every read, as a lab's page boots it, and maps the reads to files
// (disk/erofs.ts). Writes:
//   boot.txt  a boot and a terminal's login shell, with an ls in it, and
//             what at least half the other labs' starts read more (lab.sh,
//             the commands setups run): what the header's prefetch covers,
//             for every lab;
//   web.txt   what at least half the web labs read more (their setup, and
//             Firefox in a window, through wland as on the page);
//   labs.txt  what any lab reads more, grouped by the labs that read it (the
//             groups that more labs read first).
// web.txt and labs.txt are read lazily, but each part is together, so that
// a lazy read's read-ahead fetches what the lab reads next.
// Each in the order of the first read (in the first lab that read it, for
// what labs read). A list goes out of date as the disk
// changes, which costs speed and not correctness: pack.sh puts a file that
// no list names after the listed ones, and skips a name the image lacks.
// Usage: node disk/trace.ts [--labs ID,ID,...]
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { KernelInstance, ShmFile } from "unkernel/node";
import { createHeadless, type HandleSource } from "wland/headless";
import { bundleToTree } from "../src/lab/bundle-tree.ts";
import { makeBundle } from "../src/lab/bundle.ts";
import { loadLabs, type Lab } from "../src/lab/load.ts";
import { OUT, ROOT } from "../src/paths.ts";
import { bootVm, newDataDisk, sh, type Vm } from "../src/vm/boot.ts";
import { buildPrebuilt, prebuiltFiles, runSetup } from "../src/vm/lab.ts";
import { tracedDisk, type Read } from "../src/vm/traced.ts";
import { erofsFiles, fileReader, filesRead } from "./erofs.ts";

const IMAGE = join(OUT, "disk", "trace.erofs");
const ORDER = join(ROOT, "disk", "order");
/** The vsock port the guest's wland relay dials (site/client/browser.ts). */
const WAYLAND_PORT = 1023;

async function withDataDisk<T>(f: (path: string) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), "webseed-trace-"));
  try {
    const data = join(dir, "data.img");
    await newDataDisk(data);
    return await f(data);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Reads the pty until `text` shows, for up to `ms`. */
async function until(output: ReadableStreamDefaultReader<Uint8Array>, text: string, ms: number): Promise<void> {
  const decoder = new TextDecoder();
  let seen = "";
  const deadline = Date.now() + ms;
  while (!seen.includes(text)) {
    const left = deadline - Date.now();
    if (left <= 0) throw new Error(`the terminal did not show "${text}" within ${ms / 1000} s: ${JSON.stringify(seen.slice(-200))}`);
    const r = await Promise.race([output.read(), new Promise<null>((go) => setTimeout(() => go(null), left))]);
    if (r === null) continue;
    if (r.done) throw new Error(`the terminal ended before "${text}"`);
    seen = (seen + decoder.decode(r.value, { stream: true })).slice(-4096);
  }
}

/** The reads the guest made: without the first, the SDK's own look at the image's first 64 KiB (DistroDisk.open), before the boot. */
function guestReads(reads: Read[]): Read[] {
  return reads[0]?.[0] === 0 && reads[0][1] === 65536 ? reads.slice(1) : reads;
}

/** A boot, then a terminal as the page opens one (site/client/terminals.ts), in which the student types ls. */
async function traceBoot(): Promise<Read[]> {
  const t = tracedDisk(IMAGE);
  try {
    return await withDataDisk(async (dataDisk) => {
      const m = await bootVm({ distro: t.device, dataDisk });
      try {
        const pty = await m.vm.spawn(undefined, [], { user: "seed", cwd: "/home/seed", cols: 100, rows: 30, term: "xterm-256color" });
        const out = pty.output.getReader();
        await until(out, "$ ", 60_000);
        await pty.write("ls\n");
        await until(out, "$ ", 60_000);
        await pty.close();
      } finally {
        await m.stop();
      }
      return guestReads(t.reads);
    });
  } finally {
    t.close();
  }
}

/** The guest's shared-memory buffers for wland (site/client/browser.ts shmSource, without in-place reads). */
function shmSource(vm: KernelInstance): HandleSource<ShmFile> {
  const shm = vm.shm!;
  const read = async (f: ShmFile, offset: number, dst: Uint8Array) => {
    dst.set(await f.read(offset, dst.length));
  };
  return {
    async open(h) {
      if (h.kind !== "kwshm") throw new Error(`a ${h.kind} buffer handle: the relay must run with --buffers kwshm`);
      return shm.openId(h.id);
    },
    close: (f) => void f.close().catch(() => {}),
    read,
    readv: async (f, reads) => {
      await Promise.all(reads.map((r) => read(f, r.offset, r.dst)));
    },
  };
}

/** Firefox in a window, as the page starts it (seed-browser start), until it is ready for a Check and has drawn a while. */
async function windowedFirefox(m: Vm): Promise<void> {
  const desktop = await createHeadless({ link: m.vm.vsock!.listen(WAYLAND_PORT), buffers: shmSource(m.vm) });
  try {
    await sh(m.vm, "seed-browser start", { timeoutMs: 120_000 });
    await sh(m.vm, "seed-browser wait 300", { timeoutMs: 330_000 });
    const deadline = Date.now() + 120_000;
    while (desktop.windows().length === 0) {
      if (Date.now() > deadline) throw new Error("Firefox started, but no window showed within 120 s");
      await new Promise((go) => setTimeout(go, 500));
    }
    // The lab's site loads and draws.
    await new Promise((go) => setTimeout(go, 15_000));
  } finally {
    desktop.dispose();
  }
}

/** A lab's start as the page does it: setup, and for a web lab Firefox in a window with it. */
async function traceLab(lab: Lab): Promise<Read[]> {
  await buildPrebuilt(lab);
  const bundle = makeBundle(lab, prebuiltFiles(lab));
  const t = tracedDisk(IMAGE);
  try {
    return await withDataDisk(async (dataDisk) => {
      const { memoryMiB, cpus, browser } = lab.manifest.vm;
      const m = await bootVm({
        distro: t.device,
        dataDisk,
        memoryMiB,
        cpus,
        shm: browser,
        mounts: { "/opt/seed/lab": { fs: bundleToTree(bundle), readOnly: true } },
      });
      try {
        const firefox = browser ? windowedFirefox(m) : undefined;
        firefox?.catch(() => {});
        const setup = await runSetup(m);
        if (setup.exitCode !== 0) throw new Error(`${lab.manifest.id}: setup.sh failed (exit ${setup.exitCode})\n${setup.stderr}`);
        await firefox;
      } finally {
        await m.stop();
      }
      return guestReads(t.reads);
    });
  } finally {
    t.close();
  }
}

function list(name: string, what: string, paths: string[]) {
  const head = [`# ${what}`, `# Made by node disk/trace.ts on ${new Date().toISOString().slice(0, 10)}: ${paths.length} files.`];
  writeFileSync(join(ORDER, name), `${[...head, ...paths].join("\n")}\n`);
}

async function main() {
  const only = process.argv.includes("--labs") ? process.argv[process.argv.indexOf("--labs") + 1].split(",") : undefined;
  const labs = (await loadLabs()).filter((l) => !only || only.includes(l.manifest.id));
  if (only && labs.length !== only.length) throw new Error(`no lab named ${only.filter((id) => !labs.some((l) => l.manifest.id === id)).join(", ")}`);
  const reader = fileReader(IMAGE);
  const files = (() => {
    try {
      return erofsFiles(reader.read);
    } finally {
      reader.close();
    }
  })();
  console.log(`trace: ${files.length} files in ${IMAGE}`);

  const boot = filesRead(files, await traceBoot());
  console.log(`trace: a boot read ${boot.length} files`);
  const byLab = new Map<string, string[]>();
  for (const lab of labs) {
    const t0 = performance.now();
    byLab.set(lab.manifest.id, filesRead(files, await traceLab(lab)));
    console.log(`trace: ${lab.manifest.id} ${byLab.get(lab.manifest.id)!.length} files (${((performance.now() - t0) / 1000).toFixed(0)} s)`);
  }

  // What at least half of `ids` read and `taken` has not, in the order of the first lab that read it.
  const most = (ids: string[], taken: Set<string>) => {
    const n = new Map<string, number>();
    for (const id of ids) for (const p of byLab.get(id)!) if (!taken.has(p)) n.set(p, (n.get(p) ?? 0) + 1);
    const out: string[] = [];
    for (const id of ids) {
      for (const p of byLab.get(id)!) {
        if ((n.get(p) ?? 0) * 2 < ids.length) continue;
        n.delete(p);
        out.push(p);
      }
    }
    return out;
  };
  const webLabs = labs.filter((l) => l.manifest.vm.browser).map((l) => l.manifest.id);
  // Not the web labs' votes: what they all read (Firefox) is no terminal lab's.
  boot.push(...most(labs.map((l) => l.manifest.id).filter((id) => !webLabs.includes(id)), new Set(boot)));
  const inBoot = new Set(boot);
  const web = most(webLabs, inBoot);
  const inWeb = new Set(web);
  // The labs that read each other file, and the files of each such set of labs, in the order the first of them read them.
  const readers = new Map<string, string[]>();
  for (const [id, paths] of byLab) for (const p of paths) if (!inBoot.has(p) && !inWeb.has(p)) readers.set(p, [...(readers.get(p) ?? []), id]);
  const groups = new Map<string, string[]>();
  for (const [id, paths] of byLab) {
    for (const p of paths) {
      const r = readers.get(p);
      if (!r || r[0] !== id) continue;
      const key = r.join(",");
      groups.set(key, [...(groups.get(key) ?? []), p]);
    }
  }
  const rest = [...groups.entries()]
    .map(([key, paths], i) => ({ labs: key.split(",").length, i, paths }))
    .sort((a, b) => b.labs - a.labs || a.i - b.i)
    .flatMap((g) => g.paths);

  mkdirSync(ORDER, { recursive: true });
  list("boot.txt", `Files a boot and a terminal's login shell read, and at least half of ${labs.length - webLabs.length} labs' starts that are not web labs.`, boot);
  list("web.txt", `Files at least half the web labs read more than a boot (${webLabs.join(", ")}).`, web);
  list("labs.txt", `Files any of ${labs.length} labs reads more than a boot and the web labs, by the labs that read them.`, rest);
  console.log(`trace: wrote ${boot.length} + ${web.length} + ${rest.length} names to ${ORDER}`);
}

await main();
