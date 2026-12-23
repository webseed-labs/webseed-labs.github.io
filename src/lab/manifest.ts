// The lab.json contract (spec section 6). parseManifest() checks a parsed
// lab.json and returns it typed, or throws one Error listing every problem.

export type Category = "crypto" | "software" | "network" | "web";
export type Status = "faithful" | "adapted";

export interface Terminal {
  label: string;
  /** A network namespace: the tab opens `seedsh <host>`. */
  host?: string;
  /** Lines shown in a box before the tab's first prompt: what the tab is for, and where to start. `code` is coloured. */
  welcome?: string[];
}

export interface Task {
  /** Two digits: tasks/<id>-*.md and checks/<id>.sh. */
  id: string;
  title: string;
  check: boolean;
  /** One sentence of plain text: what the student achieves in the task (guided instructions spec 3.5). */
  goal?: string;
}

export interface LabManifest {
  id: string;
  title: string;
  category: Category;
  status: Status;
  /** The original lab on seedsecuritylabs.org. */
  seed: string;
  vm: { memoryMiB: number; cpus: number; browser: boolean };
  terminals: Terminal[];
  tasks: Task[];
}

/** Guest memory budget per category (spec section 10). */
export const MEMORY_BUDGET_MIB: Record<Category, number> = { crypto: 512, software: 512, network: 1024, web: 2048 };

const CATEGORIES: readonly string[] = ["crypto", "software", "network", "web"];
const STATUSES: readonly string[] = ["faithful", "adapted"];
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** The main end of a host's veth is "v-<host>", which must fit Linux's 15 characters. */
const HOST = /^[a-z][a-z0-9-]{0,11}$/;
const TASK_ID = /^[0-9]{2}$/;
const WELCOME_LINES = 8;
/** A welcome line: printable text only, since the page adds its own colours. */
const WELCOME_LINE = /^[^\x00-\x1f\x7f-\x9f]{1,200}$/;
/** A task's goal: plain text, 1 to 160 characters, no Markdown (it is shown as text) and no control characters. */
const GOAL = /^[^\x00-\x1f\x7f-\x9f`*[\]<>]{1,160}$/;

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isText(v: unknown): v is string {
  return typeof v === "string" && v.trim() !== "";
}

function isInt(v: unknown): v is number {
  return Number.isInteger(v);
}

export function parseManifest(value: unknown): LabManifest {
  if (!isObject(value)) throw new Error("lab.json: must be an object");
  const problems: string[] = [];
  const bad = (path: string, what: string) => {
    problems.push(`${path}: ${what}`);
  };
  const known = (obj: Record<string, unknown>, keys: string[], prefix: string) => {
    for (const key of Object.keys(obj)) if (!keys.includes(key)) bad(`${prefix}${key}`, "unknown field");
  };

  known(value, ["id", "title", "category", "status", "seed", "vm", "terminals", "tasks"], "");
  const { id, title, category, status, seed, vm, terminals, tasks } = value;
  if (typeof id !== "string" || !ID.test(id)) bad("id", "must be lowercase words joined by hyphens");
  if (!isText(title)) bad("title", "must be a non-empty string");
  if (typeof category !== "string" || !CATEGORIES.includes(category)) bad("category", `must be one of ${CATEGORIES.join(", ")}`);
  if (typeof status !== "string" || !STATUSES.includes(status)) bad("status", `must be one of ${STATUSES.join(", ")}`);
  // A lab with no page on seedsecuritylabs.org links to its directory in SEED's repository, at the pinned commit.
  if (typeof seed !== "string" || /(^|\/)(\.|%2e)(\.|%2e)?(\/|$)/i.test(seed) || !(seed.startsWith("https://seedsecuritylabs.org/") || seed.startsWith("https://github.com/seed-labs/seed-labs/tree/8b961448e7929ff175ded62d9b557a3dcb9c9510/")))
    bad("seed", "must be a https://seedsecuritylabs.org/ URL (or a directory of seed-labs/seed-labs at the pinned commit), with no . or .. path segment");

  if (!isObject(vm)) bad("vm", "must be an object");
  else {
    known(vm, ["memoryMiB", "cpus", "browser"], "vm.");
    const budget = MEMORY_BUDGET_MIB[category as Category];
    if (!isInt(vm.memoryMiB) || vm.memoryMiB < 256) bad("vm.memoryMiB", "must be an integer of at least 256");
    else if (budget !== undefined && vm.memoryMiB > budget) bad("vm.memoryMiB", `must be at most ${budget} for ${category} labs`);
    if (!isInt(vm.cpus) || vm.cpus < 1 || vm.cpus > 4) bad("vm.cpus", "must be an integer from 1 to 4");
    if (typeof vm.browser !== "boolean") bad("vm.browser", "must be true or false");
    else if (vm.browser && isInt(vm.memoryMiB) && vm.memoryMiB < 2048) bad("vm.browser", "needs vm.memoryMiB of at least 2048");
  }

  if (!Array.isArray(terminals) || terminals.length === 0) bad("terminals", "must be a non-empty array");
  else {
    terminals.forEach((t: unknown, i) => {
      const at = `terminals[${i}]`;
      if (!isObject(t)) return bad(at, "must be an object");
      known(t, ["label", "host", "welcome"], `${at}.`);
      if (!isText(t.label)) bad(`${at}.label`, "must be a non-empty string");
      if (t.host !== undefined && (typeof t.host !== "string" || !HOST.test(t.host))) {
        bad(`${at}.host`, "must be a namespace name: a lowercase letter, then up to 11 lowercase letters, digits or hyphens");
      }
      if (t.welcome !== undefined) {
        if (!Array.isArray(t.welcome) || t.welcome.length === 0 || t.welcome.length > WELCOME_LINES) {
          bad(`${at}.welcome`, `must be a list of 1 to ${WELCOME_LINES} lines`);
        } else {
          t.welcome.forEach((line: unknown, j) => {
            if (typeof line !== "string" || !WELCOME_LINE.test(line) || line.trim() === "") {
              bad(`${at}.welcome[${j}]`, "must be plain text of 1 to 200 characters, without control characters");
            }
          });
        }
      }
    });
  }

  if (!Array.isArray(tasks) || tasks.length === 0) bad("tasks", "must be a non-empty array");
  else {
    const seen = new Set<string>();
    tasks.forEach((t: unknown, i) => {
      const at = `tasks[${i}]`;
      if (!isObject(t)) return bad(at, "must be an object");
      known(t, ["id", "title", "check", "goal"], `${at}.`);
      if (typeof t.id !== "string" || !TASK_ID.test(t.id)) bad(`${at}.id`, "must be two digits");
      else if (seen.has(t.id)) bad(`${at}.id`, `duplicate id ${t.id}`);
      else seen.add(t.id);
      if (!isText(t.title)) bad(`${at}.title`, "must be a non-empty string");
      if (typeof t.check !== "boolean") bad(`${at}.check`, "must be true or false");
      if (t.goal !== undefined && (typeof t.goal !== "string" || !GOAL.test(t.goal) || t.goal.trim() !== t.goal)) {
        bad(`${at}.goal`, "must be one sentence of plain text, 1 to 160 characters, without Markdown (` * [ ] < >) or spaces around it");
      }
    });
  }

  if (problems.length > 0) throw new Error(`lab.json:\n  ${problems.join("\n  ")}`);
  return value as unknown as LabManifest;
}
