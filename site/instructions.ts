// A lab page's instructions (guided instructions spec 4.1, 4.2): a step bar, then one section
// per step (Concepts in a guided lab; the lab environment, or an unguided lab's introduction; then
// each task), each ending with a pager, then SEED's credit. Without JavaScript every step shows
// in order; site/client/steps.ts shows one at a time.
import { isGuided, type Lab } from "../src/lab/load.ts";
import type { Task } from "../src/lab/manifest.ts";
import { esc, labMarkdown, type LabMarkdownContext } from "./markdown.ts";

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

const decode = (data: Uint8Array) => new TextDecoder().decode(data);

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
  if (guided) {
    steps.push({ id: "concepts", label: "Concepts", heading: "Concepts", body: labMarkdown(fileText("learn.md"), ctx, { file: `${m.id}/learn.md`, minHeading: 3 }).html });
    steps.push({ id: "environment", label: "Environment", heading: "Lab environment", body: labMarkdown(fileText("intro.md"), ctx, { file: `${m.id}/intro.md`, minHeading: 3 }).html });
  } else {
    steps.push({ id: "introduction", label: "Introduction", heading: "Introduction", body: labMarkdown(fileText("intro.md"), ctx, { file: `${m.id}/intro.md` }).html });
  }
  for (const t of m.tasks) {
    const file = lab.files.find((f) => f.path.startsWith(`tasks/${t.id}-`) && f.path.endsWith(".md"));
    if (!file) throw new Error(`${m.id}: no task file for task ${t.id}`);
    const n = Number(t.id);
    // In a guided lab a task's own sections are ### or deeper, below the step's h2; other labs keep SEED's ## subtasks.
    const r = labMarkdown(decode(file.data), ctx, { file: `${m.id}/${file.path}`, minHeading: guided ? 3 : 1, check: t.check });
    const goal = t.goal ? `<p class="goal">${esc(t.goal)}</p>\n` : "";
    const check = t.check
      ? `<div class="check" data-check="${esc(t.id)}">\n${r.checkNote ? `<div class="check-note">${r.checkNote}</div>\n` : ""}<button type="button" disabled>Check task ${n}</button>\n<div class="result" aria-live="polite"></div>\n</div>\n`
      : "";
    steps.push({ id: `task-${t.id}`, label: String(n), heading: `Task ${n}: ${t.title}`, body: goal + r.html + check, task: t });
  }
  for (const path of ctx.figures.keys()) {
    if (!ctx.used.has(path)) throw new Error(`${m.id}/${path}: no lab Markdown shows this figure`);
  }

  const bar = steps
    .map((s) =>
      s.task
        ? `<li><a class="task" href="#${esc(s.id)}" data-task="${esc(s.task.id)}" title="${esc(s.heading)}"><span aria-hidden="true">${esc(s.label)}</span><span class="sr">${esc(s.heading)}</span><span class="sr" data-state></span>${TICK}</a></li>`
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
