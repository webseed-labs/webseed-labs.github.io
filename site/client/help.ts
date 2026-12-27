// Hints and answers (hints and answers spec 4.3), loaded with a dynamic import when a student first
// asks (boot.ts). Each task's row shows its parts in order: the hints, then, after a question, the
// answer. What a student opens can be hidden again, and on a later visit it comes back folded away:
// the row says what was opened, with Show again, so the student can try the task fresh. The parts
// are the build's own HTML (site/help.ts renders them from the lab's Markdown), fetched from this
// site, never guest output: this is the one place the page parses HTML.
import type { Commands } from "./commands.ts";
import { loadLevels, saveLevel } from "./help-store.ts";
import { MSG } from "./messages.ts";
import { LATER } from "./messages-later.ts";

interface Parts {
  hints: string[];
  answer: string;
}

export interface HelpOptions {
  doc: Document;
  /** URL of the lab's help-<hash>.json. */
  url: string;
  labId: string;
  store: Pick<Storage, "getItem" | "setItem">;
  /** Decorates an answer's code blocks with their buttons. */
  commands: Commands;
}

export class Help {
  #o: HelpOptions;
  /** The help, fetched once for the whole page (null until the first request; reset on a failure, to retry). */
  #data: Promise<Record<string, Parts>> | null = null;
  /** The rows whose next part is on its way: a second click before it shows is the same request. */
  #busy = new Set<HTMLElement>();

  static start(o: HelpOptions): Help {
    return new Help(o);
  }

  private constructor(o: HelpOptions) {
    this.#o = o;
    const levels = loadLevels(o.store, o.labId);
    for (const row of this.#rows()) {
      this.#button(row).addEventListener("click", () => void this.advance(row));
      const level = levels[row.dataset.help ?? ""];
      if (level) {
        row.dataset.level = String(level);
        void this.#fold(row, true);
      }
    }
  }

  /** Shows the row's next part: a hint, or the question before the answer. */
  async advance(row: HTMLElement): Promise<void> {
    if (row.querySelector(".help-confirm") || row.querySelector<HTMLElement>(".help-body")!.hidden || this.#busy.has(row)) return;
    this.#busy.add(row);
    const parts = await this.#parts(row);
    this.#busy.delete(row);
    if (!parts) return;
    const level = this.#level(row) + 1;
    if (level > parts.hints.length + 1) return;
    if (level === parts.hints.length + 1) this.#confirm(row, parts);
    else this.#reveal(row, parts, level, true);
  }

  #rows(): HTMLElement[] {
    return [...this.#o.doc.querySelectorAll<HTMLElement>(".help[data-help]")];
  }

  #button(row: HTMLElement): HTMLButtonElement {
    return row.querySelector<HTMLButtonElement>(".help-next")!;
  }

