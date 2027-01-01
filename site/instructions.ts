// A lab page's instructions (guided instructions spec 4.1, 4.2): a step bar, then one section
// per step (Concepts in a guided lab; the lab environment, or an unguided lab's introduction; then
// each task), each ending with a pager, then SEED's credit. Without JavaScript every step shows
// in order; site/client/steps.ts shows one at a time.
//
// The components (spec 8.2): Concepts opens with the lab's film, when it has one, then an outline of
// its sections (an unguided lab's introduction opens with the film instead); the lab environment's
// sections are cards, and a list of the tasks follows them; a task opens with its goal; the last
// step ends the lab: the tasks' progress, Export, and the next lab. A task without a Check has a
// button that marks it done (site/client/tasks.ts). site/markdown.ts makes the term cards and the
// command blocks.
import { isGuided, type Lab } from "../src/lab/load.ts";
import type { Lang } from "../src/lab/locale.ts";
import type { Task } from "../src/lab/manifest.ts";
import { parseHelp } from "./help.ts";
import { esc, labMarkdown, type LabMarkdownContext, type Section } from "./markdown.ts";
import { type Words, wordsFor } from "./words.ts";

interface Step {
  id: string;
  /** The step bar's label: a word, or a task's number. */
  label: string;
  heading: string;
  body: string;
  task?: Task;
}


/** A step with this many ### sections or more opens with an outline of them. */
const OUTLINE_MIN = 3;

const decode = (data: Uint8Array) => new TextDecoder().decode(data);

/** The outline at the top of a long step: its sections, as links. */
function outline(sections: Section[], w: Words): string {
  if (sections.length < OUTLINE_MIN) return "";
  const links = sections.map((s) => `<li><a href="#${esc(s.id)}">${s.html}</a></li>`).join("");
  return `<nav class="outline" aria-label="${esc(w.outline)}"><p>${esc(w.outline)}</p><ol>${links}</ol></nav>\n`;
}

/**
 * The lab environment's sections as cards. Each ### section is one; what comes before the first
 * stays as it is, and a "Differs from SEED" note at the end follows the cards, then `after`.
 * The last card is the same in every lab: how to use the terminals.
 */
