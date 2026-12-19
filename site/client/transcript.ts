// One terminal's output for Export (spec 8.3 and 8.6): the last 2 MB, kept
// in page memory, as plain text.
import { cleanText } from "../../src/lab/check.ts";
import { MSG } from "./messages.ts";

export const TRANSCRIPT_MAX_BYTES = 2 * 1024 * 1024;
export const DROPPED_NOTE = `${MSG.transcriptDropped}\n`;

export class Transcript {
  #chunks: Uint8Array[] = [];
  #bytes = 0;
  #dropped = false;

  add(data: Uint8Array): void {
    this.#chunks.push(data.slice());
    this.#bytes += data.length;
    while (this.#bytes > TRANSCRIPT_MAX_BYTES) {
      const first = this.#chunks[0];
      const extra = this.#bytes - TRANSCRIPT_MAX_BYTES;
      if (first.length <= extra) {
        this.#chunks.shift();
        this.#bytes -= first.length;
      } else {
        this.#chunks[0] = first.subarray(extra);
        this.#bytes -= extra;
      }
      this.#dropped = true;
    }
  }

  get bytes(): number {
    return this.#bytes;
  }

  /** The output with escape sequences and control characters removed. */
  text(): string {
    const all = new Uint8Array(this.#bytes);
    let at = 0;
    for (const c of this.#chunks) {
      all.set(c, at);
      at += c.length;
    }
    const text = cleanText(new TextDecoder().decode(all), Infinity);
    return this.#dropped ? DROPPED_NOTE + text : text;
  }
}
