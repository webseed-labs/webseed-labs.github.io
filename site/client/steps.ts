// The instructions' steps (guided instructions spec 4.3). Without this module every step shows
// in order. With it, one step shows at a time: the one the URL's hash names (or holds), else the
// one last shown in this lab, else the first. Steps not shown are hidden="until-found", so
// find-in-page still searches them and opens the step that holds a match. The step bar (and the
// task lists) mark each task's last Check result, or that the student marked it done.
import { MSG } from "./messages.ts";

export const stepKey = (labId: string) => `webseed:${labId}:step`;

/** A task's mark: its last Check passed or not yet, or the student marked it done (a task without a Check). */
export type Mark = "passed" | "notyet" | "done";

/** A task that counts as done: passed, or marked done. */
const done = (r: string | null | undefined): boolean => r === "passed" || r === "done";

/** The step to open first: the hash's, else the saved one, else the first. */
export function initialStep(ids: readonly string[], fromHash: string | null, saved: string | null): string {
  if (fromHash !== null && ids.includes(fromHash)) return fromHash;
  if (saved !== null && ids.includes(saved)) return saved;
  return ids[0];
}

/** The step bar's link into view, when the bar is one row that scrolls sideways (style.css). */
function reveal(link: HTMLElement): void {
  const row = link.closest("ol");
  if (!row || row.scrollWidth <= row.clientWidth) return;
  const r = row.getBoundingClientRect();
  const l = link.getBoundingClientRect();
  const margin = 32; // clear of the faded ends
  if (l.left < r.left + margin) row.scrollLeft -= r.left + margin - l.left;
  else if (l.right > r.right - margin) row.scrollLeft += l.right - (r.right - margin);
}

export class Steps {
  #doc: Document;
  #win: Window;
  #key: string;
  #store: Pick<Storage, "getItem" | "setItem">;
  #article: HTMLElement;
  #sections: HTMLElement[];
  #current: string | null = null;

  /** Starts the steps of the page's instructions; null when the page has none. */
  static start(doc: Document, win: Window, labId: string, store: Pick<Storage, "getItem" | "setItem">): Steps | null {
    const article = doc.querySelector<HTMLElement>("article.instructions");
    const sections = [...doc.querySelectorAll<HTMLElement>("article.instructions > section.step")];
    if (!article || sections.length === 0) return null;
    return new Steps(doc, win, labId, store, article, sections);
  }

  private constructor(doc: Document, win: Window, labId: string, store: Pick<Storage, "getItem" | "setItem">, article: HTMLElement, sections: HTMLElement[]) {
    this.#doc = doc;
    this.#win = win;
    this.#key = stepKey(labId);
    this.#store = store;
    this.#article = article;
    this.#sections = sections;
    for (const s of sections) s.addEventListener("beforematch", () => {
      this.#show(s.id);
      this.#name(s.id);
    });
    win.addEventListener("hashchange", () => this.#follow());
    // The last step's progress list is the Lab environment step's task list, copied (instructions.ts).
    const progress = doc.querySelector<HTMLElement>(".tasklist[data-progress]");
    const list = doc.querySelector("#environment-task-list + ol");
    if (progress && list) {
      progress.append(list.cloneNode(true));
      progress.hidden = false;
    }
    const { step, target } = this.#fromHash();
    let saved: string | null = null;
    try {
      saved = store.getItem(this.#key);
    } catch {
      // Storage refused: open the first step.
    }
    const first = initialStep(sections.map((s) => s.id), step, saved);
    this.#show(first, step !== null);
    // A hash inside a step stays; otherwise the URL names the step shown, so Back returns to it.
    if (step === null) this.#name(first);
    if (target) target.scrollIntoView({ block: "start" });
    else if (step !== null) this.#toTop();
  }

  /**
   * Marks a task in the step bar and the task lists: its last Check result, marked done, or nothing (null).
   * A fresh mark (a Check just now, or marked done just now) is flagged for style.css's moment, and the step
   * bar is flagged complete when it finishes the lab's every task; marks kept from before are not greeted.
   */
  mark(taskId: string, result: Mark | null, fresh = false): void {
    for (const link of this.#doc.querySelectorAll<HTMLElement>(`a[data-task="${taskId}"]`)) {
      if (result) link.dataset.result = result;
      else delete link.dataset.result;
      link.removeAttribute("data-fresh");
      if (fresh && done(result)) {
        void link.offsetWidth; // a second pass replays the moment
        link.dataset.fresh = "";
      }
      const state = link.querySelector("[data-state]");
      if (state) state.textContent = result ? MSG.steps[result] : "";
    }
    if (fresh || !done(result)) {
      const tasks = [...this.#doc.querySelectorAll<HTMLElement>(".steps a[data-task]")];
      this.#doc.querySelector(".steps")?.toggleAttribute("data-complete", tasks.length > 0 && tasks.every((t) => done(t.dataset.result)));
    }
  }

  /** The step the hash names or holds, and the element it names inside that step (null for the step itself). */
  #fromHash(): { step: string | null; target: HTMLElement | null } {
    let id = "";
    try {
      id = decodeURIComponent(this.#win.location.hash.slice(1));
    } catch {
      // A malformed hash names nothing.
    }
    const el = id ? this.#doc.getElementById(id) : null;
    const section = el?.closest<HTMLElement>("section.step") ?? null;
    if (!el || !section || !this.#sections.includes(section)) return { step: null, target: null };
    return { step: section.id, target: el === section ? null : el };
  }

  /** A new hash (a step bar or pager link, or the browser's Back): show its step and move focus to it. */
  #follow(): void {
    const { step, target } = this.#fromHash();
    if (step === null) return;
    this.#show(step);
    if (target) target.scrollIntoView({ block: "start" });
    else this.#toTop();
    // A section's heading (an outline's link) takes the focus if it can; else the step's own heading.
    const focus = target?.hasAttribute("tabindex") ? target : this.#doc.getElementById(`${step}-title`);
    focus?.focus({ preventScroll: true });
  }

  /** Makes the URL's hash name the step shown, without a history entry, a scroll or a hashchange. */
  #name(id: string): void {
    try {
      this.#win.history.replaceState(this.#win.history.state, "", `#${id}`);
    } catch {
      // Refused: the URL stays as it is.
    }
  }

  /** A step shown after the first comes in from the side the student moved to (style.css); the first, as the page opens, is simply there. */
  #show(id: string, save = true): void {
    const was = this.#sections.findIndex((s) => s.id === this.#current);
    this.#sections.forEach((s, i) => {
      if (s.id === id) {
        s.removeAttribute("hidden");
        if (was >= 0 && i !== was) s.setAttribute("data-enter", i > was ? "next" : "back");
      } else {
        s.setAttribute("hidden", "until-found");
        s.removeAttribute("data-enter");
      }
    });
    this.#current = id;
    for (const a of this.#doc.querySelectorAll<HTMLAnchorElement>("nav.steps a")) {
      if (a.getAttribute("href") === `#${id}`) {
        a.setAttribute("aria-current", "step");
        reveal(a);
      } else a.removeAttribute("aria-current");
    }
    if (!save) return;
    try {
      this.#store.setItem(this.#key, id);
    } catch {
      // Storage refused: the step is not remembered.
    }
  }

  /** The new step's top into view: the pane scrolls (style.css), or else the page does. */
  #toTop(): void {
    const a = this.#article;
    const overflow = this.#win.getComputedStyle(a).overflowY;
    if (overflow === "auto" || overflow === "scroll") a.scrollTop = 0;
    else if (a.getBoundingClientRect().top < 0) a.scrollIntoView({ block: "start" });
  }
}
