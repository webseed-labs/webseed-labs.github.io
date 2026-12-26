// Checks labs' Chinese translations (src/lab/locale.ts): each file against its English one, the
// pages' text rendered as the build renders it, and the Chinese house style (Chinese site spec,
// docs/superpowers/specs/2026-12-26-webseed-chinese-design.md). Prints errors and warnings; exits 1
// on an error.
// Usage: node scripts/zh-check.ts [--quiet] [LAB ...]   (every lab with a zh/ directory when none is named)
import { parseArgs } from "node:util";
import { loadLabs, type Lab } from "../src/lab/load.ts";
import { hasLang, localeProblems, localize } from "../src/lab/locale.ts";
import { renderHelp } from "../site/help.ts";
import { renderInstructions } from "../site/instructions.ts";

const { values, positionals } = parseArgs({ options: { quiet: { type: "boolean" } }, allowPositionals: true });
const all = await loadLabs();
const unknown = positionals.filter((p) => !all.some((l) => l.manifest.id === p));
if (unknown.length) throw new Error(`no lab ${unknown.join(", ")}`);
const labs = positionals.length ? all.filter((l) => positionals.includes(l.manifest.id)) : all.filter((l) => hasLang(l, "zh") && l.files.some((f) => f.path.startsWith("zh/")));

const CJK = "㐀-鿿";
/** The house style's mechanical part: what a reader of Chinese technical text notices first. */
const STYLE: [RegExp, string][] = [
  [/——|—|–/, "a dash: use a colon, a comma, parentheses or two sentences"],
  [new RegExp(`[${CJK}][A-Za-z0-9\`]|[A-Za-z0-9\`][${CJK}]`), "Chinese next to Latin letters, digits or inline code: put a half-width space between them"],
  [new RegExp(`[${CJK}][,.;:?!]|[,;:?!](?=[${CJK}])`), "half-width punctuation in Chinese text: use ，。；：？"],
  // A function's name keeps its own parentheses: strcpy() 遇到…
  [new RegExp(`[${CJK}]\\s*\\((?!\\))|(?<![A-Za-z0-9_]\\()\\)\\s*[${CJK}]`), "half-width parentheses in Chinese text: use （）"],
  [new RegExp(`[${CJK}]"|"[${CJK}]`), "straight quotes in Chinese text: use “ ”"],
  [/！/, "an exclamation mark"],
  [/您/, "您: the text says 你"],
  [/值得注意的是|需要注意的是|需要指出的是|值得一提的是|众所周知|总而言之|综上所述|不难发现|旨在|至关重要|深入探讨|赋能|无缝|助力|毋庸置疑/, "filler or hype"],
  [/进行(?:了)?(?:一次|一些)?(?:操作|设置|修改|配置|检查|攻击|分析|测试|处理|验证|比较|替换|访问)/, "进行 + verb: say the verb (修改, not 进行修改)"],
];

/** The lines of a Markdown file outside its code blocks and inline code, for the style checks. */
function prose(md: string): { line: number; text: string }[] {
  const out: { line: number; text: string }[] = [];
  let fence: string | null = null;
  md.split("\n").forEach((raw, i) => {
    const f = /^\s*(```+|~~~+)/.exec(raw);
    if (f) {
      if (fence === null) fence = f[1];
      else if (raw.trim().startsWith(fence)) fence = null;
      return;
    }
    if (fence !== null) return;
    const text = raw.replace(/`[^`]*`/g, (c) => `\`${"x".repeat(Math.max(1, c.length - 2))}\``).replace(/\]\([^)]*\)/g, "]");
    out.push({ line: i + 1, text });
  });
  return out;
}

function styleWarnings(lab: Lab): string[] {
  const out: string[] = [];
  const decode = (d: Uint8Array) => new TextDecoder().decode(d);
  for (const f of lab.files.filter((f) => f.path.startsWith("zh/") && f.path.endsWith(".md"))) {
    for (const { line, text } of prose(decode(f.data))) {
      for (const [re, why] of STYLE) {
        const m = re.exec(text);
        if (m) out.push(`${lab.manifest.id}/${f.path}:${line}: ${why}: …${text.slice(Math.max(0, m.index - 12), m.index + 14)}…`);
      }
    }
  }
  const json = lab.files.find((f) => f.path === "zh/lab.json");
  if (json) {
    const strings = JSON.stringify(JSON.parse(decode(json.data))).match(/"(?:[^"\\]|\\.)*"/g) ?? [];
    for (const s of strings) {
      const text = JSON.parse(s) as string;
      for (const [re, why] of STYLE) if (re.test(text.replace(/`[^`]*`/g, "`x`"))) out.push(`${lab.manifest.id}/zh/lab.json: ${why}: ${text}`);
    }
  }
  return out;
}

let errors = 0;
for (const lab of labs) {
  const id = lab.manifest.id;
  const { errors: e, warnings: w } = localeProblems(lab, "zh");
  const rendered: string[] = [];
  if (e.length === 0) {
    try {
      const zh = localize(lab, "zh");
      renderInstructions(zh, undefined, undefined, { lang: "zh", en: lab });
      renderHelp(zh, "zh");
    } catch (err) {
      rendered.push(`${id}: the Chinese page does not render: ${(err as Error).message}`);
    }
  }
  const style = styleWarnings(lab);
  const errs = [...e, ...rendered];
  errors += errs.length;
  console.log(`${id}: ${errs.length} errors, ${w.length + style.length} warnings`);
  for (const x of errs) console.log(`  error: ${x}`);
  if (!values.quiet) for (const x of [...w, ...style]) console.log(`  warning: ${x}`);
}
process.exit(errors ? 1 : 0);
