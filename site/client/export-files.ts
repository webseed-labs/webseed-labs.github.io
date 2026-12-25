// What the page adds to an Export archive (spec 8.6), and the archive's name.
import type { PageFile } from "./archive.ts";
import type { PageConfig } from "./config.ts";
import { LATER } from "./messages-later.ts";
import type { StoredResults } from "./results.ts";

const pad = (n: number) => String(n).padStart(2, "0");

/** webseed-<lab-id>-<YYYYMMDD-HHMM>.tar.gz, in the student's local time. */
export function exportName(labId: string, now: Date): string {
  const day = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  return `webseed-${labId}-${day}-${pad(now.getHours())}${pad(now.getMinutes())}.tar.gz`;
}

/** transcripts/NN-<label>.txt: the label in lower case, with anything but letters, digits, "@", "." and "-" made "-". */
export function transcriptName(index: number, label: string): string {
  const slug = label.toLowerCase().replace(/[^a-z0-9@.-]+/g, "-").replace(/^-+|-+$/g, "") || "terminal";
  return `transcripts/${pad(index + 1)}-${slug}.txt`;
}

export interface ExportMeta {
  lab: string;
  title: string;
  /** The disk's sha256. */
  disk: string;
  /** The site build (build.json). */
  build: string;
  browser: string;
  sessionStarted: string;
  exported: string;
  note: string;
}

export function exportMeta(o: { config: PageConfig; browser: string; started: Date; now: Date }): ExportMeta {
  return {
    lab: o.config.id,
    title: o.config.title,
    disk: o.config.disk.sha256,
    build: o.config.build,
    browser: o.browser,
    sessionStarted: o.started.toISOString(),
    exported: o.now.toISOString(),
    note: LATER.exportNote,
  };
}

export function pageFiles(o: { transcripts: { label: string; text: string }[]; checks: StoredResults; meta: ExportMeta }): PageFile[] {
  return [
    ...o.transcripts.map((t, i) => ({ path: transcriptName(i, t.label), data: t.text })),
    { path: "checks.json", data: `${JSON.stringify(o.checks, null, 2)}\n` },
    { path: "meta.json", data: `${JSON.stringify(o.meta, null, 2)}\n` },
  ];
}
