// A lab's hints and answers (hints and answers spec): help/NN.md, one per task. The build checks
// each file's shape, renders its parts with the lab's Markdown and writes them all as one JSON
// file, which the lab page fetches when a student first asks for a hint (spec 4.1).
import { Marked, type Token, type Tokens } from "marked";
import { isGuided, type Lab } from "../src/lab/load.ts";
import type { Lang } from "../src/lab/locale.ts";
import { labMarkdown, sessionCommands, type LabMarkdownContext } from "./markdown.ts";
import { wordsFor } from "./words.ts";

/** A task's help: its hints, then its answer (Markdown from parseHelp, HTML from renderHelp). */
export interface HelpParts {
  hints: string[];
  answer: string;
}

const PARTS = new Set(["Hint 1", "Hint 2", "Answer"]);
const SHAPES = new Set(["Hint 1,Answer", "Hint 1,Hint 2,Answer"]);
const decode = (data: Uint8Array) => new TextDecoder().decode(data);

/**
 * A help file's parts, as Markdown (spec 3.2): ### Hint 1, an optional ### Hint 2, then
 * ### Answer, none empty, nothing before the first, and no code block in a hint, so a hint
 * cannot turn into the answer. Throws, naming `file`, on any other shape.
 */
export function parseHelp(src: string, file: string): HelpParts {
  const fail = (what: string): never => {
    throw new Error(`${file}: ${what}`);
  };
  const m = new Marked({ gfm: true });
  const parts: { name: string; tokens: Token[] }[] = [];
  for (const t of m.lexer(src)) {
    if (t.type === "heading" && (t as Tokens.Heading).depth <= 3) {
      const h = t as Tokens.Heading;
      if (h.depth !== 3 || !PARTS.has(h.text.trim())) fail(`"${h.raw.trim()}": a help file's headings are ### Hint 1, ### Hint 2 (optional) and ### Answer; use #### inside them`);
      parts.push({ name: h.text.trim(), tokens: [] });
    } else if (parts.length > 0) parts[parts.length - 1].tokens.push(t);
    else if (t.type !== "space") fail("a help file starts with ### Hint 1");
  }
  const names = parts.map((p) => p.name);
  if (!SHAPES.has(names.join(","))) fail(`its parts are ${names.join(", ") || "none"}: a help file has ### Hint 1, ### Hint 2 (optional), then ### Answer`);
  const text = (p: { tokens: Token[] }) => p.tokens.map((t) => t.raw).join("").trim();
  for (const p of parts) {
    if (!text(p)) fail(`### ${p.name} is empty`);
    if (p.name === "Answer") continue;
    let code = false;
    m.walkTokens(p.tokens, (t) => {
      if (t.type === "code") code = true;
    });
    if (code) fail(`### ${p.name} holds a code block: a hint names a command in inline code at most, so it cannot give the answer away`);
  }
  return { hints: parts.slice(0, -1).map(text), answer: text(parts[parts.length - 1]) };
}

/**
 * Each task's help as HTML, by task id; null for a lab without help (src/lab/load.ts: every task or none).
 * In a language other than English, `lab` is the lab in it (src/lab/locale.ts localize).
 */
export function renderHelp(lab: Lab, lang: Lang = "en"): Record<string, HelpParts> | null {
  const m = lab.manifest;
  if (!lab.files.some((f) => f.path.startsWith("help/"))) return null;
  // Help has no figures: each is shown once, in the instructions.
  const ctx: LabMarkdownContext = { labId: m.id, guided: isGuided(lab), figures: new Map(), used: new Set(), words: wordsFor(lang) };
  const names = new Set<string>();
  const out: Record<string, HelpParts> = {};
  for (const t of m.tasks) {
    const path = `help/${t.id}.md`;
    const file = `${m.id}/${path}`;
    const src = parseHelp(decode(lab.files.find((f) => f.path === path)!.data), file);
    const md = (text: string, part: "hint" | "answer") => labMarkdown(text, ctx, { file, minHeading: 4, help: { part, browser: m.vm.browser } });
    const answer = md(src.answer, "answer");
    for (const name of answer.files) {
      if (names.has(name)) throw new Error(`${file}: a file named ${name} is in another answer too: Save to the lab would replace it`);
      names.add(name);
    }
    out[t.id] = { hints: src.hints.map((h) => md(h, "hint").html), answer: answer.html };
  }
  return out;
}

/**
 * What a student sends to the machine from a task's answer, in order: its files (Save to the lab)
 * and its command blocks' commands (Paste in terminal). The VM tests run them (spec 6).
 */
export function answerSteps(lab: Lab, task: string): { files: { name: string; text: string }[]; commands: string[] } {
  const path = `help/${task}.md`;
  const f = lab.files.find((x) => x.path === path);
  if (!f) throw new Error(`${lab.manifest.id}: no ${path}`);
  const { answer } = parseHelp(decode(f.data), `${lab.manifest.id}/${path}`);
  const files: { name: string; text: string }[] = [];
  const commands: string[] = [];
  const m = new Marked({ gfm: true });
  m.walkTokens(m.lexer(answer), (t) => {
    if (t.type !== "code") return;
    const c = t as Tokens.Code;
    const words = (c.lang ?? "").split(/\s+/).filter(Boolean);
    const file = words.find((w) => w.startsWith("file="));
    // Save to the lab writes the block's text and a final newline, as Copy for it gives.
    if (file) files.push({ name: file.slice("file=".length), text: `${c.text}\n` });
    else commands.push(...(sessionCommands(c.text, words[0] ?? "") ?? []));
  });
  return { files, commands };
}
