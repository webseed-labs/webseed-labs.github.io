// The service worker (site/sw.js; spec 4, step 2, and 8.8). The page needs it, this version of
// it, answering the kernel's worker: it serves the disk from its pieces, and it makes the page
// cross-origin isolated (more than one CPU needs SharedArrayBuffer, which needs COOP and COEP
// headers, which GitHub Pages cannot send). So a first visit, or one an older worker serves,
// registers /sw.js and reloads the page once.
export const RELOAD_KEY = "webseed:isolation-reload";
/** What site/sw.js answers at /.sw. */
export const SW_VERSION = "2";
const TIMEOUT_MS = 10_000;

export type IsolationStep = "go" | "reload" | "give-up";
/** isolated: boot on the lab's CPUs; one-cpu: boot on one; no-worker: the disk cannot load. */
export type Isolation = "isolated" | "one-cpu" | "no-worker";

/** `serves`: this version of the service worker answers the page's workers. */
export function isolationStep(o: { serves: boolean; isolated: boolean; canRegister: boolean; reloaded: boolean }): IsolationStep {
  if (o.serves && (o.isolated || o.reloaded)) return "go";
  return o.canRegister && !o.reloaded ? "reload" : "give-up";
}

/** May reload the page instead of returning. */
export async function ensureIsolation(win: Window = window): Promise<Isolation> {
  let reloaded = false;
  try {
    reloaded = win.sessionStorage.getItem(RELOAD_KEY) !== null;
    win.sessionStorage.removeItem(RELOAD_KEY);
  } catch {
    // No session storage: at worst the page reloads once more than needed.
  }
  const sw = win.navigator.serviceWorker;
  const serves = !!sw?.controller && (await answers(win));
  const step = isolationStep({ serves, isolated: win.crossOriginIsolated, canRegister: !!sw, reloaded });
  if (step === "go") return win.crossOriginIsolated ? "isolated" : "one-cpu";
  if (step === "give-up") return "no-worker";
  try {
    await within(install(sw));
    win.sessionStorage.setItem(RELOAD_KEY, "1");
  } catch {
    return "no-worker";
  }
  win.location.reload();
  return new Promise<never>(() => {});
}

/** Rejects after TIMEOUT_MS. */
function within<T>(p: Promise<T>): Promise<T> {
  return new Promise((ok, fail) => {
    const t = setTimeout(() => fail(new Error("timed out")), TIMEOUT_MS);
    p.then(ok, fail).finally(() => clearTimeout(t));
  });
}

/** Whether this version of the worker answers a worker started from a blob: URL, as the SDK starts the kernel's. */
function answers(win: Window): Promise<boolean> {
  const url = URL.createObjectURL(new Blob([`fetch("${win.location.origin}/.sw",{cache:"no-store"}).then(r=>r.text(),()=>"").then(postMessage)`], { type: "text/javascript" }));
  let w: Worker;
  try {
    w = new Worker(url);
  } catch {
    URL.revokeObjectURL(url);
    return Promise.resolve(false);
  }
  return within(new Promise<boolean>((done) => {
    w.onmessage = (e) => done(e.data === SW_VERSION);
    w.onerror = () => done(false);
  }))
    .catch(() => false)
    .finally(() => {
      w.terminate();
      URL.revokeObjectURL(url);
    });
}

/** Registers /sw.js, or updates an older one, and waits until it is active. */
async function install(sw: ServiceWorkerContainer): Promise<void> {
  const reg = await sw.register("/sw.js");
  await reg.update().catch(() => {});
  const next = reg.installing ?? reg.waiting;
  if (next) {
    await new Promise<void>((done) => {
      const check = () => (next.state === "activated" || next.state === "redundant") && done();
      next.addEventListener("statechange", check);
      check();
    });
  }
  await sw.ready;
}
