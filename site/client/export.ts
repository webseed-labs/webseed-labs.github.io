// The Export button (spec 8.6): the guest builds the archive, and the page
// offers it as a download.
import exportScript from "../guest/export.sh";
import { cleanText } from "../../src/lab/check.ts";
import { ExportTooLarge, buildArchive, type GuestExec } from "./archive.ts";
import type { PageConfig } from "./config.ts";
import { exportMeta, exportName, pageFiles } from "./export-files.ts";
import { MSG } from "./messages.ts";
import type { StoredResults } from "./results.ts";
import type { Ui } from "./ui.ts";

export interface ExportWiring {
  ui: Ui;
  vm: GuestExec;
  config: PageConfig;
  /** When this page session started (meta.json). */
  started: Date;
  transcripts: () => { label: string; text: string }[];
  results: () => StoredResults;
  /** The machine has stopped or a Reset has begun: Export stays off, and a failure offers Restart. */
  gone: () => boolean;
}

/** How long the Export button says it has exported. */
const DONE_MS = 3_000;

export function wireExport(w: ExportWiring): void {
  const button = w.ui.button("export");
  const label = button.textContent ?? "";
  // The last step's Export button (site/instructions.ts) is this one's twin.
  const twins = [...document.querySelectorAll<HTMLButtonElement>("button[data-export]")];
  // The twins follow the button. Only they are set here: setting the button itself, even to the
  // value it has, would queue another mutation, and the observer would run without end.
  const follow = () => {
    for (const b of twins) b.disabled = button.disabled;
  };
  for (const b of twins) {
    b.hidden = false;
    b.addEventListener("click", () => button.click());
  }
  new MutationObserver(follow).observe(button, { attributes: true, attributeFilter: ["disabled"] });
  button.disabled = false;
  follow();
  let done: ReturnType<typeof setTimeout> | null = null;
  button.addEventListener("click", async () => {
    if (done !== null) clearTimeout(done);
    button.disabled = true;
    button.textContent = MSG.exporting;
    let exported = false;
    try {
      const now = new Date();
      const meta = exportMeta({ config: w.config, browser: navigator.userAgent, started: w.started, now });
      const files = pageFiles({ transcripts: w.transcripts(), checks: w.results(), meta });
      download(document, await buildArchive(w.vm, files, exportScript), exportName(w.config.id, now));
      exported = true;
    } catch (e) {
      const text = e instanceof ExportTooLarge ? MSG.exportTooLarge(e.detail) : MSG.exportFailed(cleanText(e instanceof Error ? e.message : String(e), 1000));
      // The banner replaces the Stopped one, so it keeps that one's Restart.
      w.ui.banner(text, ...(w.gone() ? [{ label: MSG.restart, run: () => location.reload() }] : []));
    } finally {
      // Said on the button for a moment, as the download itself shows only in the browser's own bar.
      button.textContent = exported ? MSG.exported : label;
      if (exported) done = setTimeout(() => (button.textContent = label), DONE_MS);
      button.disabled = w.gone();
    }
  });
}

export function download(doc: Document, bytes: Uint8Array, name: string): void {
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/gzip" }));
  const a = doc.createElement("a");
  a.href = url;
  a.download = name;
  doc.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
