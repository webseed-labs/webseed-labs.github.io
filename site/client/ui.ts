// The lab page's status line, banner, notices and top-bar buttons (spec 8.2
// and 12). Everything is set as text, never as HTML.
import { MSG } from "./messages.ts";

export interface BannerAction {
  label: string;
  run: () => void;
}

export class Ui {
  #doc: Document;
  #store: Pick<Storage, "getItem" | "setItem"> | null;

  /** `store` keeps the notices a student has dismissed for good (see notice()). */
  constructor(doc: Document, store: Pick<Storage, "getItem" | "setItem"> | null = null) {
    this.#doc = doc;
    this.#store = store;
  }

  #get(id: string): HTMLElement {
    const el = this.#doc.getElementById(id);
    if (!el) throw new Error(`the page has no #${id}`);
    return el;
  }

  /**
   * The machine's state in the top bar, and in the workspace until the terminals take its place.
   * `bar` is how far a download has got (0 to 1), "busy" (a moving bar) while the page works,
   * or "none" once it has stopped. `detail` (the megabytes so far) goes in the workspace only:
   * the top bar's line is a live region, which a screen reader would read at every change.
   */
  state(text: string, bar: number | "busy" | "none" = "busy", detail = text): void {
    const state = this.#get("state");
    if (state.textContent !== text) state.textContent = text;
    const label = this.#doc.getElementById("boot-text");
    const progress = this.#doc.getElementById("boot-bar") as HTMLProgressElement | null;
    if (!label || !progress) return;
    label.textContent = detail;
    progress.hidden = bar === "none";
    if (typeof bar === "number") {
      progress.max = 1;
      progress.value = Math.min(1, Math.max(0, bar));
    } else {
      progress.removeAttribute("value");
    }
  }

  /** Shows one message in the banner, replacing any earlier one, with optional buttons. */
  banner(text: string, ...actions: BannerAction[]): void {
    const banner = this.#get("banner");
    const message = this.#doc.createElement("span");
    message.textContent = text;
    const buttons = actions.map((a) => {
      const b = this.#doc.createElement("button");
      b.type = "button";
      b.textContent = a.label;
      b.addEventListener("click", a.run);
      return b;
    });
    banner.replaceChildren(message, ...buttons);
    banner.hidden = false;
  }

  clearBanner(): void {
    const banner = this.#get("banner");
    banner.replaceChildren();
    banner.hidden = true;
  }

  /**
   * Adds a notice below the banner. It lasts until the student dismisses it, which a small screen
   * needs. With a `key`, a dismissal is kept, and the notice does not come back.
   */
  notice(text: string, key?: string): void {
    try {
      if (key && this.#store?.getItem(key)) return;
    } catch {
      // Storage refused: show it.
    }
    const box = this.#doc.createElement("div");
    box.className = "notice";
    const p = this.#doc.createElement("p");
    p.setAttribute("role", "status");
    p.textContent = text;
    const close = this.#doc.createElement("button");
    close.type = "button";
    close.className = "dismiss";
    close.setAttribute("aria-label", MSG.dismiss);
    close.textContent = "×";
    close.addEventListener("click", () => {
      box.remove();
      try {
        if (key) this.#store?.setItem(key, "dismissed");
      } catch {
        // Storage refused: it shows again next time.
      }
    });
    box.append(p, close);
    this.#get("banner").after(box);
  }

  button(id: "export" | "reset"): HTMLButtonElement {
    return this.#get(id) as HTMLButtonElement;
  }
}
