// WebSeed's lab page (spec 4): support, isolation, the tab lock and storage.
import { checkSupport, dataDiskInfo, opfsAvailable } from "unkernel/web";
import { cleanText } from "../../src/lab/check.ts";
import { readConfig } from "./config.ts";
import { ensureIsolation } from "./isolation.ts";
import { holdLabLock } from "./lock.ts";
import { MSG } from "./messages.ts";
import { browserStorage, diskChanged, pageStore, storagePlan } from "./storage.ts";
import { Ui } from "./ui.ts";

const ui = new Ui(document);

async function main(): Promise<void> {
  const config = readConfig(document);
  ui.state(MSG.state.checking);
  const support = await checkSupport();
  if (!support.ok) {
    ui.state(MSG.state.unsupported);
    ui.banner(MSG.unsupported(support.problems));
    return;
  }
  const isolated = await ensureIsolation();
  if (!isolated) ui.notice(MSG.oneCpu);
  if (!(await holdLabLock(config.id))) {
    ui.state(MSG.state.elsewhere);
    ui.banner(MSG.elsewhere);
    return;
  }
  const name = `seed-${config.id}`;
  const storage = await storagePlan(
    browserStorage(navigator, opfsAvailable, () => dataDiskInfo({ name, backend: "opfs" }).then((i) => i.exists)),
  );
  for (const n of storage.notices) ui.notice(n);
  if (diskChanged(pageStore, config.id, config.disk.sha256)) ui.notice(MSG.diskChanged);
  ui.state(MSG.state.starting);
}

main().catch((e: unknown) => {
  console.error(e);
  ui.state(MSG.state.failed);
  ui.banner(MSG.bootFailed(cleanText(e instanceof Error ? e.message : String(e), 1000)));
});
