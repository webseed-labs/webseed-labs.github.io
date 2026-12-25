// What a student has revealed of each task's help (hints and answers spec 4.3): localStorage
// "webseed:<lab-id>:help", { "<task id>": <level> }. Level 1 is hint 1, up to the task's number
// of hints; one more is the answer. Restored on the next visit, cleared by Reset lab.
const TASK_ID = /^[0-9]{2}$/;
/** A level above this is not one this page wrote (a task has at most two hints and an answer). */
const MAX_LEVEL = 9;

export const helpKey = (labId: string) => `webseed:${labId}:help`;

export function loadLevels(store: Pick<Storage, "getItem">, labId: string): Record<string, number> {
  const out: Record<string, number> = {};
  let raw: unknown;
  try {
    raw = JSON.parse(store.getItem(helpKey(labId)) ?? "{}");
  } catch {
    return out;
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return out;
  for (const [id, level] of Object.entries(raw)) {
    if (TASK_ID.test(id) && typeof level === "number" && Number.isInteger(level) && level > 0 && level <= MAX_LEVEL) out[id] = level;
  }
  return out;
}

export function saveLevel(store: Pick<Storage, "getItem" | "setItem">, labId: string, taskId: string, level: number): void {
  if (!TASK_ID.test(taskId)) return;
  try {
    store.setItem(helpKey(labId), JSON.stringify({ ...loadLevels(store, labId), [taskId]: level }));
  } catch {
    // Storage refused: the part shows, but the next visit starts again.
  }
}

export function clearHelp(store: Pick<Storage, "removeItem">, labId: string): void {
  try {
    store.removeItem(helpKey(labId));
  } catch {
    // Storage refused: there is nothing kept to clear.
  }
}
