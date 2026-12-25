// A web lab's Browser tab (spec 8.4): the lab machine's Firefox ESR, shown
// through wland. boot.ts imports this module only for labs with vm.browser, so
// its code and wland's are chunks no other lab loads.
//
// Firefox runs in the guest as seed. seed-browser starts it through the
// guest's wland launcher, which starts the relay (/usr/lib/kw/wlandr). When
// Firefox connects, the relay dials the page on vsock port 1023 and names
// Firefox's buffers by their id in shared memory (vm.shm), which the page reads
// in place. Firefox draws in software: the page gives wland no GPU source, and
// the kernel has no GL (Plan 4 decisions 2 and 3).
import type { ExecResult, ShmFile, WorkerKernel } from "unkernel/web";
import { createStreamLink, createWland, type HandleSource, type Wland } from "wland/client";
import { cleanText } from "../../src/lab/check.ts";
import { MARK } from "./marks.ts";
import { MSG } from "./messages.ts";

/** The vsock port the guest's relay dials (unkernel's WAYLAND_PORT). */
const WAYLAND_PORT = 1023;
const SEED_BROWSER = "/usr/local/bin/seed-browser";
/** seed-browser start waits up to 60 s for the lock and 15 s for Firefox's process. */
const COMMAND_MS = 90_000;
/** While Firefox has no window, how often the pane asks whether it runs. */
const WATCH_MS = 5_000;
/** The first ask after a window went: long enough for a Firefox that closed its last window to exit. */
const GONE_MS = 2_000;
/** After failed asks, the next waits twice as long, up to this. */
const WATCH_MAX_MS = 30_000;
/** Failed asks in a row after which the pane offers the button anyway. */
const WATCH_FAILURES = 3;
/** A Firefox that runs this long without a window is offered a restart. */
const NO_WINDOW_MS = 180_000;

/** wland's buffer handles on vm.shm (after unkernel's web/src/wayland/buffers.ts). */
function shmSource(vm: WorkerKernel): HandleSource<ShmFile> {
  const shm = vm.shm!;
  const again = (e: unknown) => (e as { code?: string }).code === "EAGAIN";
  const readv = (f: ShmFile, reads: readonly { offset: number; dst: Uint8Array }[]): void | Promise<void> => {
    // In place where the worker shares the kernel's memory (2 CPUs, isolated); else through the worker.
    if (f.inPlace) {
      try {
        for (const r of reads) f.readSync(r.offset, r.dst.length, r.dst);
        return;
      } catch (e) {
        if (!again(e)) throw e;
      }
    }
    return Promise.all(
      reads.map(async (r) => {
        r.dst.set(await f.read(r.offset, r.dst.length));
      }),
    ).then(() => undefined);
  };
  return {
    async open(h) {
      if (h.kind !== "kwshm") throw new Error(`a ${h.kind} buffer handle: the relay must run with --buffers kwshm`);
      const f = await shm.openId(h.id);
      if (f.size !== h.size) {
        void f.close().catch(() => {});
        throw new Error("a shared-memory buffer of the wrong size");
      }
      return f;
    },
    close: (f) => void f.close().catch(() => {}),
    view(f, offset, length) {
      if (!f.inPlace) return null;
      try {
        return f.views(offset, length);
      } catch (e) {
        if (again(e)) return null;
        throw e;
      }
    },
    readv,
    read: (f, offset, dst) => readv(f, [{ offset, dst }]),
  };
}

/**
 * The pane's line about Firefox, over wland's container while Firefox has no
 * window: waiting for setup, starting, closed (Start Firefox once seed-browser
 * says it has stopped), failed, or stopped with the machine.
 */
type State = "waiting" | "starting" | "window" | "closed" | "stopped";