function factCards(html: string, after: string, w: Words): string {
  const parts = html.split(/(?=<h3 id=")/);
  const lead = parts[0].startsWith("<h3 ") ? "" : (parts.shift() ?? "");
  if (parts.length === 0) return html + after;
  const last = parts.length - 1;
  const differs = /<details class="differs">[\s\S]*<\/details>\n?$/.exec(parts[last]);
  if (differs) parts[last] = parts[last].slice(0, differs.index);
  const id = "environment-using-the-terminals";
  parts.push(`<h3 id="${id}" tabindex="-1">${esc(w.terminals101.heading)}</h3>\n<ul>\n${w.terminals101.items.map((i) => `<li>${i}</li>`).join("\n")}\n</ul>\n`);
  const cards = parts.map((p) => `<section class="fact" aria-labelledby="${/^<h3 id="([^"]+)"/.exec(p)![1]}">\n${p}</section>`).join("\n");
  return `${lead}<div class="facts">\n${cards}\n</div>\n${after}${differs ? differs[0] : ""}`;
}

/**
 * The lab's tasks, each a link to its step, with whether it has a Check, under a heading. The page's
 * code marks a task passed or done here as in the step bar (site/client/steps.ts); the stylesheet draws the tick.
 */
function taskList(steps: Step[], id: string, heading: string, w: Words): string {
  const items = steps
    .filter((s) => s.task)
    .map((s) => {
      const t = s.task!;
      const check = t.check ? `<span class="has-check">${esc(w.taskList.check)}</span>` : "";
      return `<li><a href="#${esc(s.id)}" data-task="${esc(t.id)}"><span class="num" aria-hidden="true">${esc(s.label)}</span><span class="name">${esc(s.heading)}</span>${check}<span class="sr" data-state></span></a></li>`;
    })
    .join("\n");
  return `<div class="tasklist">\n<h3 id="${id}" tabindex="-1">${esc(heading)}</h3>\n<ol>\n${items}\n</ol>\n</div>\n`;
}

/** A lab's film (videos/README.md): its URLs on the site, and its length. */
export interface Film {
  video: string;
  poster: string;
  seconds: number;
}

/** "1 min 34 s" */
const minutes = (seconds: number, w: Words) => {
  const s = Math.round(seconds);
  return w.minutes(Math.floor(s / 60), s % 60);
};

/**
 * The film at the top of the first step: its poster until played, nothing fetched before (preload
 * none). Its captions are in the picture, and the step's text says the same, at more length.
 */
function filmFigure(f: Film, w: Words): string {
  return `<figure class="fig film"><video controls preload="none" playsinline width="1280" height="720" poster="${esc(f.poster)}" src="${esc(f.video)}"></video><figcaption>${esc(w.film(minutes(f.seconds, w)))}</figcaption></figure>\n`;
}

/** The lab to suggest after this one, from the home page's catalogue (site/render.ts). */
export interface NextLab {
  id: string;
  title: string;
}

/**
 * The last step's end: the tasks' progress, Export (shown by the page's code), and where to go next.
 * `copied`: the Lab environment step has the task list, which the page's code copies here
 * (site/client/steps.ts), so the page carries it once; without that code every step shows anyway.
 */
function finish(steps: Step[], copied: boolean, w: Words, base: string, next?: NextLab): string {
  const go = next
    ? `<p class="next">${esc(w.finish.next)} <a href="${base}labs/${esc(next.id)}/">${esc(next.title)}</a> · <a href="${base}#labs">${esc(w.finish.all)}</a></p>\n`
    : `<p class="next"><a href="${base}#labs">${esc(w.finish.all)}</a></p>\n`;
  const progress = copied
    ? `<div class="tasklist" data-progress hidden>\n<h3 id="finish-progress" tabindex="-1">${esc(w.finish.heading)}</h3>\n</div>\n`
    : taskList(steps, "finish-progress", w.finish.heading, w);
  return `<div class="finish">\n${progress}<div class="keep">\n<p>${esc(w.finish.export)}</p>\n<button type="button" data-export hidden>${esc(w.exportButton)}</button>\n</div>\n${go}</div>\n`;
}

/** The site's root for a language: "/" or "/zh/". */
export const langBase = (lang: Lang) => (lang === "en" ? "/" : `/${lang}/`);

/**
 * A lab's instructions. In another language, `lab` is the translated lab (src/lab/locale.ts) and
 * `o.en` the lab itself: its headings' ids and SEED's name for the lab come from the English.
 */
export function renderInstructions(lab: Lab, next?: NextLab, film?: Film, o: { lang?: Lang; en?: Lab } = {}): string {
  const m = lab.manifest;
  const lang = o.lang ?? "en";
  const w = wordsFor(lang);
  const guided = isGuided(lab);
  const textIn = (l: Lab, path: string) => {
    const f = l.files.find((f) => f.path === path);
    if (!f) throw new Error(`${m.id}: no ${path}`);
    return decode(f.data);
  };
  const fileText = (path: string) => textIn(lab, path);
  const figures = (l: Lab) => new Map(l.files.filter((f) => f.path.startsWith("figures/")).map((f) => [f.path, decode(f.data)]));
  const ctx: LabMarkdownContext = { labId: m.id, guided, figures: figures(lab), used: new Set(), words: w };
  // A translation's ### headings take the English file's ids, in order.
  const en = o.en;
  const enCtx: LabMarkdownContext | null = en ? { labId: m.id, guided, figures: figures(en), used: new Set() } : null;
  const ids = (path: string, opts: Parameters<typeof labMarkdown>[2]) => (en && enCtx ? labMarkdown(textIn(en, path), enCtx, opts).sections.map((s) => s.id) : undefined);

  const steps: Step[] = [];
  let environment: string | null = null;
  if (guided) {
    const learnOpts = { file: `${m.id}/learn.md`, minHeading: 3, step: "concepts" };
    const learn = labMarkdown(fileText("learn.md"), ctx, { ...learnOpts, ids: ids("learn.md", learnOpts) });
    steps.push({ id: "concepts", label: w.steps.concepts, heading: w.steps.concepts, body: (film ? filmFigure(film, w) : "") + outline(learn.sections, w) + learn.html });
    // The environment's cards need the task list, which needs the tasks: its body is set below.
    const introOpts = { file: `${m.id}/intro.md`, minHeading: 3, step: "environment" };
    environment = labMarkdown(fileText("intro.md"), ctx, { ...introOpts, ids: ids("intro.md", introOpts) }).html;
    steps.push({ id: "environment", label: w.steps.environment, heading: w.steps.environmentHeading, body: "" });
  } else {
    const intro = labMarkdown(fileText("intro.md"), ctx, { file: `${m.id}/intro.md` }).html;
    steps.push({ id: "introduction", label: w.steps.introduction, heading: w.steps.introduction, body: (film ? filmFigure(film, w) : "") + intro });
  }
  // Hints and answers (hints and answers spec 4.2): every task's row, or none (src/lab/load.ts).
  const hasHelp = lab.files.some((f) => f.path.startsWith("help/"));
  for (const t of m.tasks) {
    const file = lab.files.find((f) => f.path.startsWith(`tasks/${t.id}-`) && f.path.endsWith(".md"));
    if (!file) throw new Error(`${m.id}: no task file for task ${t.id}`);
    const n = Number(t.id);
    const id = `task-${t.id}`;
    // In a guided lab a task's own sections are ### or deeper, below the step's h2; other labs keep SEED's ## subtasks.
    const taskOpts = { file: `${m.id}/${file.path}`, minHeading: guided ? 3 : 1, check: t.check, step: guided ? id : undefined };
    const r = labMarkdown(decode(file.data), ctx, { ...taskOpts, ids: guided ? ids(file.path, taskOpts) : undefined });
    const goal = t.goal ? `<div class="goal"><p class="goal-label">${esc(w.goal)}</p>\n<p>${esc(t.goal)}</p></div>\n` : "";
    // A task's end: its Check, or, without one, a button that marks it done (shown by the page's code, which keeps it).
    const check = t.check
      ? `<div class="check" data-check="${esc(t.id)}">\n${r.checkNote ? `<div class="check-note">${r.checkNote}</div>\n` : ""}<button type="button" disabled>${esc(w.checkTask(n))}</button>\n<div class="result" aria-live="polite"></div>\n</div>\n`
      : `<div class="check mark" data-done="${esc(t.id)}" hidden>\n<p class="check-note">${esc(w.mark.note)}</p>\n<button type="button" aria-pressed="false">${esc(w.mark.button(n))}</button>\n</div>\n`;
    // The page's code shows the row and fills it (site/client/help.ts): new parts go above the button.
    // data-hints lets it say what a past visit opened without fetching the help.
    const helpFile = hasHelp ? lab.files.find((f) => f.path === `help/${t.id}.md`) : undefined;
    const hints = helpFile ? parseHelp(decode(helpFile.data), `${m.id}/help/${t.id}.md`).hints.length : 0;
    const help = hasHelp
      ? `<div class="help" data-help="${esc(t.id)}" data-hints="${hints}" hidden><div class="help-body"></div><p class="help-status" role="status"></p><button type="button" class="help-next">${esc(w.helpFirst)}</button></div>\n`
      : "";
    // A task 0 prepares for the others (SEED numbers it so): the step bar says so in words.
    steps.push({ id, label: n === 0 ? w.prep : String(n), heading: w.task(n, t.title), body: goal + r.html + help + check, task: t });
  }
  if (environment !== null) steps[1].body = factCards(environment, taskList(steps, "environment-task-list", w.taskList.heading, w), w);
  for (const path of ctx.figures.keys()) {
    if (!ctx.used.has(path)) throw new Error(`${m.id}/${path}: no lab Markdown shows this figure`);
  }
  // The last step ends the lab: how the tasks went, what to keep, and where to go next.
  steps[steps.length - 1].body += finish(steps, environment !== null, w, langBase(lang), next);

  const bar = steps
    .map((s) =>
      s.task
        ? `<li><a class="task${/^[0-9]+$/.test(s.label) ? "" : " word"}" href="#${esc(s.id)}" data-task="${esc(s.task.id)}" title="${esc(s.heading)}"><span aria-hidden="true">${esc(s.label)}</span><span class="sr">${esc(s.heading)}</span><span class="sr" data-state></span></a></li>`
        : `<li><a href="#${esc(s.id)}">${esc(s.label)}</a></li>`,
    )
    .join("\n");
  const link = (s: Step, dir: "back" | "next") =>
    `<a class="${dir}" href="#${esc(s.id)}"><small>${esc(w.pager[dir])}</small><span>${esc(s.heading)}</span></a>`;
  const sections = steps.map((s, i) => {
    const pager = `<div class="pager">${i > 0 ? link(steps[i - 1], "back") : ""}${i < steps.length - 1 ? link(steps[i + 1], "next") : ""}</div>`;
    return `<section class="step${s.task ? " task" : ""}" id="${esc(s.id)}" aria-labelledby="${esc(s.id)}-title">\n<h2 id="${esc(s.id)}-title" tabindex="-1">${esc(s.heading)}</h2>\n${s.body}${pager}\n</section>`;
  });
  const adapted = m.status === "adapted" ? `\n<p class="note">${esc(w.adapted)}</p>` : "";
  const credit = `<footer class="credit">\n<p>${w.credit(`<a href="${esc(m.seed)}">${esc((en ?? lab).manifest.title)}</a>`)}</p>${adapted}\n</footer>`;
  return `<nav class="steps" aria-label="${esc(w.steps.label)}"><ol>\n${bar}\n</ol></nav>\n${sections.join("\n")}\n${credit}`;
}
