// Stored Check results (spec 8.5): localStorage "webseed:<lab-id>:checks",
// holding { "<task id>": { passed, at } }. Only well-formed entries are read back.
export interface StoredResult {
  passed: boolean;
  /** When the check ran (ISO 8601). */
  at: string;
}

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
    const { passed, at } = value as Record<string, unknown>;
    if (typeof passed === "boolean" && typeof at === "string" && !Number.isNaN(Date.parse(at))) out[id] = { passed, at };
  }
  return out;
}

export function saveResult(store: Pick<Storage, "getItem" | "setItem">, labId: string, taskId: string, r: StoredResult): StoredResults {
  if (!TASK_ID.test(taskId)) throw new Error(`bad task id: ${JSON.stringify(taskId)}`);
  const all = { ...loadResults(store, labId), [taskId]: { passed: r.passed, at: r.at } };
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
