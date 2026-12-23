// The Check buttons (spec 8.5). Each runs checks/NN.sh as root in the guest,
// then shows and keeps the result. Hints are guest output, shown as text only.
import { CHECK_TIMEOUT_MS, TIMEOUT_HINT, checkCommand, checkHint, cleanText } from "../../src/lab/check.ts";
import { checkMeasure } from "./marks.ts";
import { MSG } from "./messages.ts";
import { loadResults, saveResult } from "./results.ts";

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
  /** False when the check timed out or could not run: nothing is stored. */
  finished: boolean;
}

export async function check(vm: CheckRunner, id: string): Promise<CheckOutcome> {
  const [file, args] = checkCommand(id);
  try {
    const r = await vm.exec(file, args, { user: "root", signal: AbortSignal.timeout(CHECK_TIMEOUT_MS) });
    return { passed: r.exitCode === 0, hint: checkHint(r.stdout, r.stderr), finished: true };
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
  #onResult: (taskId: string, passed: boolean) => void;

  constructor(doc: Document, labId: string, store: Pick<Storage, "getItem" | "setItem">, onResult: (taskId: string, passed: boolean) => void = () => {}) {
    this.#doc = doc;
    this.#labId = labId;
    this.#store = store;
    this.#onResult = onResult;
    for (const [id, r] of Object.entries(loadResults(store, labId))) {
      this.#show(id, r.passed ? MSG.check.passed : MSG.check.notYet, r.passed, r.at, "");
      this.#onResult(id, r.passed);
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
    const start = performance.now();
    const outcome = await check(vm, id);
    performance.measure(checkMeasure(id), { start });
    if (outcome.finished) {
      const at = new Date().toISOString();
      try {
        saveResult(this.#store, this.#labId, id, { passed: outcome.passed, at });
      } catch {
        // Storage full or refused: the result is still shown.
      }
      this.#show(id, outcome.passed ? MSG.check.passed : MSG.check.notYet, outcome.passed, at, outcome.hint);
      this.#onResult(id, outcome.passed);
    } else {
      this.#show(id, MSG.check.unfinished, false, null, outcome.hint);
    }
  }

  #show(id: string, label: string, passed: boolean | null, at: string | null, hint: string): void {
    const result = this.#doc.querySelector(`[data-check="${id}"] .result`);
    if (!result) return;
    const status = this.#doc.createElement("span");
    if (passed !== null) status.className = passed ? "passed" : "notyet";
    status.textContent = label;
    const nodes: Node[] = [status];
    if (at) {
      const time = this.#doc.createElement("time");
      time.dateTime = at;
      time.textContent = new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
      nodes.push(time);
    }
    if (hint) {
      const pre = this.#doc.createElement("pre");
      pre.textContent = hint;
      nodes.push(pre);
    }
    result.replaceChildren(...nodes);
  }
}
