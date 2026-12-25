// The Export button (spec 8.6): the guest builds the archive, and the page offers it as a
// download. The archive code (export-run.ts) and the guest's script load with a dynamic import
// when the button is first pressed, to keep them out of every lab page's code (hints and answers
// spec 4.6). This file keeps only the button's wiring.
import { cleanText } from "../../src/lab/check.ts";
import type { GuestExec } from "./archive.ts";
import type { PageConfig } from "./config.ts";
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

/** Wires the Export buttons; returns Export itself, which says whether the archive was offered (Reset lab's "Export, then reset"). */
export function wireExport(w: ExportWiring): () => Promise<boolean> {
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
  const run = async (): Promise<boolean> => {
    if (button.disabled) return false;
    if (done !== null) clearTimeout(done);
    button.disabled = true;
    button.textContent = MSG.exporting;
    let failure: string | null;
    try {
      failure = await (await import("./export-run.ts")).exportArchive(w);
    } catch (e) {
      // The archive code itself did not load.
      failure = MSG.exportFailed(cleanText(e instanceof Error ? e.message : String(e), 1000));
    }
    const exported = failure === null;
    // The banner replaces the Stopped one, so it keeps that one's Restart.
    if (failure !== null) w.ui.banner(failure, ...(w.gone() ? [{ label: MSG.restart, run: () => location.reload() }] : []));
    // Said on the button for a moment, as the download itself shows only in the browser's own bar.
    button.textContent = exported ? MSG.exported : label;
    if (exported) done = setTimeout(() => (button.textContent = label), DONE_MS);
    button.disabled = w.gone();
    return exported;
  };
  button.addEventListener("click", () => void run());
  return run;
}
