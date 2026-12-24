// Lab Markdown, rendered at build time (spec 8; guided instructions spec 3.3, 3.4). Plain
// Markdown shows raw HTML as text and refuses images and links that leave the site; a lab's
// files add self-check questions, labelled callouts, Check notes and inline figures.
import { Marked, Renderer, type Token, type Tokens } from "marked";
import { inlineFigure } from "./figure.ts";

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

const SCHEME = /^\s*([a-z][a-z0-9+.-]*):/i;

/**
 * Fails the build on an image from another site (R5) or a link that is not http(s) or mailto.
 * The browser decodes HTML character references in an href (h&#116;tps:, jav&#97;script:,
 * &colon;, &Tab;), so one that could spell a scheme or a separator is refused unread: an image
 * href may have no "&" at all, and a link's none before its first "/", "?" or "#". Tabs and
 * newlines inside a URL are ignored by browsers, so they are dropped before the tests.
 */
function checkUrl(token: Token): void {
  if (token.type !== "image" && token.type !== "link") return;
  const href = token.href.replace(/[\t\n\r]/g, "");
  if (token.type === "image" && (href.includes("&") || SCHEME.test(href) || href.startsWith("//"))) {
    throw new Error(`Markdown images must come from this site, not ${token.href}`);
  }
  if (token.type === "link") {
    if (href.slice(0, href.search(/[/?#]|$/)).includes("&")) {
      throw new Error(`Markdown links may not use character references before the first "/" (${token.href})`);
    }
    const scheme = SCHEME.exec(href)?.[1].toLowerCase();
    if (scheme && !["http", "https", "mailto"].includes(scheme)) {
      throw new Error(`Markdown links may not use ${scheme}: (${token.href})`);
    }
  }
}

/** What a lab's Markdown needs to know of its lab (guided instructions spec 3.3, 3.4). */
export interface LabMarkdownContext {
  labId: string;
  /** A guided lab folds its "Differs from SEED" notes. */
  guided: boolean;
  /** The lab's figures, "figures/<name>.svg" to the file's text. */
  figures: ReadonlyMap<string, string>;
  /** The figures rendered so far: the caller checks that every figure is shown. */
  used: Set<string>;
}

/** A figure's name, like a lab's id, never holds "_", so "<lab>_<name>_" prefixes cannot collide (spec 3.4). */
const FIGURE = /^figures\/([a-z0-9-]+)\.svg$/;
/** A blockquote that starts with one of these bold labels is a callout (spec 3.3). */
const CALLOUTS: Record<string, "questions" | "note" | "check" | "differs"> = {
  "Questions:": "questions",
  "Note:": "note",
  "Check:": "check",
  "Differs from SEED:": "differs",
};
const CALLOUT_NAMES = { questions: "Questions", note: "Note", differs: "Differs from SEED" };

const callout = (kind: "questions" | "note" | "differs", body: string) =>
  `<div class="callout ${kind}"><p class="callout-label">${CALLOUT_NAMES[kind]}</p>\n${body}</div>\n`;

/**
 * A shell session's prompt: a code block with no language whose first line starts with "$ ", or a
 * "console" block, where "# " (root's prompt) counts too. Elsewhere "# " is too often a comment.
 */
const SESSION_PROMPT = { plain: /^\$ /, console: /^[$#] / };
/** An author's note after a command, two spaces or more away: "  // flush the cache", "  <- as seed". */
const COMMAND_NOTE = /\s{2,}(?:\/\/|<-)\s.*$/;
/** Bash's prompt for the next line of a command (PS2), as in "$ python3 -c '" then "> import sys". */
const MORE_PROMPT = /^> /;

/**
 * A shell session as a command block (spec 8.2): each command line keeps its prompt and any note,
 * but neither can be selected, and site/client/commands.ts copies or pastes only the commands.
 * Output lines are dimmed. A command ending in "\" continues on the next line, and so does one
 * followed by lines after bash's "> " prompt, as a quoted script spread over lines is.
 */
function session(text: string, prompt: RegExp): string {
  let more = false;
  let command = false;
  const lines = text.split("\n").map((line) => {
    if (more) {
      more = line.endsWith("\\");
      return `<span class="c">${esc(line)}</span>`;
    }
    if (command && MORE_PROMPT.test(line)) {
      const rest = line.slice(2);
      more = rest.endsWith("\\");
      return `<span class="c"><span class="p" aria-hidden="true">&gt; </span>${esc(rest)}</span>`;
    }
    const p = prompt.exec(line);
    command = p !== null;
    if (!p) return line ? `<span class="o">${esc(line)}</span>` : "";
    const rest = line.slice(p[0].length);
    const note = COMMAND_NOTE.exec(rest);
    const typed = note ? rest.slice(0, note.index) : rest;
    more = typed.endsWith("\\");
    return `<span class="c"><span class="p" aria-hidden="true">${esc(p[0])}</span>${esc(typed)}${note ? `<span class="n">${esc(note[0])}</span>` : ""}</span>`;
  });
  return `<div class="cmd"><pre><code>${lines.join("\n")}</code></pre></div>\n`;
}

/** A list whose every item defines a term, "**term**: what it means", becomes term cards. */
const TERM = /^(\*\*[^*\n]+\*\*[^:\n]{0,40}?):\s+(\S[\s\S]*)$/;

/** A heading's id within its step: "concepts-block-ciphers". */
const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/<[^>]*>|&[a-z0-9#]+;/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "section";

/** A ### section of a step: its id and its heading's HTML. */
export interface Section {
  id: string;
  html: string;
}

/**
 * Renders one of a lab's Markdown files. `file` ("xss/learn.md") leads every error. `minHeading`
 * is the shallowest heading allowed: 3 in every file of a guided lab (learn.md, intro.md and its
 * tasks), whose step heading is the h2. `check` is true for the text of a task with a Check, the
 * one place for a Check note, which is returned apart, for the Check box. `step`, the id of the
 * step that shows the file, gives each ### heading an id in it ("concepts-block-ciphers"), and
 * the headings come back as `sections`, for the step's outline.
 */
export function labMarkdown(
  src: string,
  ctx: LabMarkdownContext,
  o: { file: string; minHeading?: number; check?: boolean; step?: string },
): { html: string; checkNote: string | null; sections: Section[] } {
  const minHeading = o.minHeading ?? 1;
  let checkNote: string | null = null;
  const sections: Section[] = [];
  const ids = new Set<string>();
  const fail = (what: string): never => {
    throw new Error(what);
  };

  const figure = (img: Tokens.Image): string => {
    const svg = ctx.figures.get(img.href);
    if (svg === undefined) return fail(`no ${img.href} in the lab`);
    if (!img.text.trim()) return fail(`${img.href} needs alt text: it is the figure's accessible name`);
    // Its ids are the page's: a second copy would repeat them.
    if (ctx.used.has(img.href)) return fail(`${img.href}: a figure is shown once`);
    let inline: string;
    try {
      inline = inlineFigure(svg, { prefix: `${ctx.labId}_${FIGURE.exec(img.href)![1]}_`, label: img.text });
    } catch (e) {
      return fail(`${img.href}: ${(e as Error).message}`);
    }
    ctx.used.add(img.href);
    const caption = img.title ? `<figcaption>${esc(img.title)}</figcaption>` : "";
    return `<figure class="fig">${inline}${caption}</figure>\n`;
  };

  const question = (text: string): string => {
    const lines = text.split("\n");
    const cuts = lines.flatMap((line, i) => (line.trim() === "---" ? [i] : []));
    if (cuts.length !== 1) fail("a question block is a question, a line holding only ---, then the answer");
    const q = lines.slice(0, cuts[0]).join("\n").trim();
    const a = lines.slice(cuts[0] + 1).join("\n").trim();
    if (!q || !a) fail("a question block needs both a question and an answer");
    return (
      `<details class="selfcheck"><summary><span class="q">${m.parseInline(q) as string}</span> ` +
      `<span class="reveal"><span class="show">Show answer</span><span class="hide">Hide answer</span></span></summary>\n` +
      `<div class="answer">\n${m.parse(a) as string}</div></details>\n`
    );
  };

  const m: Marked = new Marked({
    gfm: true,
    async: false,
    walkTokens(token) {
      checkUrl(token);
      if (token.type === "heading" && token.depth < minHeading) fail(`headings here start at ${"#".repeat(minHeading)}: the step's own heading comes first`);
      // Anything else under figures/ would be a plain <img> of a file the loader refuses.
      if (token.type === "image" && token.href.startsWith("figures/") && !FIGURE.test(token.href)) {
        fail(`${token.href}: a figure is figures/<name>.svg, <name> in lowercase letters, digits and hyphens`);
      }
    },
    renderer: {
      html: (token) => esc(token.text),
      paragraph(token) {
        const only = token.tokens.length === 1 ? token.tokens[0] : null;
        if (only?.type === "image" && FIGURE.test((only as Tokens.Image).href)) return figure(only as Tokens.Image);
        return false;
      },
      image(token) {
        if (FIGURE.test(token.href)) fail(`a figure (${token.href}) must be a paragraph of its own`);
        return false;
      },
      code(token) {
        if (token.lang === "question") return question(token.text);
        if (token.lang === "console") return session(token.text, SESSION_PROMPT.console);
        if (!token.lang && SESSION_PROMPT.plain.test(token.text.trimStart())) return session(token.text, SESSION_PROMPT.plain);
        return false;
      },
      heading(token) {
        if (token.depth !== 3 || !o.step) return false;
        const html = this.parser.parseInline(token.tokens) as string;
        let id = `${o.step}-${slug(html)}`;
        // "-title" is the step heading's own id (site/instructions.ts).
        for (let n = 2; ids.has(id) || id === `${o.step}-title`; n++) id = `${o.step}-${slug(html)}-${n}`;
        ids.add(id);
        sections.push({ id, html });
        return `<h3 id="${id}" tabindex="-1">${html}</h3>\n`;
      },
      list(token) {
        if (token.ordered) {
          // The stepper counts with its own counter (style.css), which a start past 1 must set.
          const start = Number(token.start);
          if (!(start > 1)) return false;
          return (Renderer.prototype.list.call(this, token) as string).replace(/^<ol start="\d+">/, `<ol start="${start}" style="counter-reset: step ${start - 1}">`);
        }
        if (token.items.length < 2) return false;
        const terms = token.items.map((item) => TERM.exec(item.text.trim()));
        if (terms.some((t) => t === null)) return false;
        const cards = (terms as RegExpExecArray[]).map(([, term, meaning]) => {
          const dd = /\n\s*\n/.test(meaning) ? (m.parse(meaning) as string) : (m.parseInline(meaning) as string);
          return `<div><dt>${m.parseInline(term) as string}</dt><dd>${dd}</dd></div>`;
        });
        return `<dl class="terms">\n${cards.join("\n")}\n</dl>\n`;
      },
      // A wide table scrolls in its own box rather than widening the step (a phone is 390 px wide).
      table(token) {
        return `<div class="table">${Renderer.prototype.table.call(this, token)}</div>\n`;
      },
      blockquote(token) {
        const first = token.tokens[0];
        if (first?.type !== "paragraph") return false;
        const lead = (first as Tokens.Paragraph).tokens[0];
        if (lead?.type !== "strong") return false;
        const kind = CALLOUTS[(lead as Tokens.Strong).text];
        if (!kind) return false;
        const rest = (this.parser.parseInline((first as Tokens.Paragraph).tokens.slice(1)) as string).replace(/^\s+/, "").replace(/^[a-z]/, (c) => c.toUpperCase()); // the label now stands on its own line, so the body starts a sentence
        const body = (rest ? `<p>${rest}</p>\n` : "") + (this.parser.parse(token.tokens.slice(1)) as string);
        if (kind === "check") {
          if (!o.check) fail("a Check note belongs in the text of a task with a Check");
          if (checkNote !== null) fail("a task has at most one Check note");
          checkNote = body;
          return "";
        }
        if (kind === "differs" && ctx.guided) return `<details class="differs"><summary>Differs from SEED</summary>\n${body}</details>\n`;
        return callout(kind, body);
      },
    },
  });

  try {
    return { html: m.parse(src) as string, checkNote, sections };
  } catch (e) {
    const message = (e instanceof Error ? e.message : String(e)).replace(/\s*Please report this to\b[\s\S]*$/, "");
    throw new Error(`${o.file}: ${message}`);
  }
}
