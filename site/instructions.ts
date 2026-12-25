// A lab page's instructions (guided instructions spec 4.1, 4.2): a step bar, then one section
// per step (Concepts in a guided lab; the lab environment, or an unguided lab's introduction; then
// each task), each ending with a pager, then SEED's credit. Without JavaScript every step shows
// in order; site/client/steps.ts shows one at a time.
//
// The components (spec 8.2): Concepts opens with an outline of its sections; the lab environment's
// sections are cards, and a list of the tasks follows them; a task opens with its goal; the last
// step ends the lab with Export. site/markdown.ts makes the term cards and the command blocks.
import { isGuided, type Lab } from "../src/lab/load.ts";
import type { Task } from "../src/lab/manifest.ts";
import { MSG } from "./client/messages.ts";
import { esc, labMarkdown, type LabMarkdownContext, type Section } from "./markdown.ts";

interface Step {
  id: string;
  /** The step bar's label: a word, or a task's number. */
  label: string;
  heading: string;
  body: string;
  task?: Task;
}

/** The passed mark in the step bar, drawn (the stylesheet colours it and shows it). */
const TICK = `<svg class="tick" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><circle cx="8" cy="8" r="8"/><path d="M4.5 8.3l2.3 2.3 4.7-4.9"/></svg>`;

/** A step with this many ### sections or more opens with an outline of them. */
const OUTLINE_MIN = 3;

const decode = (data: Uint8Array) => new TextDecoder().decode(data);

/** The outline at the top of a long step: its sections, as links. */
function outline(sections: Section[]): string {
  if (sections.length < OUTLINE_MIN) return "";
  const links = sections.map((s) => `<li><a href="#${esc(s.id)}">${s.html}</a></li>`).join("");
  return `<nav class="outline" aria-label="${esc(MSG.outline)}"><p>${esc(MSG.outline)}</p><ol>${links}</ol></nav>\n`;
}

/**
 * The lab environment's sections as cards. Each ### section is one; what comes before the first
 * stays as it is, and a "Differs from SEED" note at the end follows the cards, then `after`.
 */
