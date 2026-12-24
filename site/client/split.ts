// The divider between the instructions and the workspace. Drag it, or focus it and use the arrow
// keys (Shift for bigger steps, Home and End for either end), to give either side more room;
// double-click it to go back to the default. style.css lays the two out side by side (axis x) on a
// wide or landscape screen and one above the other (axis y) on a narrow or portrait one, says
// which in --axis, and keeps either side from getting too small. The page remembers the divider's
// place for each axis, for every lab, in --split-x and --split-y: a percentage of the split.
import { MSG } from "./messages.ts";

export type Axis = "x" | "y";
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const splitKey = (axis: Axis) => `webseed:split-${axis}`;

/** A stored place: a percentage strictly between 0 and 100, else null. */
export function storedSplit(v: string | null): number | null {
  const n = v === null || v === "" ? NaN : Number(v);
  return n > 0 && n < 100 ? n : null;
}

/**
 * The script in a lab page's head: it applies the stored places before the page is first drawn,
 * so the split does not jump when this module loads. Same keys and checks as above.
 */
export const SPLIT_HEAD =
  'try{for(const a of"xy"){const n=+localStorage.getItem("webseed:split-"+a);if(n>0&&n<100)document.documentElement.style.setProperty("--split-"+a,n+"%")}}catch{}';

/** The divider's place after a key press, or null if the key does not move it. */
export function keyedSplit(key: string, axis: Axis, now: number, big: boolean): number | null {
  const step = big ? 10 : 2;
  const clamp = (n: number) => Math.min(100, Math.max(0, n));
  if (key === (axis === "x" ? "ArrowLeft" : "ArrowUp")) return clamp(now - step);
  if (key === (axis === "x" ? "ArrowRight" : "ArrowDown")) return clamp(now + step);
  if (key === "Home") return 0;
  if (key === "End") return 100;
  return null;
}

export class Split {
  #win: Window;
  #root: HTMLElement;
  #store: Store;
  #split: HTMLElement;
  #divider: HTMLElement;
  #panel: HTMLElement;
  #axis: Axis = "x";
  #listeners: Array<(on: boolean) => void> = [];
  /** A place waiting for the next frame, while dragging. */
  #pending: number | null = null;
  #frame = 0;

  /** Starts the page's divider; null when the page has none. */
  static start(doc: Document, win: Window, store: Store): Split | null {
    const split = doc.querySelector<HTMLElement>("main.split");
    const divider = doc.getElementById("divider");
    const panel = doc.getElementById("instructions");
    if (!split || !divider || !panel) return null;
    return new Split(doc, win, store, split, divider, panel);
  }

