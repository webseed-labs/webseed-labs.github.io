// The Check buttons (spec 8.5). Each runs checks/NN.sh as root in the guest,
// then shows and keeps the result. Hints are guest output, shown as text only.
// A task without a Check has a button instead that marks it done, kept with the results.
import { CHECK_TIMEOUT_MS, NOT_READY, TIMEOUT_HINT, checkCommand, checkHint, cleanText, notReady } from "../../src/lab/check.ts";
import { localHint } from "./lang.ts";
import { checkMeasure } from "./marks.ts";
import { MSG } from "./messages.ts";
import { dropResult, loadResults, saveResult } from "./results.ts";
import type { Mark } from "./steps.ts";

/** What a check needs of the machine: WorkerKernel fits it. */
export interface CheckRunner {
  exec(
    file: string,
    args: readonly string[],
    opts: { user: string; signal: AbortSignal },
  ): Promise<{ stdout: string; stderr: string; exitCode: number | null }>;
}

export interface CheckOutcome {
  passed: boolean;
  hint: string;
  /** False when the check timed out, could not run, or could not check just now (`notReady`): nothing is stored. */
  finished: boolean;
  /** The lab could not check the work just now (NOT_READY): the student runs the Check again soon. */
  notReady?: true;
}

/**
 * A Check's hint as prose: the guest's scripts wrap their lines at about 80 columns, which a
 * narrower or wider column would break mid-sentence. A blank line, or a line that starts a
 * list item or is indented, keeps its break.
 */
export function reflow(hint: string): string {
  return hint.replace(/([^\n])\n(?![\n\s*\u2022-]|\d+[.)] )/g, "$1 ");
}

/** How long "Checking…" shows before the page says a Check can take longer. */
const SLOW_MS = 3_000;

export async function check(vm: CheckRunner, id: string): Promise<CheckOutcome> {
  const [file, args] = checkCommand(id);
  try {
    const r = await vm.exec(file, args, { user: "root", signal: AbortSignal.timeout(CHECK_TIMEOUT_MS) });
    const hint = checkHint(r.stdout, r.stderr);
    if (r.exitCode !== 0 && notReady(hint)) {
      // victim.py's "still starting" also comes while Firefox's window shows but its page still loads.
      return { passed: false, hint: hint === NOT_READY.STARTING ? MSG.check.starting : hint, finished: false, notReady: true };
    }
    return { passed: r.exitCode === 0, hint, finished: true };
  } catch (e) {
    const aborted = typeof e === "object" && e !== null && (e as { code?: unknown }).code === "ABORTED";
    return { passed: false, hint: aborted ? TIMEOUT_HINT : cleanText(e instanceof Error ? e.message : String(e)), finished: false };
  }
}

export class Checks {
  #doc: Document;
  #labId: string;
  #store: Pick<Storage, "getItem" | "setItem">;
  #vm: CheckRunner | null = null;
  #onResult: (taskId: string, mark: Mark | null, fresh?: boolean) => void;