export class BrowserPane {
  #vm: WorkerKernel;
  #wl: Wland | null = null;
  #tab: HTMLElement;
  #status: HTMLElement;
  #text: HTMLElement;
  #button: HTMLButtonElement;
  #state: State = "waiting";
  /** The Browser tab is shown: only then does Firefox get the keyboard. */
  #shown = false;
  #windows = 0;
  /** Windows maximised once already (an app may leave the state later). */
  #maximised = new Set<string>();
  /** A seed-browser start or restart is running. */
  #starting = false;
  #watch: ReturnType<typeof setTimeout> | null = null;
  #shownOnce: () => void = () => {};
  /** Settles when Firefox's first window shows, or its start fails (the pane says so): the top bar then says Ready (boot.ts). */
  readonly windowShown = new Promise<void>((done) => (this.#shownOnce = done));

  private constructor(vm: WorkerKernel, pane: HTMLElement, tab: HTMLElement) {
    this.#vm = vm;
    this.#tab = tab;
    this.#status = pane.querySelector(".firefox")!;
    this.#text = this.#status.querySelector("p")!;
    this.#button = this.#status.querySelector("button")!;
    this.#button.addEventListener("click", () => void this.start());
    // wland gives Firefox every key, Tab too. As in a terminal (wterm), Escape then Tab leaves it:
    // Firefox gets the Escape, and the Tab moves the page's focus on. A capture listener on the
    // pane sees the keys before wland's own, on its input inside the pane.
    let escaped = false;
    pane.addEventListener(
      "keydown",
      (e) => {
        const plain = !e.ctrlKey && !e.altKey && !e.metaKey;
        if (e.key === "Tab" && escaped && plain) {
          e.stopImmediatePropagation();
          this.#wl?.input.blur();
        }
        escaped = e.key === "Escape" && plain && !e.shiftKey;
      },
      { capture: true },
    );
    // An Escape counts only for the Tab straight after it, while Firefox still has the keys.
    pane.addEventListener("focusout", () => (escaped = false));
  }

  /** wland in the pane's container, listening for the guest's relay. */
  static async open(vm: WorkerKernel, o: { pane: HTMLElement; tab: HTMLElement; wasm: string }): Promise<BrowserPane> {
    const pane = new BrowserPane(vm, o.pane, o.tab);
    pane.#show(MSG.browser.waiting);
    pane.#wl = await createWland({
      container: o.pane.querySelector(".wl")!,
      wasm: o.wasm,
      link: createStreamLink(vm.vsock!.listen(WAYLAND_PORT)),
      buffers: shmSource(vm),
      onWindowsChange: () => pane.#windowsChanged(),
      onEvent: (ev) => {
        if (ev.type === "error") console.warn("[wland]", ev.detail);
      },
    });
    void vm.exited.then(() => {
      pane.#set("stopped");
      // Disposing drops every window (and says so to #windowsChanged, which ignores it now).
      const wl = pane.#wl;
      pane.#wl = null;
      wl?.dispose();
    });
    return pane;
  }

  /** The Browser tab was shown or hidden. */
  show(on: boolean): void {
    this.#shown = on;
    if (!on) this.#wl?.input.blur();
    else this.#wl?.windows()[0]?.raise();
  }

  /**
   * While the divider is dragged, Firefox keeps its window's size (the pane clips it or shows
   * its background), then resizes once at the end: resizing it each frame would make it redraw
   * the page each frame.
   */
  hold(on: boolean): void {
    const out = this.#wl?.output;
    if (!out) return;
    if (!on) out.setSize(null);
    else {
      const { width, height } = out.state();
      if (width > 0 && height > 0) out.setSize({ width, height });
    }
  }