  private constructor(doc: Document, win: Window, store: Store, split: HTMLElement, divider: HTMLElement, panel: HTMLElement) {
    this.#win = win;
    this.#root = doc.documentElement;
    this.#store = store;
    this.#split = split;
    this.#divider = divider;
    this.#panel = panel;
    // Without this module the divider is only a line.
    divider.setAttribute("role", "separator");
    divider.setAttribute("aria-label", MSG.split.label);
    divider.setAttribute("aria-controls", panel.id);
    divider.setAttribute("aria-valuemin", "0");
    divider.setAttribute("aria-valuemax", "100");
    divider.title = MSG.split.hint;
    divider.tabIndex = 0;
    this.#sync();
    win.addEventListener("resize", () => this.#sync());
    divider.addEventListener("pointerdown", (e) => this.#drag(e));
    divider.addEventListener("dblclick", () => this.reset());
    divider.addEventListener("keydown", (e) => {
      const next = keyedSplit(e.key, this.#axis, this.#share(), e.shiftKey);
      if (next === null) return;
      e.preventDefault();
      this.#place(next);
      this.#save();
    });
  }

  /** Calls `fn(true)` when a drag starts and `fn(false)` when it ends. */
  onDrag(fn: (on: boolean) => void): void {
    this.#listeners.push(fn);
  }

  /** Back to the default place, for this axis. */
  reset(): void {
    this.#root.style.removeProperty(`--split-${this.#axis}`);
    try {
      this.#store.removeItem(splitKey(this.#axis));
    } catch {
      // Site data blocked: the place lasts until the page closes.
    }
    this.#sync();
  }

  /** The instructions' share of the split as drawn, in percent. */
  #share(): number {
    const s = this.#split.getBoundingClientRect();
    const p = this.#panel.getBoundingClientRect();
    const whole = this.#axis === "x" ? s.width : s.height;
    return whole > 0 ? ((this.#axis === "x" ? p.width : p.height) / whole) * 100 : 0;
  }

  /** The axis style.css chose, and the divider's place as drawn, for assistive technology. */
  #sync(): void {
    this.#axis = this.#win.getComputedStyle(this.#split).getPropertyValue("--axis").trim() === "y" ? "y" : "x";
    this.#divider.setAttribute("aria-orientation", this.#axis === "x" ? "vertical" : "horizontal");
    this.#divider.setAttribute("aria-valuenow", String(Math.round(this.#share())));
  }

  /** Moves the divider; style.css keeps it within bounds, and the place kept is where it ends up. */
  #place(percent: number): void {
    const prop = `--split-${this.#axis}`;
    this.#root.style.setProperty(prop, `${percent}%`);
    this.#root.style.setProperty(prop, `${this.#share().toFixed(1)}%`);
    this.#sync();
  }

  #save(): void {
    try {
      this.#store.setItem(splitKey(this.#axis), this.#share().toFixed(1));
    } catch {
      // Site data blocked: the place lasts until the page closes.
    }
  }

  #drag(e: PointerEvent): void {
    if (e.button !== 0 || !e.isPrimary) return;
    e.preventDefault();
    this.#divider.focus();
    const d = this.#divider.getBoundingClientRect();
    // Where on the divider it was grabbed, so it does not jump to the pointer.
    const grab = this.#axis === "x" ? e.clientX - d.left : e.clientY - d.top;
    const before = this.#root.style.getPropertyValue(`--split-${this.#axis}`);
    let cancelled = false;
    const move = (ev: PointerEvent) => {
      const r = this.#split.getBoundingClientRect();
      const whole = this.#axis === "x" ? r.width : r.height;
      const at = this.#axis === "x" ? ev.clientX - r.left : ev.clientY - r.top;
      if (whole > 0) this.#later(((at - grab) / whole) * 100);
    };
    const escape = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      cancelled = true;
      this.#divider.releasePointerCapture(e.pointerId);
    };
    const end = () => {
      this.#divider.removeEventListener("pointermove", move);
      this.#divider.removeEventListener("keydown", escape);
      cancelAnimationFrame(this.#frame);
      this.#pending = null;
      if (cancelled) {
        const prop = `--split-${this.#axis}`;
        if (before) this.#root.style.setProperty(prop, before);
        else this.#root.style.removeProperty(prop);
        this.#sync();
      } else {
        this.#place(this.#share());
        this.#save();
      }
      this.#resizing(false);
    };
    this.#divider.setPointerCapture(e.pointerId);
    this.#divider.addEventListener("pointermove", move);
    this.#divider.addEventListener("keydown", escape);
    this.#divider.addEventListener("lostpointercapture", end, { once: true });
    this.#resizing(true);
  }

  /** At most one move per frame: the terminals refit, and Firefox's window, as the divider moves. */
  #later(percent: number): void {
    const first = this.#pending === null;
    this.#pending = percent;
    if (!first) return;
    this.#frame = requestAnimationFrame(() => {
      if (this.#pending === null) return;
      this.#root.style.setProperty(`--split-${this.#axis}`, `${this.#pending}%`);
      this.#pending = null;
    });
  }

  #resizing(on: boolean): void {
    this.#split.classList.toggle("resizing", on);
    for (const fn of this.#listeners) fn(on);
  }
}
