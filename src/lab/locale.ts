// A lab in another language (Chinese site spec, docs/superpowers/specs/2026-12-26-webseed-chinese-design.md).
// labs/<id>/zh/ translates the lab's text, file for file:
//   zh/lab.json      the title, the tasks' titles and goals, and the terminals' welcome lines;
//   zh/intro.md, zh/learn.md, zh/tasks/*.md, zh/help/*.md: the Markdown;
//   zh/figures/*.svg the figure, its labels translated;
//   zh/checks.json   the Checks' messages: [English as the script prints it, translation] pairs.
// Programs, commands, code and anchors stay the English ones: localeProblems() holds each file to
// its English one, and localize() gives the lab as the Chinese pages show it.
import { Marked, type Token, type Tokens } from "marked";
import { placeholders, type CheckText } from "./hint.ts";
import { parseManifest, type LabManifest } from "./manifest.ts";
import type { Lab, LabFile } from "./load.ts";

/** The site's languages: English, its own, and Simplified Chinese under /zh/. */
export const LANGS = ["en", "zh"] as const;
export type Lang = (typeof LANGS)[number];
/** The languages a lab may translate into: each a directory of its own. */
export const TRANSLATIONS: readonly Lang[] = ["zh"];

/** A file a translation mirrors: the lab's text, not its programs. */
export const TRANSLATED = /^(intro\.md|learn\.md|tasks\/[0-9]{2}-[a-z0-9-]+\.md|help\/[0-9]{2}\.md|figures\/[a-z0-9-]+\.svg)$/;
/** What a translation's directory may hold. */
const OWN = /^(lab\.json|checks\.json)$/;

/** zh/lab.json: the manifest's words. Ids and labels say which task or terminal each belongs to. */
export interface LabText {
  title: string;
  tasks: { id: string; title: string; goal?: string }[];
  terminals: { label: string; welcome?: string[] }[];
}

/**
 * A Check's message and its translation. The English is as the script prints it; `$name`,
 * `${name}` (shell) and `{name}` (Python) stand for what varies, and the translation uses the
 * same ones.
 */
export type { CheckText };

const decode = (data: Uint8Array) => new TextDecoder().decode(data);

/** Whether a lab path belongs to a translation (zh/...). */
export const inTranslation = (path: string) => TRANSLATIONS.some((l) => path.startsWith(`${l}/`));

/** Whether the lab has a translation into `lang`. */
export function hasLang(lab: Lab, lang: Lang): boolean {
  return lang === "en" || lab.files.some((f) => f.path === `${lang}/lab.json`);
}

function own(lab: Lab, lang: Lang, path: string): LabFile | undefined {
  return lab.files.find((f) => f.path === `${lang}/${path}`);
}

