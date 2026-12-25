// Stored Check results (spec 8.5): localStorage "webseed:<lab-id>:checks",
// holding { "<task id>": { passed, at, hint } }, or { passed: true, at, marked: true } for a task
// without a Check that the student marked done. Only well-formed entries are read back.
export interface StoredResult {
  passed: boolean;
  /** When the check ran (ISO 8601). */
  at: string;
  /** What the Check said (guest text, shown as text), so a student coming back still has it. */
  hint?: string;
  /** The student marked the task done (it has no Check): no Check ran. */
  marked?: true;
}

/** The most of a hint kept (characters): a Check's hint is a sentence or two. */
export const HINT_KEPT = 1000;

export type StoredResults = Record<string, StoredResult>;

const TASK_ID = /^[0-9]{2}$/;

export const resultsKey = (labId: string) => `webseed:${labId}:checks`;

export function loadResults(store: Pick<Storage, "getItem">, labId: string): StoredResults {
  const out: StoredResults = {};
  let raw: unknown;
  try {
    raw = JSON.parse(store.getItem(resultsKey(labId)) ?? "{}");
  } catch {
    return out;
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return out;
  for (const [id, value] of Object.entries(raw)) {
    if (!TASK_ID.test(id) || typeof value !== "object" || value === null) continue;
    const { passed, at, hint, marked } = value as Record<string, unknown>;
    if (typeof passed !== "boolean" || typeof at !== "string" || Number.isNaN(Date.parse(at))) continue;
    out[id] = typeof hint === "string" && hint ? { passed, at, hint: hint.slice(0, HINT_KEPT) } : { passed, at };
    if (marked === true && passed) out[id].marked = true;
  }
  return out;
}

export function saveResult(store: Pick<Storage, "getItem" | "setItem">, labId: string, taskId: string, r: StoredResult): StoredResults {
  if (!TASK_ID.test(taskId)) throw new Error(`bad task id: ${JSON.stringify(taskId)}`);
  const kept: StoredResult = r.hint ? { passed: r.passed, at: r.at, hint: r.hint.slice(0, HINT_KEPT) } : { passed: r.passed, at: r.at };
  if (r.marked && r.passed) kept.marked = true;
  return keep(store, labId, { ...loadResults(store, labId), [taskId]: kept });
}

/** Forgets one task's result (a task the student unmarked). */
export function dropResult(store: Pick<Storage, "getItem" | "setItem">, labId: string, taskId: string): StoredResults {
  const all = loadResults(store, labId);
  delete all[taskId];
  return keep(store, labId, all);
}

function keep(store: Pick<Storage, "setItem">, labId: string, all: StoredResults): StoredResults {
  try {
    store.setItem(resultsKey(labId), JSON.stringify(all));
  } catch {
    // Storage refused (blocked or full): the result shows but is not kept.
  }
  return all;
}

export function clearResults(store: Pick<Storage, "removeItem">, labId: string): void {
  try {
    store.removeItem(resultsKey(labId));
  } catch {
    // Storage refused: there is nothing kept to clear.
  }
}
