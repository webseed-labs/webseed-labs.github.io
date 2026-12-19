// The lab page's status line, banner, notices and top-bar buttons (spec 8.2
// and 12). Everything is set as text, never as HTML.
export interface BannerAction {
  label: string;
  run: () => void;
}

export class Ui {
  #doc: Document;

  constructor(doc: Document) {
    this.#doc = doc;
  }

  #get(id: string): HTMLElement {
    const el = this.#doc.getElementById(id);
    if (!el) throw new Error(`the page has no #${id}`);
    return el;
  }

  /** The machine's state in the top bar. */
  state(text: string): void {
    this.#get("state").textContent = text;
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

  /** Adds a lasting notice below the banner. */
  notice(text: string): void {
    const p = this.#doc.createElement("p");
    p.className = "notice";
    p.setAttribute("role", "status");
    p.textContent = text;
    this.#get("banner").after(p);
  }

  button(id: "export" | "reset"): HTMLButtonElement {
    return this.#get(id) as HTMLButtonElement;
  }
}
