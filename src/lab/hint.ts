// A Check's English message in another language (src/lab/locale.ts, a lab's zh/checks.json). The
// English is as the script has it, between its quotes: its placeholders ($name, ${name}, $1,
// $(...), {name}, %s) match whatever the script filled in, and the translation puts the same text
// where it names the same placeholder. Shared by the page (site/client/lang.zh.ts) and the tests.

export type CheckText = [en: string, translated: string];

interface Pattern {
  re: RegExp;
  /** The placeholders, in the order of the pattern's groups (the first time each appears). */
  names: string[];
  /** Whether the message has words of its own: one of placeholders only would match any line. */
  words: boolean;
}

const patterns = new Map<string, Pattern>();

/** The placeholder at `s[i]`, if one starts there: its whole text. */
function placeholder(s: string, i: number): string | null {
  const rest = s.slice(i);
  if (rest.startsWith("$(")) {
    let depth = 0;
    for (let j = 1; j < rest.length; j++) {
      if (rest[j] === "(") depth++;
      else if (rest[j] === ")" && --depth === 0) return rest.slice(0, j + 1);
    }
    return null;
  }
  return /^(\$\{[A-Za-z_][A-Za-z0-9_#:%/.-]*\}|\$[A-Za-z_][A-Za-z0-9_]*|\$[0-9]|\{[A-Za-z_][A-Za-z0-9_.]*\}|%[sd])/.exec(rest)?.[0] ?? null;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A message as the script has it, in parts: the text it prints, and its placeholders. */
function parts(en: string): Array<{ text: string } | { placeholder: string }> {
  const out: Array<{ text: string } | { placeholder: string }> = [];
  for (let i = 0; i < en.length; ) {
    // An escaped character in the script's quotes prints as itself.
    if (en[i] === "\\" && i + 1 < en.length && `"\\$\`'`.includes(en[i + 1])) {
      out.push({ text: en[i + 1] });
      i += 2;
      continue;
    }
    const p = placeholder(en, i);
    out.push(p ? { placeholder: p } : { text: en[i] });
    i += p ? p.length : 1;
  }
  return out;
}

/** A message's placeholders, each once, in order. */
export const placeholders = (s: string): string[] => [...new Set(parts(s).flatMap((p) => ("placeholder" in p ? [p.placeholder] : [])))];

/** The message's English as a pattern for a whole line. */
function pattern(en: string): Pattern {
  const known = patterns.get(en);
  if (known) return known;
  const names: string[] = [];
  let re = "";
  let text = "";
  for (const p of parts(en)) {
    if ("text" in p) {
      re += escapeRe(p.text);
      text += p.text;
    } else {
      const n = names.indexOf(p.placeholder);
      if (n < 0) {
        names.push(p.placeholder);
        re += "(.*?)";
      } else re += `\\${n + 1}`;
    }
  }
  const made = { re: new RegExp(`^${re}$`), names, words: /[A-Za-z]{2}/.test(text) };
  patterns.set(en, made);
  return made;
}

/**
 * `text` in the translation's language when a message's English matches all of it: what its
 * placeholders matched goes where the translation names them, itself translated if a message
 * matches it (a nested command's message: "got no answer$(... echo ' in time')"). Null if none matches.
 */
function translateText(text: string, texts: readonly CheckText[], depth: number): string | null {
  for (const [en, tr] of texts) {
    const { re, names, words } = pattern(en);
    const m = words ? re.exec(text) : null;
    if (!m) continue;
    let out = "";
    for (let i = 0; i < tr.length; ) {
      const p = placeholder(tr, i);
      const n = p ? names.indexOf(p) : -1;
      if (p && n >= 0) {
        const got = m[n + 1];
        out += (depth < 2 && /[A-Za-z]{2}/.test(got) && translateText(got, texts, depth + 1)) || got;
        i += p.length;
      } else {
        out += tr[i];
        i++;
      }
    }
    return out;
  }
  return null;
}

/** One line of a Check's hint in the translation's language, or as it is if no message matches it. */
export function translateLine(line: string, texts: readonly CheckText[]): string {
  const text = line.trim();
  if (!text) return line;
  const out = translateText(text, texts, 0);
  return out === null ? line : line.slice(0, line.indexOf(text)) + out;
}
