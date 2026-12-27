// The terminal tabs (spec 8.3). Each tab is one vm.spawn() session: a login
// shell as seed, or `seedsh <host>` as root for a host tab. Sessions are
// detachable, so a paused machine's tabs come back on them (pause.ts). A `+` opens
// another seed shell; a seed shell's × (or Delete on the tab) closes it and
// hangs up its session. A host tab has no ×: nothing could open it again. A
// closed tab's transcript stays for Export. A web lab's Browser tab (spec 8.4)
// stays after the terminal tabs. Opening tabs never moves the keyboard focus:
// the student may be reading, or tabbing through the page, while they open.
import type { WTerm } from "@wterm/dom";
import type { Pty, WorkerKernel } from "unkernel/web";
import { cleanText } from "../../src/lab/check.ts";
import type { Terminal } from "../../src/lab/manifest.ts";
import { lineRows } from "./lang.ts";
import { MARK } from "./marks.ts";
import { MSG } from "./messages.ts";
import { Transcript } from "./transcript.ts";
import { welcomeBanner } from "./welcome.ts";

const SEEDSH = "/usr/local/bin/seedsh";
/** A shell prompt at the end of the output: "seed@VM:~$ " or "root@victim:~# ". */
const PROMPT = /[$#] $/;

/** A web lab's Browser tab, rendered hidden by site/render.ts. */
interface BrowserTab {
  item: HTMLElement;
  button: HTMLButtonElement;
  pane: HTMLElement;
  shown: boolean;
  onShow: (on: boolean) => void;
}

/** An open tab, as a Pause keeps it: its session's id, for attach() in the resumed machine. */
export interface SavedTab {
  label: string;
  host?: string;
  id: string;
}

interface Tab {
  label: string;
  /** A host's root shell (seedsh), which stays open. */
  host?: string;
  /** The tab and its close button. */
  item: HTMLElement;
  button: HTMLButtonElement;
  pane: HTMLElement;
  term: WTerm;
  transcript: Transcript;
  pty: Pty | null;
  /** term.init(): the terminal is destroyed only after it. */
  ready: Promise<unknown>;
  closed: boolean;
  /** The last key sent to the shell was a lone Escape, as when the student left with Escape then Tab. */
  escHeld: boolean;
}

export class Terminals {
  #doc: Document;
  /** The tab last selected to take the keyboard: wterm's own focus as it starts is kept only for it. */
  #focusNext: Tab | null = null;
  #vm: WorkerKernel;
  /** The terminal's class: boot.ts imports it after the page's own code has run. */
  #WTerm: typeof WTerm;
  #wasmUrl: string;
  /** The lab's title, for the welcome boxes. */
  #title: string;
  #tabsEl: HTMLElement;
  #panesEl: HTMLElement;
  #add: HTMLButtonElement;
  /** Every tab opened, closed ones included, in order: index i is #tab-i. */
  #tabs: Tab[] = [];
  /** seed shells opened so far (tabs without a host), for the next one's label. */
  #shells = 0;
  #prompted = false;
  #promptedOnce: () => void = () => {};
  /** Settles when the first terminal shows its first prompt (MARK.prompt). */
  readonly prompted = new Promise<void>((done) => (this.#promptedOnce = done));
  #setup: Promise<void> = Promise.resolve();
  #setupSettled = true;
  #browser: BrowserTab | null = null;
  /** The terminal tab shown last, also while the Browser tab is: commands are pasted into it. */
  #last = 0;
  /** The machine is pausing or paused: its sessions' ends are not news. */
  paused = false;

  constructor(doc: Document, vm: WorkerKernel, wterm: typeof WTerm, wasmUrl: string, title: string) {
    this.#doc = doc;
    this.#vm = vm;
    this.#WTerm = wterm;
    this.#wasmUrl = wasmUrl;
    this.#title = title;
    this.#tabsEl = doc.getElementById("tabs")!;
    this.#panesEl = doc.getElementById("panes")!;
    const button = doc.getElementById("tab-browser") as HTMLButtonElement | null;
    const pane = doc.getElementById("pane-browser");
    if (button?.parentElement && pane) {
      this.#browser = { item: button.parentElement, button, pane, shown: false, onShow: () => {} };
      button.addEventListener("click", () => this.selectBrowser());
    }
    this.#panesEl.replaceChildren(...(this.#browser ? [this.#browser.pane] : []));
    this.#add = doc.createElement("button");
    this.#add.type = "button";
    this.#add.className = "add";
    this.#add.textContent = "+";
    this.#add.setAttribute("aria-label", MSG.newTerminal);
    this.#add.title = MSG.newTerminal;
    this.#add.addEventListener("click", () => {
      // open() adds the tab before it first waits, so tab i exists at once.
      const i = this.#tabs.length;
      void this.open({ label: "seed@VM" }, `seed@VM (${this.#shells + 1})`);
      this.select(i);
    });
    const keys = [...this.#tabsEl.querySelectorAll(".keys")];
    this.#tabsEl.replaceChildren(...(this.#browser ? [this.#browser.item] : []), this.#add, ...keys);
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

  /** A paused machine's tabs again, each on its session (`shown`: the one shown at the Pause). */
  async resume(tabs: SavedTab[], shown: number): Promise<void> {
    await Promise.all(tabs.map((s) => this.open(s, s.label, s.id)));
    this.select(shown, false);
  }

  /** The open tabs' sessions, and which of them is shown, for a Pause. */
  saved(): { tabs: SavedTab[]; shown: number } {
    const open = this.#tabs.filter((t) => !t.closed && t.pty?.sessionId);
    return { tabs: open.map((t) => ({ label: t.label, host: t.host, id: t.pty!.sessionId! })), shown: Math.max(0, open.indexOf(this.#tabs[this.#last]!)) };
  }

  /** `session`: a paused machine's session to take over, in place of a new one. */
  async open(t: Terminal, label = t.label, session?: string): Promise<void> {
    const i = this.#tabs.length;
    if (!t.host) this.#shells++;
    const button = this.#doc.createElement("button");
    button.type = "button";
    button.id = `tab-${i}`;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-controls", `pane-${i}`);
    button.textContent = label;
    button.addEventListener("click", () => this.select(i));
    const item = this.#doc.createElement("span");
    item.className = "tab";
    item.setAttribute("role", "presentation");
    item.append(button);
    if (!t.host) {
      const close = this.#doc.createElement("button");
      close.type = "button";
      close.className = "close";
      close.tabIndex = -1; // the keyboard closes the focused tab with Delete
      close.textContent = "×";
      close.setAttribute("aria-label", MSG.closeTerminal(label));
      close.addEventListener("click", () => this.close(i));
      item.append(close);
    }
    this.#tabsEl.insertBefore(item, this.#browser?.item ?? this.#add);
    const pane = this.#doc.createElement("div");
    pane.className = "pane";
    pane.id = `pane-${i}`;
    pane.setAttribute("role", "tabpanel");
    pane.setAttribute("aria-labelledby", `tab-${i}`);
    const host = this.#doc.createElement("div");
    host.className = "term";
    // wterm names its input after this (rather than "Terminal").
    host.setAttribute("aria-label", MSG.terminalName(label));
    pane.append(host);
    this.#panesEl.append(pane);
    const term = new this.#WTerm(host, { wasmUrl: this.#wasmUrl, autoResize: true, cursorBlink: true });
    const before = this.#doc.activeElement;
    // wterm focuses its input as it starts: the keyboard goes back where it was, unless this tab was
    // selected to take it (the + tab).
    const ready = term.init().then(() => {
      const now = this.#doc.activeElement;
      if (this.#focusNext === tab || !(now instanceof HTMLElement) || !host.contains(now)) return;
      if (before instanceof HTMLElement && before !== this.#doc.body && before.isConnected) before.focus({ preventScroll: true });
      else now.blur();
    });
    const tab: Tab = { label, host: t.host, item, button, pane, term, transcript: new Transcript(), pty: null, ready, closed: false, escHeld: false };
    this.#tabs.push(tab);
    // Show the first tab at once; later tabs open behind the selected one. Neither takes the focus.
    if (this.#browser?.shown) this.selectBrowser();
    else this.select(i === 0 ? 0 : this.#selected(), false);
    await ready;
    if (t.welcome && !tab.closed && !session) {
      // Screen only: the box is not the student's work, so the transcript leaves it out.
      term.write(new TextEncoder().encode(welcomeBanner({ title: this.#title, label, lines: t.welcome, cols: term.cols })));
    }
    try {
      if (t.host && !this.#setupSettled) {
        this.write(i, `${MSG.waitingForSetup}\n`);
        await this.#setup;
        // The line is out of date now: off the screen with it (the transcript keeps it).
        if (!tab.closed) term.write(new TextEncoder().encode(`\x1b[${lineRows(MSG.waitingForSetup, term.cols)}A\r\x1b[J`));
      }
      if (tab.closed) return;
      const { cols, rows } = term;
      const pty = await (session
        ? this.#vm.attach(session, { cols, rows })
        : this.#vm.spawn(t.host ? SEEDSH : undefined, t.host ? [t.host] : [], {
            user: t.host ? "root" : "seed",
            cwd: t.host ? "/root" : "/home/seed",
            cols,
            rows,
            term: "xterm-256color",
            detachable: true,
          }));
      tab.pty = pty;
      // Closed while the session was starting.
      if (tab.closed) {
        void pty.close().catch(() => {});
        return;
      }
      // A write to a session that has ended fails; the tab already says it ended.
      term.onData = (data) => {
        tab.escHeld = data === "\x1b";
        void pty.write(data).catch(() => {});
      };
      term.onBinary = (data) => {
        tab.escHeld = false;
        void pty.write(data).catch(() => {});
      };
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

  /**
   * Closes tab `i`: hangs up its session, removes the tab and, if it was
   * shown, shows the tab after it, or else the one before. Its transcript is
   * kept for Export.
   */
  close(i: number): void {
    const tab = this.#tabs[i];
    if (!tab || tab.closed) return;
    const next = this.#neighbour(i);
    const wasSelected = tab.button.getAttribute("aria-selected") === "true";
    tab.closed = true;
    tab.transcript.add(new TextEncoder().encode(`\r\n${MSG.terminalClosed}\r\n`));
    void tab.pty?.close().catch(() => {});
    tab.item.remove();
    tab.pane.remove();
    void tab.ready.then(
      () => tab.term.destroy(),
      () => {},
    );
    if (!wasSelected) return;
    if (next !== undefined) this.select(next);
    else if (this.#browserVisible()) this.selectBrowser();
    else this.#add.focus();
  }

  /** Shows terminal tab `i`, and gives it the keyboard unless `focus` is false. */
  select(i: number, focus = true): void {
    if (this.#tabs[i]) this.#last = i;
    this.#tabs.forEach((t, j) => {
      const on = i === j;
      t.button.setAttribute("aria-selected", String(on));
      t.button.tabIndex = on ? 0 : -1;
      t.pane.hidden = !on;
    });
    const b = this.#browser;
    if (b && this.#tabs[i]) {
      b.button.setAttribute("aria-selected", "false");
      b.button.tabIndex = -1;
      b.pane.hidden = true;
      if (b.shown) {
        b.shown = false;
        b.onShow(false);
      }
    }
    if (focus) {
      this.#focusNext = this.#tabs[i] ?? null;
      this.#tabs[i]?.term.focus();
    }
  }

  /** The terminal to paste into or to focus: the one shown last, else the first still open. */
  #terminal(): Tab | null {
    const usable = (t: Tab | undefined) => t && !t.closed && t.pty && !t.button.classList.contains("ended");
    const last = this.#tabs[this.#last];
    return usable(last) ? last! : (this.#tabs.find(usable) ?? null);
  }

  /** Shows the terminal (see #terminal) and gives it the keyboard; false if there is none. */
  focusTerminal(): boolean {
    const tab = this.#terminal();
    if (!tab) return false;
    this.select(this.#tabs.indexOf(tab));
    return true;
  }

  /**
   * Puts `text` at the terminal's prompt as a paste, shows that terminal and focuses it, so the
   * student reads it there and presses Enter to run it. Where the shell takes bracketed paste
   * (bash does), nothing runs before that Enter. Returns the terminal's label, or null if none is open.
   */
  paste(text: string): { label: string; pasted: boolean } | null {
    const tab = this.#terminal();
    if (!tab?.pty) return null;
    this.select(this.#tabs.indexOf(tab));
    // As wterm's own paste does: no ESC, so the text cannot end the bracketed paste early.
    const safe = text.replace(/\x1b/g, "");
    // Bash at its prompt asks for a bracketed paste, which it holds until Enter. Without one, each
    // line would run as it arrives, so only a single line goes to whatever is reading the terminal.
    const bracketed = tab.term.bridge?.bracketedPaste() ?? false;
    if (!bracketed && safe.includes("\n")) return { label: tab.label, pasted: false };
    // After Escape then Tab (the way out of a terminal) the shell still holds that Escape, as the start
    // of a Meta key: the paste's own ESC would complete it, and the rest would be typed, its lines run.
    // Ctrl-G first ends it (readline's Meta-Ctrl-G, abort) and leaves the line as it was.
    const lead = bracketed && tab.escHeld ? "\x07" : "";
    tab.escHeld = false;
    void tab.pty.write(bracketed ? `${lead}\x1b[200~${safe}\x1b[201~` : safe).catch(() => {});
    return { label: tab.label, pasted: true };
  }

  /** Shows the Browser tab, after the terminal tabs; returns its pane (null if the lab has none). */
  showBrowserTab(): HTMLElement | null {
    if (!this.#browser) return null;
    this.#browser.item.hidden = false;
    return this.#browser.pane;
  }

  /** Calls `onShow` whenever the Browser tab is shown or hidden, and now with whether it is shown. */
  onBrowserShow(onShow: (on: boolean) => void): void {
    if (!this.#browser) return;
    this.#browser.onShow = onShow;
    onShow(this.#browser.shown);
  }

  /** Shows the Browser tab's pane. */
  selectBrowser(): void {
    const b = this.#browser;
    if (!b) return;
    for (const t of this.#tabs) {
      t.button.setAttribute("aria-selected", "false");
      t.button.tabIndex = -1;
      t.pane.hidden = true;
    }
    b.button.setAttribute("aria-selected", "true");
    b.button.tabIndex = 0;
    b.pane.hidden = false;
    if (!b.shown) {
      b.shown = true;
      b.onShow(true);
    }
  }

  /** Writes text (from the page, not from a shell) into tab `i`, and into its transcript. */
  write(i: number, text: string): void {
    const tab = this.#tabs[i];
    if (!tab) return;
    const bytes = new TextEncoder().encode(text.replace(/\r?\n/g, "\r\n"));
    if (!tab.closed) tab.term.write(bytes);
    tab.transcript.add(bytes);
  }

  transcripts(): { label: string; text: string }[] {
    return this.#tabs.map((t) => ({ label: t.label, text: t.transcript.text() }));
  }

  /** Marks every tab as ended (the machine stopped). */
  endAll(): void {
    for (const t of this.#tabs) this.#ended(t);
  }

  #browserVisible(): boolean {
    return this.#browser !== null && !this.#browser.item.hidden;
  }

  #openIndices(): number[] {
    return this.#tabs.flatMap((t, i) => (t.closed ? [] : [i]));
  }

  /** The open tab after `i`, or else the one before; undefined if `i` is the only one. */
  #neighbour(i: number): number | undefined {
    const open = this.#openIndices();
    return open.find((j) => j > i) ?? open.filter((j) => j < i).pop();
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
      if (done || !value || tab.closed) return;
      tab.term.write(value);
      tab.transcript.add(value);
      const text = tail + decoder.decode(value, { stream: true });
      tail = text.slice(-16);
      if (!this.#prompted && PROMPT.test(cleanText(text, Infinity))) {
        this.#prompted = true;
        performance.mark(MARK.prompt);
        this.#promptedOnce();
      }
    }
  }

  #ended(tab: Tab): void {
    if (this.paused || tab.closed || tab.button.classList.contains("ended")) return;
    tab.button.classList.add("ended");
    this.write(this.#tabs.indexOf(tab), `\n${MSG.sessionEnded}\n`);
  }

  /** The tab list's keys: arrows move between tabs, Delete closes the focused one. */
  #arrows(e: KeyboardEvent): void {
    const at = this.#tabs.findIndex((t) => t.button === e.target);
    if (e.key === "Delete" && at >= 0 && !this.#tabs[at].host) {
      e.preventDefault();
      const next = this.#neighbour(at);
      this.close(at);
      if (next === undefined) {
        (this.#browser?.shown ? this.#browser.button : this.#add).focus();
      } else {
        this.select(next);
        this.#tabs[next].button.focus();
      }
      return;
    }
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    // The Browser tab, if shown, comes after the terminal tabs.
    const order: (number | "browser")[] = [...this.#openIndices(), ...(this.#browserVisible() ? ["browser" as const] : [])];
    const n = order.length;
    if (n === 0) return;
    const k = order.indexOf(this.#browser?.shown ? "browser" : this.#selected());
    const next = order[(k + (e.key === "ArrowRight" ? 1 : n - 1)) % n];
    if (next === "browser") {
      this.selectBrowser();
      this.#browser!.button.focus();
    } else {
      this.select(next);
      this.#tabs[next].button.focus();
    }
  }
}