function factCards(html: string, after: string): string {
  const parts = html.split(/(?=<h3 id=")/);
  const lead = parts[0].startsWith("<h3 ") ? "" : (parts.shift() ?? "");
  if (parts.length === 0) return html + after;
  const last = parts.length - 1;
  const differs = /<details class="differs">[\s\S]*<\/details>\n?$/.exec(parts[last]);
  if (differs) parts[last] = parts[last].slice(0, differs.index);
  const cards = parts.map((p) => `<section class="fact" aria-labelledby="${/^<h3 id="([^"]+)"/.exec(p)![1]}">\n${p}</section>`).join("\n");
  return `${lead}<div class="facts">\n${cards}\n</div>\n${after}${differs ? differs[0] : ""}`;
}

/** The lab's tasks, each a link to its step, with whether it has a Check. */
function taskList(steps: Step[]): string {
  const items = steps
    .filter((s) => s.task)
    .map((s) => {
      const t = s.task!;
      const check = t.check ? `<span class="has-check">${esc(MSG.taskList.check)}</span>` : "";
      return `<li><a href="#${esc(s.id)}"><span class="num" aria-hidden="true">${esc(s.label)}</span><span class="name">${esc(s.heading)}</span>${check}</a></li>`;
    })
    .join("\n");
  return `<div class="tasklist">\n<h3 id="environment-task-list" tabindex="-1">${esc(MSG.taskList.heading)}</h3>\n<ol>\n${items}\n</ol>\n</div>\n`;
}

export function renderInstructions(lab: Lab): string {
  const m = lab.manifest;
  const guided = isGuided(lab);
  const fileText = (path: string) => {
    const f = lab.files.find((f) => f.path === path);
    if (!f) throw new Error(`${m.id}: no ${path}`);
    return decode(f.data);
  };
  const ctx: LabMarkdownContext = {
    labId: m.id,
    guided,
    figures: new Map(lab.files.filter((f) => f.path.startsWith("figures/")).map((f) => [f.path, decode(f.data)])),
    used: new Set(),
  };

  const steps: Step[] = [];
  let environment: string | null = null;
  if (guided) {
    const learn = labMarkdown(fileText("learn.md"), ctx, { file: `${m.id}/learn.md`, minHeading: 3, step: "concepts" });
    steps.push({ id: "concepts", label: "Concepts", heading: "Concepts", body: outline(learn.sections) + learn.html });
    // The environment's cards need the task list, which needs the tasks: its body is set below.
    environment = labMarkdown(fileText("intro.md"), ctx, { file: `${m.id}/intro.md`, minHeading: 3, step: "environment" }).html;
    steps.push({ id: "environment", label: "Environment", heading: "Lab environment", body: "" });
  } else {
    steps.push({ id: "introduction", label: "Introduction", heading: "Introduction", body: labMarkdown(fileText("intro.md"), ctx, { file: `${m.id}/intro.md` }).html });
  }
  // Hints and answers (hints and answers spec 4.2): every task's row, or none (src/lab/load.ts).
  const hasHelp = lab.files.some((f) => f.path.startsWith("help/"));
  for (const t of m.tasks) {
    const file = lab.files.find((f) => f.path.startsWith(`tasks/${t.id}-`) && f.path.endsWith(".md"));
    if (!file) throw new Error(`${m.id}: no task file for task ${t.id}`);
    const n = Number(t.id);
    const id = `task-${t.id}`;
    // In a guided lab a task's own sections are ### or deeper, below the step's h2; other labs keep SEED's ## subtasks.
    const r = labMarkdown(decode(file.data), ctx, { file: `${m.id}/${file.path}`, minHeading: guided ? 3 : 1, check: t.check, step: guided ? id : undefined });
    const goal = t.goal ? `<div class="goal"><p class="goal-label">${esc(MSG.goal)}</p>\n<p>${esc(t.goal)}</p></div>\n` : "";
    const check = t.check
      ? `<div class="check" data-check="${esc(t.id)}">\n${r.checkNote ? `<div class="check-note">${r.checkNote}</div>\n` : ""}<button type="button" disabled>Check task ${n}</button>\n<div class="result" aria-live="polite"></div>\n</div>\n`
      : "";
    // The page's code shows the row and fills it (site/client/help.ts): new parts go above the button.
    const help = hasHelp
      ? `<div class="help" data-help="${esc(t.id)}" hidden><div class="help-body"></div><p class="help-status" role="status"></p><button type="button" class="help-next">${esc(MSG.help.first)}</button></div>\n`
      : "";
    // A task 0 prepares for the others (SEED numbers it so): the step bar says so in words.
    steps.push({ id, label: n === 0 ? MSG.prep : String(n), heading: `Task ${n}: ${t.title}`, body: goal + r.html + help + check, task: t });
  }
  if (environment !== null) steps[1].body = factCards(environment, taskList(steps));
  for (const path of ctx.figures.keys()) {
    if (!ctx.used.has(path)) throw new Error(`${m.id}/${path}: no lab Markdown shows this figure`);
  }
  // The last step ends the lab: what to keep, and the button that keeps it (shown by the page's code).
  steps[steps.length - 1].body += `<div class="finish">\n<p>${esc(MSG.finish)}</p>\n<button type="button" data-export hidden>Export</button>\n</div>\n`;

  const bar = steps
    .map((s) =>
      s.task
        ? `<li><a class="task${/^[0-9]+$/.test(s.label) ? "" : " word"}" href="#${esc(s.id)}" data-task="${esc(s.task.id)}" title="${esc(s.heading)}"><span aria-hidden="true">${esc(s.label)}</span><span class="sr">${esc(s.heading)}</span><span class="sr" data-state></span>${TICK}</a></li>`
        : `<li><a href="#${esc(s.id)}">${esc(s.label)}</a></li>`,
    )
    .join("\n");
  const link = (s: Step, dir: "back" | "next") =>
    `<a class="${dir}" href="#${esc(s.id)}"><small>${dir === "back" ? "Back" : "Next"}</small><span>${esc(s.heading)}</span></a>`;
  const sections = steps.map((s, i) => {
    const pager = `<div class="pager">${i > 0 ? link(steps[i - 1], "back") : ""}${i < steps.length - 1 ? link(steps[i + 1], "next") : ""}</div>`;
    return `<section class="step${s.task ? " task" : ""}" id="${esc(s.id)}" aria-labelledby="${esc(s.id)}-title">\n<h2 id="${esc(s.id)}-title" tabindex="-1">${esc(s.heading)}</h2>\n${s.body}${pager}\n</section>`;
  });
  const adapted =
    m.status === "adapted"
      ? `\n<p class="note">WebSeed has adapted this lab: some of SEED's tasks are changed or left out, and the "Differs from SEED" notes say which.</p>`
      : "";
  const credit = `<footer class="credit">\n<p>Adapted from SEED Labs' <a href="${esc(m.seed)}">${esc(m.title)}</a>, by Wenliang Du, under CC BY-NC-SA 4.0.</p>${adapted}\n</footer>`;
  return `<nav class="steps" aria-label="Lab steps"><ol>\n${bar}\n</ol></nav>\n${sections.join("\n")}\n${credit}`;
}