  #level(row: HTMLElement): number {
    return Number(row.dataset.level ?? 0);
  }

  /** The task's number of hints (the build's data-hints). */
  #hints(row: HTMLElement): number {
    return Number(row.dataset.hints) || 1;
  }

  /**
   * Folds the row's opened parts away (Hide, or a past visit's), saying what was opened, or shows
   * them again (Show again): those not yet on the page come without a question, and the first
   * takes the keyboard. Next stays hidden while folded.
   */
  async #fold(row: HTMLElement, on: boolean): Promise<void> {
    const body = row.querySelector<HTMLElement>(".help-body")!;
    const level = this.#level(row);
    const { toggle, before } = this.#toggle(row);
    if (!on) {
      const parts = await this.#parts(row);
      if (!parts) return;
      const shown = body.querySelectorAll(".help-part").length;
      for (let n = shown + 1; n <= Math.min(level, parts.hints.length + 1); n++) this.#reveal(row, parts, n, false);
    }
    // A question before the answer goes with the rest: the next button asks it again.
    row.querySelector(".help-confirm")?.remove();
    body.hidden = on;
    before.textContent = on ? LATER.help.before(level, this.#hints(row)) : "";
    toggle.textContent = on ? LATER.help.show : LATER.help.hide;
    this.#button(row).hidden = on || level > this.#hints(row);
    if (!on) row.querySelector<HTMLElement>(".help-label")?.focus();
  }

  /** The row's Hide / Show again button and its line on what was opened, made on first use. */
  #toggle(row: HTMLElement): { toggle: HTMLButtonElement; before: HTMLElement } {
    const doc = this.#o.doc;
    const body = row.querySelector<HTMLElement>(".help-body")!;
    let toggle = row.querySelector<HTMLButtonElement>(".help-toggle");
    if (!toggle) {
      toggle = doc.createElement("button");
      toggle.type = "button";
      toggle.className = "help-toggle";
      toggle.textContent = LATER.help.hide;
      toggle.addEventListener("click", () => void this.#fold(row, !body.hidden));
      this.#button(row).after(toggle);
      const before = doc.createElement("p");
      before.className = "help-before";
      body.before(before);
    }
    return { toggle, before: row.querySelector<HTMLElement>(".help-before")! };
  }

  /** The task's parts, fetching the help once; null (and the row says why) when they cannot come. */
  async #parts(row: HTMLElement): Promise<Parts | null> {
    const status = row.querySelector(".help-status")!;
    status.textContent = LATER.help.loading;
    this.#data ??= fetch(this.#o.url).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<Record<string, Parts>>;
    });
    try {
      const parts = (await this.#data)[row.dataset.help ?? ""];
      status.textContent = "";
      return parts ?? null;
    } catch {
      this.#data = null;
      status.textContent = MSG.help.failed;
      return null;
    }
  }

  #reveal(row: HTMLElement, parts: Parts, level: number, focus: boolean): void {
    const doc = this.#o.doc;
    const id = row.dataset.help ?? "";
    const answer = level > parts.hints.length;
    const part = doc.createElement("section");
    part.className = `help-part ${answer ? "answer" : "hint"}`;
    const label = doc.createElement("p");
    label.className = "help-label";
    label.id = `help-${id}-${level}`;
    label.tabIndex = -1;
    label.textContent = answer ? LATER.help.answerLabel : LATER.help.hint(level);
    part.setAttribute("aria-labelledby", label.id);
    // The build's own HTML for this part, from this site (not guest output): parsed, not set as a string.
    const body = new DOMParser().parseFromString(answer ? parts.answer : parts.hints[level - 1], "text/html").body;
    part.append(label, ...body.childNodes);
    row.querySelector(".help-body")!.append(part);
    this.#o.commands.add(part);
    row.dataset.level = String(level);
    saveLevel(this.#o.store, this.#o.labId, id, level);
    const button = this.#button(row);
    button.hidden = answer;
    button.textContent = level < parts.hints.length ? LATER.help.next : LATER.help.answer;
    // Once something is open, Hide can fold it away again.
    this.#toggle(row);
    if (focus) label.focus();
  }

  /** Asks, in place of the button, before the answer (spec 4.3). Keep trying is the main answer: the student can still choose. */
  #confirm(row: HTMLElement, parts: Parts): void {
    const doc = this.#o.doc;
    const button = this.#button(row);
    const box = doc.createElement("div");
    box.className = "help-confirm";
    const text = doc.createElement("p");
    text.tabIndex = -1;
    text.textContent = LATER.help.confirm;
    const yes = this.#confirmButton(LATER.help.confirmYes, "", () => {
      box.remove();
      this.#reveal(row, parts, parts.hints.length + 1, true);
    });
    const no = this.#confirmButton(LATER.help.confirmNo, "primary", () => {
      box.remove();
      button.hidden = false;
      button.focus();
    });
    box.append(text, no, yes);
    button.hidden = true;
    button.before(box);
    text.focus();
  }

  #confirmButton(label: string, cls: string, run: () => void): HTMLButtonElement {
    const b = this.#o.doc.createElement("button");
    b.type = "button";
    if (cls) b.className = cls;
    b.textContent = label;
    b.addEventListener("click", run);
    return b;
  }
}
