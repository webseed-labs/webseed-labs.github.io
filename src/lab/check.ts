// What a Check runs and how its output becomes the hint (spec 6 and 8.5).
// Shared by the Node runtime (src/vm/lab.ts) and the page (site/client/tasks.ts).

/** A check's run limit. exec()'s own timeout limits only the connection, so callers abort the run with a signal. */
export const CHECK_TIMEOUT_MS = 45_000;
export const HINT_LINES = 20;
/** The hint is untrusted guest output: at most this many UTF-8 bytes of it reach the page. */
export const HINT_MAX_BYTES = 4096;
export const TIMEOUT_HINT = `The check did not finish within ${CHECK_TIMEOUT_MS / 1000} s.`;

export interface CheckResult {
  passed: boolean;
  /**
   * The first HINT_LINES lines of the check's output, cleaned by cleanText()
   * and capped at HINT_MAX_BYTES. It is still untrusted guest output: render it
   * as text, never as HTML.
   */
  hint: string;
  ms: number;
}

/** The program and arguments that run check `id`, as root in the guest. */
export function checkCommand(id: string): [string, string[]] {
  if (!/^[0-9]{2}$/.test(id)) throw new Error(`bad check id: ${JSON.stringify(id)}`);
  return ["bash", [`/opt/seed/lab/checks/${id}.sh`]];
}

// CSI (ESC [ ... final byte), OSC (ESC ] ... BEL or ESC \), and other two-byte ESC sequences.
const ESCAPES = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)?|\x1b[@-Z\\-_]/g;
// C0 controls except tab and newline, DEL, and C1 controls.
const CONTROLS = /[\x00-\x08\x0b-\x1f\x7f-\x9f]/g;

/** Text safe to show: escape sequences and control characters removed, line ends as "\n", at most `maxBytes` UTF-8 bytes. */
export function cleanText(text: string, maxBytes = HINT_MAX_BYTES): string {
  const clean = text.replace(/\r\n?/g, "\n").replace(ESCAPES, "").replace(CONTROLS, "");
  return capBytes(clean, maxBytes);
}

/** The longest prefix of `text` of at most `maxBytes` UTF-8 bytes that does not split a character. */
export function capBytes(text: string, maxBytes: number): string {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length <= maxBytes) return text;
  let end = maxBytes;
  // bytes[end] is the first byte left out; while it continues a character, cut before that character.
  while (end > 0 && (bytes[end] & 0xc0) === 0x80) end--;
  return new TextDecoder().decode(bytes.subarray(0, end));
}

/** The hint from a check's output: stdout then stderr, cleaned, the first HINT_LINES lines, trimmed and capped. */
export function checkHint(stdout: string, stderr: string): string {
  const lines = cleanText(`${stdout}${stderr}`, Infinity).split("\n").slice(0, HINT_LINES);
  return capBytes(lines.join("\n").trim(), HINT_MAX_BYTES);
}
