// A page left open over a deploy. GitHub Pages keeps the latest site only, so the pieces of the old
// disk, which the lab machine reads as it runs, and the code and hints not loaded yet are gone. The
// page asks for the site's list of files (build.json) now and then, and when its tab is shown again,
// and tells the student once its own files are no longer there.

/** How often a shown page asks. */
const EVERY_MS = 5 * 60_000;

export interface UpdateDeps {
  doc: Document;
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  /** Calls `run` every EVERY_MS; returns what stops it. */
  every: (run: () => void) => () => void;
}

const page = (): UpdateDeps => ({
  doc: document,
  fetch: (url, init) => fetch(url, init),
  every: (run) => {
    const timer = setInterval(run, EVERY_MS);
    return () => clearInterval(timer);
  },
});

/** Calls `tell` once when the site no longer has one of the URLs in `needs`. */
export function watchForUpdate(needs: string[], tell: () => void, { doc, fetch, every }: UpdateDeps = page()): void {
  let told = false;
  const ask = async () => {
    if (told || doc.visibilityState === "hidden") return;
    try {
      const r = await fetch("/build.json", { cache: "no-cache" });
      // Parsed, so that a network's sign-in page is not taken for a site without these files.
      const site = r.ok ? JSON.stringify(await r.json()) : "";
      if (told || !site || needs.every((url) => site.includes(`"${url}"`))) return;
    } catch {
      return; // no network, or not our list: asked again later
    }
    told = true;
    stop();
    tell();
  };
  const run = () => void ask();
  const stop = every(run);
  doc.addEventListener("visibilitychange", run);
}