/** The manifest with the translation's words, checked as a manifest is. */
function translatedManifest(lab: Lab, lang: Lang): LabManifest {
  const file = own(lab, lang, "lab.json");
  if (!file) throw new Error(`${lab.manifest.id}: no ${lang}/lab.json`);
  const text = JSON.parse(decode(file.data)) as LabText;
  const m = structuredClone(lab.manifest) as LabManifest;
  const where = `${lab.manifest.id}/${lang}/lab.json`;
  const keys = (o: object, allowed: string[], at: string) => {
    for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${where}: ${at}${k} is not a word to translate`);
  };
  keys(text, ["title", "tasks", "terminals"], "");
  m.title = text.title;
  if (!Array.isArray(text.tasks) || text.tasks.length !== m.tasks.length) throw new Error(`${where}: tasks must list the lab's ${m.tasks.length} tasks, in order`);
  text.tasks.forEach((t, i) => {
    keys(t, ["id", "title", "goal"], `tasks[${i}].`);
    const task = m.tasks[i];
    if (t.id !== task.id) throw new Error(`${where}: tasks[${i}] is task ${task.id}, not ${t.id}`);
    if ((t.goal === undefined) !== (task.goal === undefined)) throw new Error(`${where}: task ${task.id} ${task.goal === undefined ? "has no goal" : "needs its goal"}`);
    task.title = t.title;
    if (t.goal !== undefined) task.goal = t.goal;
  });
  if (!Array.isArray(text.terminals) || text.terminals.length !== m.terminals.length) throw new Error(`${where}: terminals must list the lab's ${m.terminals.length} terminals, in order`);
  text.terminals.forEach((t, i) => {
    keys(t, ["label", "welcome"], `terminals[${i}].`);
    const term = m.terminals[i];
    if (t.label !== term.label) throw new Error(`${where}: terminals[${i}] is ${term.label}, not ${t.label}`);
    if ((t.welcome?.length ?? 0) !== (term.welcome?.length ?? 0)) throw new Error(`${where}: ${term.label} has ${term.welcome?.length ?? 0} welcome lines in English`);
    if (t.welcome) term.welcome = t.welcome;
  });
  try {
    return parseManifest(JSON.parse(JSON.stringify(m)));
  } catch (e) {
    throw new Error(`${where}: ${(e as Error).message}`);
  }
}

/**
 * The lab as its `lang` pages show it: the translation's manifest words and text files in place of
 * the English ones, everything else as it is. English gives the lab itself.
 */
export function localize(lab: Lab, lang: Lang): Lab {
  if (lang === "en") return lab;
  const files = lab.files
    .filter((f) => !inTranslation(f.path))
    .map((f) => {
      if (!TRANSLATED.test(f.path)) return f;
      const t = own(lab, lang, f.path);
      if (!t) throw new Error(`${lab.manifest.id}: no ${lang}/${f.path}`);
      return { path: f.path, data: t.data };
    });
  return { dir: lab.dir, manifest: translatedManifest(lab, lang), files };
}

/** The translation's Check messages (zh/checks.json), checked by localeProblems. */
export function checkTexts(lab: Lab, lang: Lang): CheckText[] {
  const f = lang === "en" ? undefined : own(lab, lang, "checks.json");
  return f ? (JSON.parse(decode(f.data)) as CheckText[]) : [];
}


// ---- Parity: a translation keeps its English file's structure, code and links.

/** A blockquote that starts with one of these bold labels is a callout (site/markdown.ts). */
const CALLOUT_MARKERS = new Set(["Questions:", "Note:", "Check:", "Differs from SEED:"]);
/** An author's note after a command (site/markdown.ts COMMAND_NOTE): a translation may translate it. */
const COMMAND_NOTE = /\s{2,}(?:\/\/|<-)\s.*$/;

interface Shape {
  headings: string[];
  code: string[];
  callouts: string[];
  links: string[];
  images: string[];
  inline: string[];
}

/** A code block as it must match: a question block's words are translated, and a command's note may be. */
function codeKey(t: Tokens.Code): string {
  const lang = (t.lang ?? "").trim();
  if (lang === "question") return "question";
  const session = lang === "console" ? /^[$#] / : !lang && /^\$ /.test(t.text.trimStart()) ? /^\$ / : null;
  const text = session ? t.text.split("\n").map((l) => (session.test(l) ? l.replace(COMMAND_NOTE, "") : l)).join("\n") : t.text;
  return `${lang}\n${text}`;
}

function shape(src: string): Shape {
  const s: Shape = { headings: [], code: [], callouts: [], links: [], images: [], inline: [] };
  const m = new Marked({ gfm: true });
  const tokens = m.lexer(src);
  m.walkTokens(tokens, (t: Token) => {
    if (t.type === "heading") {
      const h = t as Tokens.Heading;
      // A help file's part names are its syntax: they stay in English (site/help.ts).
      s.headings.push(/^(Hint [12]|Answer)$/.test(h.text.trim()) ? `${h.depth} ${h.text.trim()}` : String(h.depth));
    } else if (t.type === "code") s.code.push(codeKey(t as Tokens.Code));
    else if (t.type === "blockquote") {
      const first = (t as Tokens.Blockquote).tokens[0];
      const lead = first?.type === "paragraph" ? (first as Tokens.Paragraph).tokens[0] : undefined;
      if (lead?.type === "strong" && CALLOUT_MARKERS.has((lead as Tokens.Strong).text)) s.callouts.push((lead as Tokens.Strong).text);
    } else if (t.type === "link") s.links.push((t as Tokens.Link).href);
    else if (t.type === "image") s.images.push((t as Tokens.Image).href);
    else if (t.type === "codespan") s.inline.push((t as Tokens.Codespan).text);
  });
  return s;
}

const sorted = (a: string[]) => [...a].sort();
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
/** What is in `a` and not in `b`, with repeats. */
function minus(a: string[], b: string[]): string[] {
  const left = [...b];
  return a.filter((x) => {
    const i = left.indexOf(x);
    if (i < 0) return true;
    left.splice(i, 1);
    return false;
  });
}
const show = (xs: string[]) => xs.map((x) => JSON.stringify(x.length > 80 ? `${x.slice(0, 77)}...` : x)).join(", ");

/** Errors and warnings in a translated Markdown file, against its English one. */
function markdownProblems(path: string, en: string, tr: string, errors: string[], warnings: string[]): void {
  const a = shape(en);
  const b = shape(tr);
  if (!same(a.headings, b.headings)) errors.push(`${path}: its headings must match the English ones, level for level (English ${a.headings.join(" ")}; here ${b.headings.join(" ")})`);
  if (a.code.length !== b.code.length) errors.push(`${path}: ${b.code.length} code blocks, the English has ${a.code.length}`);
  else
    a.code.forEach((c, i) => {
      if (c !== b.code[i]) errors.push(`${path}: code block ${i + 1} differs from the English one: code, commands and output stay as they are (only a question block's words, and a command's "  // note", are translated)`);
    });
  if (!same(a.callouts, b.callouts)) errors.push(`${path}: its callouts must match the English ones, with the English labels (English ${a.callouts.join(" ") || "none"}; here ${b.callouts.join(" ") || "none"})`);
  if (!same(sorted(a.links), sorted(b.links))) {
    const lost = minus(a.links, b.links);
    const extra = minus(b.links, a.links);
    errors.push(`${path}: its links must be the English ones${lost.length ? `; missing ${show(lost)}` : ""}${extra.length ? `; not in the English ${show(extra)}` : ""}`);
  }
  if (!same(a.images, b.images)) errors.push(`${path}: its figures must be the English ones, in order`);
  const lost = minus(a.inline, b.inline);
  const extra = minus(b.inline, a.inline);
  if (lost.length || extra.length) warnings.push(`${path}: inline code differs from the English${lost.length ? `; missing ${show(lost)}` : ""}${extra.length ? `; added ${show(extra)}` : ""}`);
}

/** A figure's drawing without its words: a translation changes only the words (and may move them a little). */
function figureProblems(path: string, en: string, tr: string, errors: string[], warnings: string[]): void {
  const texts = (s: string) => (s.match(/<text\b/g) ?? []).length;
  if (texts(en) !== texts(tr)) warnings.push(`${path}: ${texts(tr)} text elements, the English has ${texts(en)}`);
  const ids = (s: string) => sorted([...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  if (!same(ids(en), ids(tr))) errors.push(`${path}: its ids must be the English figure's`);
  if (!/[㐀-鿿]/.test(tr)) warnings.push(`${path}: no Chinese in its labels`);
}

/**
 * Where a translation departs from its lab: errors (a missing or extra file, a changed code
 * block, link, heading or callout, a manifest word in the wrong place, a Check message the
 * scripts do not print) and warnings (inline code, a figure's labels, an English Check message
 * with no translation).
 */
export function localeProblems(lab: Lab, lang: Lang): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const id = lab.manifest.id;
  const prefix = `${lang}/`;
  const mine = lab.files.filter((f) => f.path.startsWith(prefix));
  if (mine.length === 0) return { errors: [`${id}: no ${lang}/ translation`], warnings };
  for (const f of mine) {
    const p = f.path.slice(prefix.length);
    if (!OWN.test(p) && !(TRANSLATED.test(p) && lab.files.some((e) => e.path === p))) errors.push(`${id}/${f.path}: not a translation of one of the lab's files`);
  }
  try {
    translatedManifest(lab, lang);
  } catch (e) {
    errors.push((e as Error).message);
  }
  for (const f of lab.files.filter((f) => TRANSLATED.test(f.path))) {
    const t = own(lab, lang, f.path);
    const path = `${id}/${lang}/${f.path}`;
    if (!t) {
      errors.push(`${path}: missing`);
      continue;
    }
    if (f.path.endsWith(".md")) markdownProblems(path, decode(f.data), decode(t.data), errors, warnings);
    else figureProblems(path, decode(f.data), decode(t.data), errors, warnings);
  }
  // The Checks' messages: each English one as a script prints it, and every literal message translated.
  const scripts = lab.files.filter((f) => /^(checks|lib)\//.test(f.path)).map((f) => decode(f.data)).join("\n");
  let texts: CheckText[] = [];
  const file = own(lab, lang, "checks.json");
  if (file) {
    try {
      texts = JSON.parse(decode(file.data)) as CheckText[];
      if (!Array.isArray(texts) || texts.some((p) => !Array.isArray(p) || p.length !== 2 || typeof p[0] !== "string" || typeof p[1] !== "string" || !p[0].trim() || !p[1].trim())) {
        throw new Error("must be a list of [English, translation] pairs of non-empty strings");
      }
    } catch (e) {
      errors.push(`${id}/${lang}/checks.json: ${(e as Error).message}`);
      texts = [];
    }
  }
  const seen = new Set<string>();
  for (const [en, tr] of texts) {
    if (seen.has(en)) errors.push(`${id}/${lang}/checks.json: ${JSON.stringify(en)} is there twice`);
    seen.add(en);
    if (!scripts.includes(en)) errors.push(`${id}/${lang}/checks.json: no script of the lab prints ${JSON.stringify(en)} (copy the message as the script has it)`);
    const ph = (s: string) => sorted(placeholders(s));
    const extra = minus(ph(tr), ph(en));
    if (extra.length) errors.push(`${id}/${lang}/checks.json: the translation of ${JSON.stringify(en)} uses ${extra.join(", ")}, which the English does not`);
  }
  for (const msg of checkMessages(scripts)) {
    if (!texts.some(([en]) => en === msg)) warnings.push(`${id}: the Check message ${JSON.stringify(msg)} has no translation in ${lang}/checks.json`);
  }
  return { errors, warnings };
}

/**
 * The literal messages a lab's check scripts print, as far as they can be read: the strings of
 * echo, fail and hint lines in shell, and of print(), fail() and hint assignments in Python.
 */
export function checkMessages(scripts: string): string[] {
  const out = new Set<string>();
  const add = (s: string) => {
    if (/[A-Za-z]{3}/.test(s) && /\s/.test(s.trim()) && !/^[\s$"'{}()[\]-]*$/.test(s)) out.add(s);
  };
  for (const m of scripts.matchAll(/(?:^|[;&|]\s*|\s)(?:echo|fail|hint|say)\s+(?:-e\s+)?"((?:[^"\\\n]|\\.)*)"/gm)) add(m[1]);
  for (const m of scripts.matchAll(/(?:print|fail|hint|Fail|Hint)\(\s*f?"((?:[^"\\\n]|\\.)*)"/g)) add(m[1]);
  for (const m of scripts.matchAll(/\bhint\s*=\s*f?"((?:[^"\\\n]|\\.)*)"/g)) add(m[1]);
  return [...out];
}
