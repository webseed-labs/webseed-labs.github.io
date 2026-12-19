// WebSeed's lab page (spec 4): checks that this browser can run the lab machine.
import { checkSupport } from "unkernel/web";
import { cleanText } from "../../src/lab/check.ts";
import { readConfig } from "./config.ts";
import { MSG } from "./messages.ts";
import { Ui } from "./ui.ts";

const ui = new Ui(document);

async function main(): Promise<void> {
  readConfig(document);
  ui.state(MSG.state.checking);
  const support = await checkSupport();
  if (!support.ok) {
    ui.state(MSG.state.unsupported);
    ui.banner(MSG.unsupported(support.problems));
    return;
  }
  ui.state(MSG.state.starting);
}

main().catch((e: unknown) => {
  console.error(e);
  ui.state(MSG.state.failed);
  ui.banner(MSG.bootFailed(cleanText(e instanceof Error ? e.message : String(e), 1000)));
});
