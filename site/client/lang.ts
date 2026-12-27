// What the page's code does differently in each language (Chinese site spec): this is English's,
// which does nothing; the Chinese pages' build takes lang.zh.ts in its place (site/build.ts), so
// English pages carry none of it.

/**
 * Whether the language's text is Chinese, for the terminal's welcome box (site/client/welcome.ts):
 * a constant, so the English build drops the code that measures and breaks Chinese.
 */
export const CJK: boolean = false;

/** The columns a character takes in the terminal. */
export const charCols = (_ch: string): number => 1;

/** The rows a line takes on a terminal `cols` wide. */
export const lineRows = (text: string, cols: number): number => Math.max(1, Math.ceil(text.length / Math.max(1, cols)));

/** Whether a line may break between two characters with no space between them. */
export const breaks = (_before: string, _after: string): boolean => false;

/**
 * A Check's hint in the page's language: English as the lab machine prints it. A language whose
 * Check messages are fetched gives `later` the hint again once they are.
 */
export const localHint = (hint: string, _later: (hint: string) => void): string => hint;