  /** Setup did not finish, so Firefox does not start. */
  setupFailed(): void {
    if (this.#state === "waiting") this.#show(MSG.browser.setupFailed);
  }

  /**
   * Starts Firefox: seed-browser start, or restart if Firefox runs without a
   * window. Settles when seed-browser does, not when the window maps.
   */
  async start(o: { fresh?: boolean } = {}): Promise<void> {
    if (this.#starting || this.#gone()) return;
    this.#starting = true;
    this.#set("starting");
    try {
      let command = "start";
      if (!o.fresh && this.#windows === 0 && (await this.#run("status")).stdout.trim() === "running") command = "restart";
      performance.mark(MARK.firefoxStart);
      const r = await this.#run(command);
      if (this.#gone()) return;
      if (r.exitCode !== 0) {
        // seed-browser's own last line says what went wrong (before it, Firefox's log).
        const last = cleanText(r.stderr || r.stdout, 64 * 1024).trim().split("\n").pop() ?? "";
        this.#failed(last.slice(0, 300) || `seed-browser ${command} exited with status ${r.exitCode}`);
        return;
      }
      // Running: its window maps in a few seconds, or it went before it had one.
      if (this.#state === "starting") this.#watchFrom(Date.now(), WATCH_MS);
    } catch (e) {
      if (!this.#gone()) this.#failed(cleanText(e instanceof Error ? e.message : String(e), 300));
    } finally {
      this.#starting = false;
    }
  }

  /** The machine has stopped (a method, so that TypeScript does not narrow the state across awaits). */
  #gone(): boolean {
    return this.#state === "stopped";
  }

  #run(command: string): Promise<ExecResult> {
    return this.#vm.exec(SEED_BROWSER, [command], { user: "root", signal: AbortSignal.timeout(COMMAND_MS) });
  }

  #windowsChanged(): void {
    const wl = this.#wl;
    if (!wl || this.#gone()) return;
    const list = wl.windows();
    // The pane has no taskbar to bring a minimised window back from: it comes straight back.
    for (const w of list) if (w.minimized) w.restore();
    for (const w of list) {
      if (this.#maximised.has(w.key)) continue;
      this.#maximised.add(w.key);
      w.setMaximized(true);
    }
    for (const k of this.#maximised) if (!list.some((w) => w.key === k)) this.#maximised.delete(k);
    if (list.length > 0 && this.#windows === 0) {
      performance.mark(MARK.firefoxWindow);
      this.#set("window");
      this.#shownOnce();
    } else if (list.length === 0 && this.#windows > 0) {
      performance.mark(MARK.firefoxGone);
      // Closed by the student, killed, or restarted by a Check (victim.py): the watch tells
      // which, and the button waits for it (a click now would restart a Check's new Firefox).
      // During the page's own restart the pane keeps saying that Firefox is starting.
      if (!this.#starting) {
        this.#set("closed");
        this.#watchFrom(null, GONE_MS);
      }
    }
    this.#windows = list.length;
    const title = list.find((w) => w.focused)?.title ?? list[0]?.title ?? "";
    if (title) this.#tab.title = title;
    else this.#tab.removeAttribute("title");
    // Keys go to Firefox only while its tab is shown: a window that maps takes the keyboard.
    if (!this.#shown && list.some((w) => w.focused)) wl.input.blur();
  }

  /** Firefox has no window, and nothing of the page's is starting it: the watch asks seed-browser. */
  #watching(): boolean {
    return this.#windows === 0 && !this.#starting && (this.#state === "starting" || this.#state === "closed");
  }

  /**
   * While Firefox has no window: asks seed-browser whether it runs, until a
   * window maps, the page starts Firefox itself, or the machine stops.
   * Running means starting (after a start, or a restart by a Check); stopped
   * means closed, with the button. A Firefox that runs for long without a
   * window gets the button too, which restarts it. A failed ask is tried
   * again later; after a few in a row the button shows anyway.
   * `runningSince`: since when Firefox has run without a window, if known.
   */
  #watchFrom(runningSince: number | null, firstMs: number): void {
    if (this.#watch !== null) clearTimeout(this.#watch);
    let failures = 0;
    const next = (ms: number) => {
      this.#watch = setTimeout(() => void tick(), ms);
    };
    const tick = async () => {
      this.#watch = null;
      if (!this.#watching()) return;
      let running: boolean | null = null;
      try {
        const r = await this.#run("status");
        if (r.exitCode === 0) running = r.stdout.trim() === "running";
      } catch {
        // The answer is unknown: ask again.
      }
      if (!this.#watching()) return;
      if (running === null) {
        failures++;
        if (failures >= WATCH_FAILURES) this.#button.hidden = false;
        next(Math.min(WATCH_MS * 2 ** failures, WATCH_MAX_MS));
        return;
      }
      failures = 0;
      if (!running) {
        runningSince = null;
        this.#set("closed", true);
      } else {
        runningSince ??= Date.now();
        if (Date.now() - runningSince > NO_WINDOW_MS) {
          this.#state = "starting";
          this.#show(MSG.browser.noWindow, true);
        } else {
          this.#set("starting");
        }
      }
      next(WATCH_MS);
    };
    next(firstMs);
  }

  /** `button`: with "closed", Start Firefox shows. */
  #set(state: State, button = false): void {
    this.#state = state;
    if (state === "window") this.#show(null);
    else if (state === "starting") this.#show(MSG.browser.starting);
    else if (state === "closed") this.#show(MSG.browser.closed, button);
    else if (state === "stopped") {
      if (this.#watch !== null) clearTimeout(this.#watch);
      this.#watch = null;
      this.#tab.removeAttribute("title");
      this.#show(MSG.browser.stopped);
    }
  }

  #failed(reason: string): void {
    this.#shownOnce();
    this.#state = "closed";
    this.#show(MSG.browser.failed(reason), true);
  }

  /** The line over the pane, or none (Firefox's window shows). */
  #show(text: string | null, button = false): void {
    this.#status.hidden = text === null;
    this.#text.textContent = text ?? "";
    this.#button.hidden = !button;
  }
}
