// The instructions' command blocks (site/markdown.ts renders them; spec 8.2). Each gets Copy, which
// works at once, and Paste in terminal, which works once the lab machine runs: it puts the
// commands at the terminal's prompt, so the student still reads them there and presses Enter.
// Both take only the commands: never a prompt, an author's note, or the output shown.
import { MSG } from "./messages.ts";

/** How long a button says what it did. */
const SAID_MS = 2_000;

/** A block's commands, one per line: each command line's text without its prompt (.p) and note (.n). */
export function commandText(block: Element): string {
  return [...block.querySelectorAll(".c")]
    .map((line) =>
      [...line.childNodes]
        .filter((n) => !(n.nodeType === 1 && ((n as Element).classList.contains("p") || (n as Element).classList.contains("n"))))
        .map((n) => n.textContent)
        .join(""),
    )
    .join("\n");
}

/** Puts text in a terminal: its label, and whether it went in (null if no terminal can take it). */
export type Paste = (text: string) => { label: string; pasted: boolean } | null;

export class Commands {
  #doc: Document;
  #pastes: HTMLButtonElement[] = [];
  #paste: Paste | null = null;
  #timers = new Map<HTMLButtonElement, ReturnType<typeof setTimeout>>();

  /** Adds the buttons to the page's command blocks; null when it has none. */
  static start(doc: Document): Commands | null {
    const blocks = [...doc.querySelectorAll<HTMLElement>(".cmd")];
    return blocks.length === 0 ? null : new Commands(doc, blocks);
  }

  private constructor(doc: Document, blocks: HTMLElement[]) {
    this.#doc = doc;
    for (const block of blocks) {
      const bar = doc.createElement("div");
      bar.className = "cmd-bar";
      // What a button did, for screen readers (the button's own text says it for a moment).
      const said = doc.createElement("span");
      said.className = "said";
      said.setAttribute("role", "status");
      const copy = this.#button(MSG.commands.copy, () => void this.#copy(block, copy, said));
      const paste = this.#button(MSG.commands.paste, () => this.#pasteFrom(block, paste, said));
      paste.disabled = true;
      this.#pastes.push(paste);
      bar.append(said, copy, paste);
      block.prepend(bar);
    }
  }

  /** Paste in terminal works from now on, through `paste`. */
  enable(paste: Paste): void {
    this.#paste = paste;
    for (const b of this.#pastes) b.disabled = false;
  }

  disable(): void {
    this.#paste = null;
    for (const b of this.#pastes) b.disabled = true;
  }

  #button(label: string, run: () => void): HTMLButtonElement {
    const b = this.#doc.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.dataset.label = label;
    b.addEventListener("click", run);
    return b;
  }

  /** The button says `short` for a moment; the status line says `long` (or `short`). A new word restarts the moment. */
  #say(button: HTMLButtonElement, said: HTMLElement, short: string, long = short): void {
    clearTimeout(this.#timers.get(button));
    button.textContent = short;
    said.textContent = long;
    this.#timers.set(
      button,
      setTimeout(() => {
        button.textContent = button.dataset.label ?? "";
        said.textContent = "";
      }, SAID_MS),
    );
  }

  async #copy(block: HTMLElement, button: HTMLButtonElement, said: HTMLElement): Promise<void> {
    try {
      await navigator.clipboard.writeText(commandText(block));
      this.#say(button, said, MSG.commands.copied);
    } catch {
      // Clipboard refused: select the block, so the student can copy it themselves (prompts and notes cannot be selected).
      const code = block.querySelector("code");
      const selection = this.#doc.getSelection();
      if (code && selection) selection.selectAllChildren(code);
      this.#say(button, said, button.dataset.label ?? "", MSG.commands.copyFailed);
    }
  }

  #pasteFrom(block: HTMLElement, button: HTMLButtonElement, said: HTMLElement): void {
    const r = this.#paste?.(commandText(block));
    if (!r) return;
    if (r.pasted) this.#say(button, said, button.dataset.label ?? "", MSG.commands.pasted(r.label));
    else this.#say(button, said, MSG.commands.busy, MSG.commands.notPasted(r.label));
  }
}
