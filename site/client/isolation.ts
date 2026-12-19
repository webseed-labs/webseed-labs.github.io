// Cross-origin isolation through the service worker (spec 4, step 2, and 8.8).
// More than one CPU needs SharedArrayBuffer, which needs COOP and COEP headers,
// which GitHub Pages cannot send. So the first visit registers /sw.js, which
// adds them, and reloads the page once.
export const RELOAD_KEY = "webseed:isolation-reload";
const READY_TIMEOUT_MS = 10_000;

export type IsolationStep = "isolated" | "reload" | "give-up";

/** `controlled`: the service worker already controls this page, so another reload would change nothing. */
export function isolationStep(o: { isolated: boolean; canRegister: boolean; reloaded: boolean; controlled?: boolean }): IsolationStep {
  if (o.isolated) return "isolated";
  return o.canRegister && !o.reloaded && !o.controlled ? "reload" : "give-up";
}

/** True when the page is cross-origin isolated; false when it cannot be. May reload the page instead of returning. */
export async function ensureIsolation(win: Window = window): Promise<boolean> {
  let reloaded = false;
  try {
    reloaded = win.sessionStorage.getItem(RELOAD_KEY) !== null;
    win.sessionStorage.removeItem(RELOAD_KEY);
  } catch {
    // No session storage: at worst the page reloads once more than needed.
  }
  const canRegister = "serviceWorker" in win.navigator;
  const controlled = canRegister && win.navigator.serviceWorker.controller !== null;
  const step = isolationStep({ isolated: win.crossOriginIsolated, canRegister, reloaded, controlled });
  if (step !== "reload") return step === "isolated";
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await win.navigator.serviceWorker.register("/sw.js");
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("service worker not ready")), READY_TIMEOUT_MS);
    });
    await Promise.race([win.navigator.serviceWorker.ready, timeout]);
    win.sessionStorage.setItem(RELOAD_KEY, "1");
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
  win.location.reload();
  return new Promise<boolean>(() => {});
}