  constructor(doc: Document, labId: string, store: Pick<Storage, "getItem" | "setItem">, onResult: (taskId: string, mark: Mark | null, fresh?: boolean) => void = () => {}) {
    this.#doc = doc;
    this.#labId = labId;
    this.#store = store;
    this.#onResult = onResult;
    const results = loadResults(store, labId);
    for (const [id, r] of Object.entries(results)) {
      this.#show(id, r.passed ? MSG.check.passed : MSG.check.notYet, r.passed, r.at, r.hint ?? "");
      this.#onResult(id, r.marked ? "done" : r.passed ? "passed" : "notyet");
    }
    // Mark done: kept in this browser, so it works before (and without) the machine.
    for (const box of doc.querySelectorAll<HTMLElement>("[data-done]")) {
      const id = box.dataset.done ?? "";
      const button = box.querySelector("button")!;
      button.setAttribute("aria-pressed", String(results[id]?.marked === true));
      box.hidden = false;
      button.addEventListener("click", () => {
        const on = button.getAttribute("aria-pressed") !== "true";
        if (on) saveResult(store, labId, id, { passed: true, at: new Date().toISOString(), marked: true });
        else dropResult(store, labId, id);
        button.setAttribute("aria-pressed", String(on));
        this.#onResult(id, on ? "done" : null, on);
      });
    }
    for (const box of this.#boxes()) {
      const id = box.dataset.check ?? "";
      box.querySelector("button")?.addEventListener("click", () => void this.#run(id));
    }
  }

  enable(vm: CheckRunner): void {
    this.#vm = vm;
    this.#setButtons(true);
  }

  disable(): void {
    this.#vm = null;
    this.#setButtons(false);
  }

  #boxes(): HTMLElement[] {
    return [...this.#doc.querySelectorAll<HTMLElement>("[data-check]")];
  }

  #setButtons(enabled: boolean): void {
    for (const box of this.#boxes()) {
      const b = box.querySelector("button");
      if (b) b.disabled = !enabled;
    }
  }

  async #run(id: string): Promise<void> {
    const vm = this.#vm;
    const box = this.#doc.querySelector<HTMLElement>(`[data-check="${id}"]`);
    const button = box?.querySelector("button");
    if (!vm || !button || button.disabled) return;
    // One Check at a time: while one runs, every Check button of the lab is off, because Checks that
    // install and purge guard rules would clear each other's.
    this.#setButtons(false);
    try {
      await this.#runOne(vm, id);
    } finally {
      this.#setButtons(this.#vm !== null);
    }
  }

  async #runOne(vm: CheckRunner, id: string): Promise<void> {
    this.#show(id, MSG.check.running, null, null, "");
    const slow = setTimeout(() => this.#show(id, MSG.check.slow, null, null, ""), SLOW_MS);
    const start = performance.now();
    const outcome = await check(vm, id);
    clearTimeout(slow);
    performance.measure(checkMeasure(id), { start });
    if (outcome.finished) {
      const at = new Date().toISOString();
      try {
        saveResult(this.#store, this.#labId, id, { passed: outcome.passed, at, hint: outcome.hint });
      } catch {
        // Storage full or refused: the result is still shown.
      }
      this.#show(id, outcome.passed ? MSG.check.passed : MSG.check.notYet, outcome.passed, at, outcome.hint, true);
      this.#onResult(id, outcome.passed ? "passed" : "notyet", true);
    } else if (outcome.notReady) {
      // Not a result: no mark in the step bar, nothing kept, the last result (if any) still stands in storage.
      this.#show(id, MSG.check.notChecked, null, null, outcome.hint);
    } else {
      this.#show(id, MSG.check.unfinished, false, null, outcome.hint);
    }
  }

  /** `fresh`: a result just now, not one kept from before, so style.css greets a pass with its style's moment. */
  #show(id: string, label: string, passed: boolean | null, at: string | null, hint: string, fresh = false): void {
    const result = this.#doc.querySelector(`[data-check="${id}"] .result`);
    if (!result) return;
    const status = this.#doc.createElement("span");
    if (passed !== null) status.className = passed ? (fresh ? "passed fresh" : "passed") : "notyet";
    // Just now and not there yet, the result and its hint rise in (style.css); a pass has its style's moment.
    if (fresh && !passed) status.setAttribute("data-fresh", "");
    status.textContent = label;
    const nodes: Node[] = [status];
    if (at) {
      const time = this.#doc.createElement("time");
      time.dateTime = at;
      time.textContent = new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
      nodes.push(time);
    }
    if (hint) {
      // Guest text, as text, in the page's own type: its paragraphs and list lines stay (style.css).
      const p = this.#doc.createElement("p");
      p.className = "hint";
      if (fresh) p.setAttribute("data-fresh", "");
      p.textContent = reflow(localHint(hint, (h) => (p.textContent = reflow(h))));
      nodes.push(p);
    }
    result.replaceChildren(...nodes);
  }
}
