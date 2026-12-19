// The terminal tabs (spec 8.3). Each tab is one vm.spawn() session: a login
// shell as seed, or `seedsh <host>` as root for a host tab. A `+` opens
// another seed shell.
import { WTerm } from "@wterm/dom";
import type { Pty, WorkerKernel } from "unkernel/web";
import { cleanText } from "../../src/lab/check.ts";
import type { Terminal } from "../../src/lab/manifest.ts";
import { MARK } from "./marks.ts";
import { MSG } from "./messages.ts";
import { Transcript } from "./transcript.ts";

const SEEDSH = "/usr/local/bin/seedsh";
/** A shell prompt at the end of the output: "seed@VM:~$ " or "root@victim:~# ". */
const PROMPT = /[$#] $/;

interface Tab {
  label: string;
  button: HTMLButtonElement;
  pane: HTMLElement;
  term: WTerm;
  transcript: Transcript;
  pty: Pty | null;
}

export class Terminals {
  #doc: Document;
  #vm: WorkerKernel;
  #wasmUrl: string;
  #tabsEl: HTMLElement;
  #panesEl: HTMLElement;
  #add: HTMLButtonElement;
  #tabs: Tab[] = [];
  /** seed shells opened so far (tabs without a host), for the next one's label. */
  #shells = 0;
  #prompted = false;
  #setup: Promise<void> = Promise.resolve();
  #setupSettled = true;

  constructor(doc: Document, vm: WorkerKernel, wasmUrl: string) {
    this.#doc = doc;
    this.#vm = vm;
    this.#wasmUrl = wasmUrl;
    this.#tabsEl = doc.getElementById("tabs")!;
    this.#panesEl = doc.getElementById("panes")!;
    this.#panesEl.replaceChildren();
    this.#add = doc.createElement("button");
    this.#add.type = "button";
    this.#add.className = "add";
    this.#add.textContent = "+";
    this.#add.setAttribute("aria-label", MSG.newTerminal);
    this.#add.addEventListener("click", () => {
      // open() adds the tab before it first waits, so tab i exists at once.
      const i = this.#tabs.length;
      void this.open({ label: "seed@VM" }, `seed@VM (${this.#shells + 1})`);
      this.select(i);
    });
    this.#tabsEl.replaceChildren(this.#add);
    this.#tabsEl.addEventListener("keydown", (e) => this.#arrows(e));
  }

  /**
   * Opens the lab's terminals in order; the first is shown. A host shell needs
   * its host, which setup.sh creates, so host tabs start their shell once
   * `setup` has settled; seed shells start at once.
   */
  async openAll(list: Terminal[], setup: Promise<unknown> = Promise.resolve()): Promise<void> {
    this.#setupSettled = false;
    this.#setup = setup.then(
      () => {},
      () => {},
    );
    void this.#setup.then(() => {
      this.#setupSettled = true;
    });
    await Promise.all(list.map((t) => this.open(t)));
  }

  async open(t: Terminal, label = t.label): Promise<void> {
    const i = this.#tabs.length;
    if (!t.host) this.#shells++;
    const button = this.#doc.createElement("button");
    button.type = "button";
    button.id = `tab-${i}`;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-controls", `pane-${i}`);
    button.textContent = label;
    button.addEventListener("click", () => this.select(i));
    this.#tabsEl.insertBefore(button, this.#add);
    const pane = this.#doc.createElement("div");
    pane.className = "pane";
    pane.id = `pane-${i}`;
    pane.setAttribute("role", "tabpanel");
    pane.setAttribute("aria-labelledby", `tab-${i}`);
    const host = this.#doc.createElement("div");
    host.className = "term";
    pane.append(host);
    this.#panesEl.append(pane);
    const term = new WTerm(host, { wasmUrl: this.#wasmUrl, autoResize: true, cursorBlink: true });
    const tab: Tab = { label, button, pane, term, transcript: new Transcript(), pty: null };
    this.#tabs.push(tab);
    // Show the first tab at once; later tabs open behind the selected one.
    this.select(i === 0 ? 0 : this.#selected());
    await term.init();
    try {
      if (t.host && !this.#setupSettled) {
        this.write(i, `${MSG.waitingForSetup}\n`);
        await this.#setup;
      }
      const { cols, rows } = term;
      const pty = await this.#vm.spawn(t.host ? SEEDSH : undefined, t.host ? [t.host] : [], {
        user: t.host ? "root" : "seed",
        cwd: t.host ? "/root" : "/home/seed",
        cols,
        rows,
        term: "xterm-256color",
      });
      tab.pty = pty;
      // A write to a session that has ended fails; the tab already says it ended.
      term.onData = (data) => void pty.write(data).catch(() => {});
      term.onBinary = (data) => void pty.write(data).catch(() => {});
      term.onResize = (c, r) => {
        if (c > 1 && r > 1) pty.resize(c, r);
      };
      // A resize while spawn was pending had no handler yet.
      if ((term.cols !== cols || term.rows !== rows) && term.cols > 1 && term.rows > 1) pty.resize(term.cols, term.rows);
      void this.#pump(tab, pty);
      const end = () => this.#ended(tab);
      void pty.ended.then(end, end);
    } catch {
      this.#ended(tab);
    }
  }

  select(i: number): void {
    this.#tabs.forEach((t, j) => {
      const on = i === j;
      t.button.setAttribute("aria-selected", String(on));
      t.button.tabIndex = on ? 0 : -1;
      t.pane.hidden = !on;
    });
    this.#tabs[i]?.term.focus();
  }

  /** Writes text (from the page, not from a shell) into tab `i`, and into its transcript. */
  write(i: number, text: string): void {
    const tab = this.#tabs[i];
    if (!tab) return;
    const bytes = new TextEncoder().encode(text.replace(/\r?\n/g, "\r\n"));
    tab.term.write(bytes);
    tab.transcript.add(bytes);
  }

  transcripts(): { label: string; text: string }[] {
    return this.#tabs.map((t) => ({ label: t.label, text: t.transcript.text() }));
  }

  /** Marks every tab as ended (the machine stopped). */
  endAll(): void {
    for (const t of this.#tabs) this.#ended(t);
  }

  #selected(): number {
    return this.#tabs.findIndex((t) => t.button.getAttribute("aria-selected") === "true");
  }

  async #pump(tab: Tab, pty: Pty): Promise<void> {
    const reader = pty.output.getReader();
    const decoder = new TextDecoder();
    // The last few characters of earlier output, so a prompt split across chunks is still seen.
    let tail = "";
    for (;;) {
      const { value, done } = await reader.read().catch(() => ({ value: undefined, done: true as const }));
      if (done || !value) return;
      tab.term.write(value);
      tab.transcript.add(value);
      const text = tail + decoder.decode(value, { stream: true });
      tail = text.slice(-16);
      if (!this.#prompted && PROMPT.test(cleanText(text, Infinity))) {
        this.#prompted = true;
        performance.mark(MARK.prompt);
      }
    }
  }

  #ended(tab: Tab): void {
    if (tab.button.classList.contains("ended")) return;
    tab.button.classList.add("ended");
    this.write(this.#tabs.indexOf(tab), `\n${MSG.sessionEnded}\n`);
  }

  #arrows(e: KeyboardEvent): void {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const n = this.#tabs.length;
    if (n === 0) return;
    const next = (this.#selected() + (e.key === "ArrowRight" ? 1 : n - 1)) % n;
    this.select(next);
    this.#tabs[next].button.focus();
  }
}
