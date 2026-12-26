// The box a lab's terminal shows before its first prompt (lab.json
// terminals[].welcome): what the tab is for, and where to start. The lab
// gives plain text; the page adds the colours, so `code` stands out. It is
// written to the terminal only: it is not the student's work, so Export's
// transcript leaves it out. Chinese takes two columns a character and wraps between characters
// (site/client/lang.zh.ts): the code for it is in the Chinese pages' build only (CJK).

import { breaks, charCols, CJK } from "./lang.ts";

const ESC = "\x1b[";
const RESET = `${ESC}0m`;
const STYLE = {
  border: `${ESC}90m`,
  brand: `${ESC}1;32m`,
  title: `${ESC}1m`,
  label: `${ESC}2m`,
  bullet: `${ESC}32m`,
  code: `${ESC}36m`,
} as const;
type Style = keyof typeof STYLE | null;

/** Below this many columns the rule leaves too little room, so the lines are printed without it. */
const MIN_BOX_COLS = 30;
/**
 * The widest the text gets. The box is a rule down its left side only, with no right edge or
 * padding, so a terminal that narrows afterwards (a narrower window, the divider moved) wraps
 * a long row as text, not as broken box art.
 */
const MAX_BOX_COLS = 60;
const BULLET = "›";

/** A run of text in one style; a word is the pieces between two spaces, or a tight one none. */
interface Piece {
  text: string;
  style: Style;
}
type Word = Piece[] & { tight?: boolean };

const clean = (s: string) => s.replace(/[\x00-\x1f\x7f-\x9f]/g, "");
const width = (w: Word) => w.reduce((n, p) => n + (CJK ? [...p.text].reduce((m, ch) => m + charCols(ch), 0) : p.text.length), 0);
const gap = (w: Word) => (CJK && w.tight ? 0 : 1);

/** A lab's line as words; text between backticks is code. */
function words(line: string, style: Style = null): Word[] {
  const out: Word[] = [];
  let word: Word = [];
  let code = false;
  let text = "";
  let last = "";
  const flush = () => {
    if (text) word.push({ text, style: code ? "code" : style });
    text = "";
  };
  for (const ch of clean(line)) {
    if (ch === "`") {
      flush();
      code = !code;
    } else if (ch === " ") {
      flush();
      if (word.length) out.push(word);
      word = [];
      last = "";
    } else {
      if (CJK) {
        if (last && breaks(last, ch)) {
          flush();
          out.push(word);
          word = Object.assign([], { tight: true });
        }
        last = ch;
      }
      text += ch;
    }
  }
  flush();
  if (word.length) out.push(word);
  return out;
}

/** Cuts a word longer than `max` into pieces that fit. */
function cut(word: Word, max: number): Word[] {
  const out: Word[] = [];
  let part: Word = [];
  let used = 0;
  for (const p of word) {
    for (const ch of p.text) {
      const n = CJK ? charCols(ch) : 1;
      if (used && used + n > max) {
        out.push(part);
        part = [];
        used = 0;
      }
      const prev = part[part.length - 1];
      if (prev?.style === p.style) prev.text += ch;
      else part.push({ text: ch, style: p.style });
      used += n;
      if (used >= max) {
        out.push(part);
        part = [];
        used = 0;
      }
    }
  }
  if (part.length) out.push(part);
  // The pieces are one word: the first sits where the word did, the rest follow it without a space.
  if (CJK) out.forEach((w, i) => (w.tight = i ? true : word.tight));
  return out;
}

/** Greedy word wrap to `max` columns. */
function wrap(ws: Word[], max: number): Word[][] {
  const rows: Word[][] = [];
  let row: Word[] = [];
  let used = 0;
  for (const w of ws.flatMap((w) => (width(w) > max ? cut(w, max) : [w]))) {
    if (row.length && used + gap(w) + width(w) > max) {
      rows.push(row);
      row = [];
      used = 0;
    }
    used += (row.length ? gap(w) : 0) + width(w);
    row.push(w);
  }
  if (row.length) rows.push(row);
  return rows;
}

/** A row's words with their colours; a space between two code words stays inside the coloured run. */
function paint(row: Word[]): string {
  let out = "";
  let current: Style = null;
  const put = (text: string, style: Style) => {
    if (style !== current) {
      if (current) out += RESET;
      if (style) out += STYLE[style];
      current = style;
    }
    out += text;
  };
  row.forEach((word, i) => {
    if (i > 0 && gap(word)) put(" ", current === "code" && word[0].style === "code" ? "code" : null);
    for (const p of word) put(p.text, p.style);
  });
  if (current) out += RESET;
  return out;
}

const rowWidth = (row: Word[]) => row.reduce((n, w, i) => n + width(w) + (i ? gap(w) : 0), 0);

/**
 * The welcome box for a terminal `cols` wide: the lab's title and the tab's
 * label, then each line after a bullet, beside a rule. Rows end with "\r\n"; a blank row follows.
 */
export function welcomeBanner(o: { title: string; label: string; lines: string[]; cols: number }): string {
  const header: Word[] = [
    [{ text: "WebSeed", style: "brand" }],
    [{ text: "·", style: "border" }],
    ...words(o.title, "title"),
    [{ text: "·", style: "border" }],
    ...words(o.label, "label"),
  ];
  const lines = o.lines.map((l) => words(l));
  const boxed = o.cols >= MIN_BOX_COLS;
  // The text's width: the box fits its text, but never more than the terminal or MAX_BOX_COLS.
  const room = boxed ? Math.min(o.cols, MAX_BOX_COLS) - 2 : o.cols;
  const natural = Math.max(rowWidth(header), ...lines.map((l) => 2 + rowWidth(l)));
  const inner = Math.min(room, natural);

  // Each row: [painted text, its width].
  const out: Array<[string, number]> = [];
  for (const r of wrap(header, inner)) out.push([paint(r), rowWidth(r)]);
  out.push(["", 0]);
  for (const l of lines) {
    wrap(l, inner - 2).forEach((r, i) => {
      const lead = i === 0 ? `${STYLE.bullet}${BULLET}${RESET} ` : "  ";
      out.push([lead + paint(r), 2 + rowWidth(r)]);
    });
  }

  if (!boxed) return out.map(([text]) => text).join("\r\n") + "\r\n\r\n";
  const side = `${STYLE.border}│${RESET}`;
  return out.map(([text]) => (text ? `${side} ${text}` : side)).join("\r\n") + "\r\n\r\n";
}
