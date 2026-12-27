// lang.ts for the Chinese pages (Chinese site spec): Chinese takes two terminal columns a character,
// and a Check's English messages are shown in Chinese (check-text.zh.ts, loaded when a hint is first
// shown, so the page's code does not carry it).

/** Wide characters, as the terminal draws them: CJK, Hangul, full-width forms. */
const WIDE = /[\u1100-\u115f\u2e80-\u303e\u3041-\u33ff\u3400-\u4dbf\u4e00-\u9fff\ua000-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/;
/** Marks a line does not start with, and marks it does not end with. */
const NO_START = /[，。、；：？！）」』”’》〉…—·%,.;:?!)\]}]/;
const NO_END = /[（「『“‘《〈(\[{]/;

export const CJK: boolean = true;

/** Chinese takes two columns a character. */
export const charCols = (ch: string): number => (WIDE.test(ch) ? 2 : 1);

/** A wide character that does not fit moves to the next row. */
export const lineRows = (text: string, cols: number): number => {
  let n = 1, at = 0;
  for (const ch of text) {
    if (at && at + charCols(ch) > cols) n++, (at = 0);
    at += charCols(ch);
  }
  return n;
};

/** A line breaks between any two characters, one of them Chinese, but before closing punctuation or after opening. */
export const breaks = (a: string, b: string): boolean => (WIDE.test(a) || WIDE.test(b)) && !NO_START.test(b) && !NO_END.test(a);

let translate: ((hint: string) => string) | undefined;
let loading: Promise<unknown> | undefined;

export function localHint(hint: string, later: (hint: string) => void): string {
  if (translate) return translate(hint);
  loading ??= import("./check-text.zh.ts").then(async (m) => (translate = await m.translator()));
  void loading.then(() => later(translate!(hint)));
  return hint;
}
