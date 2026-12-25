// Hints and answers (hints and answers spec 4.3), loaded with a dynamic import when a student first
// asks (boot.ts). Each task's row shows its parts in order: the hints, then, after a question, the
// answer. The parts are the build's own HTML (site/help.ts renders them from the lab's Markdown),
// fetched from this site, never guest output: this is the one place the page parses HTML.
import type { Commands } from "./commands.ts";
import { loadLevels, saveLevel } from "./help-store.ts";
import { MSG } from "./messages.ts";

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

  static start(o: HelpOptions): Help {
    return new Help(o);
  }

  private constructor(o: HelpOptions) {
    this.#o = o;
    const levels = loadLevels(o.store, o.labId);
    for (const row of this.#rows()) {
      this.#button(row).addEventListener("click", () => void this.advance(row));
      const level = levels[row.dataset.help ?? ""];
      if (level) void this.#restore(row, level);
    }
  }

  /** Shows the row's next part: a hint, or the question before the answer. */
  async advance(row: HTMLElement): Promise<void> {
    if (row.querySelector(".help-confirm")) return;
    const parts = await this.#parts(row);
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

  /** Shows again what a past visit revealed, without moving the keyboard or a confirmation. */
  async #restore(row: HTMLElement, level: number): Promise<void> {
    const parts = await this.#parts(row);
    if (!parts) return;
    for (let n = this.#level(row) + 1; n <= Math.min(level, parts.hints.length + 1); n++) this.#reveal(row, parts, n, false);
  }

  /** The task's parts, fetching the help once; null (and the row says why) when they cannot come. */
  async #parts(row: HTMLElement): Promise<Parts | null> {
    const status = row.querySelector(".help-status")!;
    status.textContent = MSG.help.loading;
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
    label.textContent = answer ? MSG.help.answerLabel : MSG.help.hint(level);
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
    button.textContent = level < parts.hints.length ? MSG.help.next : MSG.help.answer;
    if (focus) label.focus();
  }

  /** Asks, in place of the button, before the answer (spec 4.3). */
  #confirm(row: HTMLElement, parts: Parts): void {
    const doc = this.#o.doc;
    const button = this.#button(row);
    const box = doc.createElement("div");
    box.className = "help-confirm";
    const text = doc.createElement("p");
    text.tabIndex = -1;
    text.textContent = MSG.help.confirm;
    const yes = this.#confirmButton(MSG.help.confirmYes, "yes", () => {
      box.remove();
      this.#reveal(row, parts, parts.hints.length + 1, true);
    });
    const no = this.#confirmButton(MSG.help.confirmNo, "", () => {
      box.remove();
      button.hidden = false;
      button.focus();
    });
    box.append(text, yes, no);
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
