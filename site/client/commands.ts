// Code blocks on a lab page: the instructions' command blocks and an answer's blocks (site/markdown.ts
// renders them; spec 8.2, hints and answers spec 4.4). Each gets Copy, which works at once. By kind:
// a command block (.cmd) gets Paste in terminal; an answer's file block (.code.file) gets Save to the
// lab; an answer's Firefox payload (.code.firefox) gets Copy for Firefox. The last three work once the
// lab machine runs. Copy and Paste take only the commands: never a prompt, an author's note, or the
// output shown.
import { MSG } from "./messages.ts";

/** How long a button says what it did. */
const SAID_MS = 2_000;

/** A command block's commands, one per line: each command line's text without its prompt (.p) and note (.n). */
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

/** What the page's buttons do once the lab machine runs (boot.ts wires them). */
export interface Actions {
  paste: Paste;
  /** Saves a file to ~/lab/answers/<name> as seed (hints and answers spec 4.4); throws, with why, on failure. */
  save: (name: string, text: string) => Promise<void>;
  /** Shows the Browser tab and gives Firefox the keyboard (Copy has already put the payload on the clipboard). */
  firefox: () => void;
}

export class Commands {
  #doc: Document;
  #actions: Actions | null = null;
  /** The buttons that need the machine (Paste, Save, Copy for Firefox), to enable and disable together. */
  #machine: HTMLButtonElement[] = [];
  #timers = new Map<HTMLButtonElement, ReturnType<typeof setTimeout>>();

  /** Decorates the code blocks already in the page. */
  static start(doc: Document): Commands {
    const c = new Commands(doc);
    c.add(doc);
    return c;
  }

  private constructor(doc: Document) {
    this.#doc = doc;
  }

  /** Decorates the `.cmd` and `.code` blocks under `root` that have no bar yet (help parts add blocks later). */
  add(root: ParentNode): void {
    for (const block of root.querySelectorAll<HTMLElement>(".cmd, .code")) {
      if (block.querySelector(":scope > .cmd-bar")) continue;
      const bar = this.#doc.createElement("div");
      bar.className = "cmd-bar";
      // What a button did, for screen readers (the button's own text says it for a moment).
      const said = this.#doc.createElement("span");
      said.className = "said";
      said.setAttribute("role", "status");
      bar.append(said);
      const copy = this.#button(MSG.commands.copy, () => void this.#copy(block, copy, said));
      bar.append(copy);
      if (block.classList.contains("cmd")) this.#machineButton(bar, MSG.commands.paste, (b) => this.#pasteFrom(block, b, said));
      else if (block.classList.contains("file")) this.#machineButton(bar, MSG.commands.save, (b) => void this.#save(block, b, said));
      else if (block.classList.contains("firefox")) this.#machineButton(bar, MSG.commands.firefox, (b) => void this.#forFirefox(block, b, said));
      block.prepend(bar);
    }
  }

  /** The machine's buttons work from now on, through `actions`. */
  enable(actions: Actions): void {
    this.#actions = actions;
    for (const b of this.#machine) b.disabled = false;
  }

  disable(): void {
    this.#actions = null;
    for (const b of this.#machine) b.disabled = true;
  }

  #machineButton(bar: HTMLElement, label: string, run: (b: HTMLButtonElement) => void): void {
    const b = this.#button(label, () => run(b));
    b.disabled = this.#actions === null;
    this.#machine.push(b);
    bar.append(b);
  }

  #button(label: string, run: () => void): HTMLButtonElement {
    const b = this.#doc.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.dataset.label = label;
    b.addEventListener("click", run);
    return b;
  }

  /** A command block's commands, or another block's text (without the final newline the build adds). */
  #text(block: HTMLElement): string {
    if (block.classList.contains("cmd")) return commandText(block);
    return (block.querySelector("code")?.textContent ?? "").replace(/\n$/, "");
  }

  /** The button says `short` for a moment; the status line says `long` (or `short`). A new word restarts the moment. */
  #say(button: HTMLButtonElement, said: HTMLElement, short: string, long = short, ms = SAID_MS): void {
    clearTimeout(this.#timers.get(button));
    button.textContent = short;
    said.textContent = long;
    this.#timers.set(
      button,
      setTimeout(() => {
        button.textContent = button.dataset.label ?? "";
        said.textContent = "";
      }, ms),
    );
  }

  /** Selects a block's code, so a student can copy it by hand when the clipboard refuses (prompts and notes are not selectable). */
  #select(block: HTMLElement): void {
    const code = block.querySelector("code");
    const selection = this.#doc.getSelection();
    if (code && selection) selection.selectAllChildren(code);
  }

  async #copy(block: HTMLElement, button: HTMLButtonElement, said: HTMLElement): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.#text(block));
      this.#say(button, said, MSG.commands.copied);
    } catch {
      this.#select(block);
      this.#say(button, said, button.dataset.label ?? "", block.classList.contains("cmd") ? MSG.commands.copyFailed : MSG.commands.copyFailedText);
    }
  }

  #pasteFrom(block: HTMLElement, button: HTMLButtonElement, said: HTMLElement): void {
    const r = this.#actions?.paste(this.#text(block));
    if (!r) return;
    if (r.pasted) this.#say(button, said, button.dataset.label ?? "", MSG.commands.pasted(r.label));
    else this.#say(button, said, MSG.commands.busy, MSG.commands.notPasted(r.label));
  }

  async #save(block: HTMLElement, button: HTMLButtonElement, said: HTMLElement): Promise<void> {
    const name = block.dataset.file ?? "";
    try {
      await this.#actions?.save(name, this.#text(block));
      this.#say(button, said, MSG.commands.savedShort, MSG.commands.saved(name));
    } catch (e) {
      this.#say(button, said, button.dataset.label ?? "", MSG.commands.saveFailed(e instanceof Error ? e.message : String(e)));
    }
  }

  async #forFirefox(block: HTMLElement, button: HTMLButtonElement, said: HTMLElement): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.#text(block));
    } catch {
      this.#select(block);
      this.#say(button, said, button.dataset.label ?? "", MSG.commands.copyFailedText);
      return;
    }
    this.#actions?.firefox();
    this.#say(button, said, MSG.commands.firefoxShort, MSG.commands.firefoxCopied, SAID_MS * 2.5);
  }
}
