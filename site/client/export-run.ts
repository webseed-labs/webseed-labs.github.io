// Export's work (spec 8.6), loaded with a dynamic import when the button is first pressed
// (site/client/export.ts), so every lab page does not carry the archive code and the guest's
// export script. It builds the archive in the guest and offers it as a download.
import exportScript from "../guest/export.sh";
import { cleanText } from "../../src/lab/check.ts";
import { ExportTooLarge, buildArchive } from "./archive.ts";
import type { ExportWiring } from "./export.ts";
import { exportMeta, exportName, pageFiles } from "./export-files.ts";
import { MSG } from "./messages.ts";
import { LATER } from "./messages-later.ts";

/** Builds the archive and offers it; null when it worked, else the banner text to show. */
export async function exportArchive(w: ExportWiring): Promise<string | null> {
  try {
    const now = new Date();
    const meta = exportMeta({ config: w.config, browser: navigator.userAgent, started: w.started, now });
    const files = pageFiles({ transcripts: w.transcripts(), checks: w.results(), meta });
    download(document, await buildArchive(w.vm, files, exportScript), exportName(w.config.id, now));
    return null;
  } catch (e) {
    return e instanceof ExportTooLarge ? LATER.exportTooLarge(e.detail) : MSG.exportFailed(cleanText(e instanceof Error ? e.message : String(e), 1000));
  }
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
