import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { ROOT } from "../../src/paths.ts";
import { loadLab, type Lab } from "../../src/lab/load.ts";
import { sh } from "../../src/vm/boot.ts";
import { buildPrebuilt, prebuiltFiles, runCheck, startLab } from "../../src/vm/lab.ts";

const FIXTURE = join(ROOT, "test", "fixtures", "labs", "hello");

describe("the lab runtime, with the fixture lab", { timeout: 1_200_000 }, () => {
  let lab: Lab;
  before(async () => {
    lab = await loadLab(FIXTURE);
    await buildPrebuilt(lab);
  });

  test("build.sh's output becomes the bundle's prebuilt/, and is reused", async () => {
    assert.deepEqual(prebuiltFiles(lab).map((f) => f.path), ["hello"]);
    assert.equal(await buildPrebuilt(lab), "up to date");
  });

  test("a lab boots with its bundle, sets up, and runs checks", async () => {
    const m = await startLab(lab);
    try {
      assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
      assert.equal(await sh(m.vm, "cat ~/lab/hello.txt", { user: "seed" }), "Hello from the fixture lab.\n");
      assert.equal((await sh(m.vm, "/opt/seed/run/hello/hello")).trim(), "hello from a prebuilt program");
      assert.match(await sh(m.vm, "ss -Hltn"), /10\.9\.0\.99:7777/);
      const before = await runCheck(m, "01");
      assert.equal(before.passed, false);
      assert.match(before.hint, /answer\.txt/);
      await sh(m.vm, "echo 42 > ~/lab/answer.txt", { user: "seed" });
      const after = await runCheck(m, "01");
      assert.equal(after.passed, true);
      assert.equal(after.hint, "hello: passed");
    } finally {
      await m.close();
    }
  });
});
