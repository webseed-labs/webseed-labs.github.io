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

// CSI (ESC [ ... final byte), OSC (ESC ] ... BEL or ESC \), device and other strings (ESC P, X, ^ or _
// ... ESC \, if they end), and the short ones (ESC, perhaps some of space to /, then one character:
// tput sgr0's ESC ( B, ESC =, ESC 7, ESC c).
const ESCAPES = /\x1b(?:\[[0-?]*[ -/]*(?:[@-~]|$)|\][^\x07\x1b]*(?:\x07|\x1b\\)?|[PX^_][^\x1b]*\x1b\\|[ -/]*[0-~])/g;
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

/**
 * What victim.py (disk/rootfs/usr/local/lib/seed/victim.py) says when a web lab's Check could not
 * look at the student's work just now: the browser was busy, still starting, stuck or slow. A
 * Check whose whole output is one of these has not judged the work, so the page records nothing
 * (test/check.test.ts keeps these in step with victim.py).
 */
export const NOT_READY = {
  BUSY: "Another Check is using the browser. Try again in a minute.",
  NOT_RUNNING: "Firefox is not running. Open the Browser tab, wait for Firefox, then run the Check again.",
  STARTING: "Firefox is still starting. Wait for its window to appear, then run the Check again.",
  STUCK: "Firefox's remote control was stuck, so Firefox was restarted. Run the Check again in a minute.",
  TIMEOUT: "The browser did not answer in time. Run the Check again.",
  ENDED: "The Check's browser session has already ended. Run the Check again.",
} as const;

/** Whether a failed Check's hint says only that it could not check just now (NOT_READY). */
export function notReady(hint: string): boolean {
  return (Object.values(NOT_READY) as string[]).includes(hint.trim());
}

/** The hint from a check's output: stdout then stderr, cleaned, the first HINT_LINES lines, trimmed and capped. */
export function checkHint(stdout: string, stderr: string): string {
  const lines = cleanText(`${stdout}${stderr}`, Infinity).split("\n").slice(0, HINT_LINES);
  return capBytes(lines.join("\n").trim(), HINT_MAX_BYTES);
}
