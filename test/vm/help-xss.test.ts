// The XSS lab's answers (labs/xss/help/NN.md), run in the lab machine and checked.
//
// Most of this lab is interactive: the student types a payload into an Elgg page in
// Firefox (the answers' `firefox` blocks) or edits Apache's configuration. The build
// side (Copy for Firefox, Paste in terminal) is tested elsewhere; here we drive the
// same answers through the machine and let each task's real Check judge the result:
//
//   - Tasks 01, 02, 04, 05, 06: the `firefox` payload is stored in Samy's profile the
//     way the student's save does it (a POST to Elgg's own profile-edit form, logged in
//     as Samy), then the Check logs a victim in and opens Samy's profile in the real
//     Firefox, where the payload runs. So these answers run, just reaching the page
//     through the form instead of through Copy for Firefox.
//   - Task 03: the payload is stored the same way; its answer also starts `nc -lknv 5555`
//     in a terminal, which we do NOT run (it is an interactive listener). The Check
//     listens on port 5555 itself when nothing does, so the answer is still judged.
//   - Task 07: the answer's commands (sudo sed on the two configs, then apache2ctl
//     graceful) run verbatim, as seed, and Check 07 judges the result.
//   - Task 00 (Preparation): no Check and nothing to run; it only explains Firefox's
//     Developer Tools. Verified by hand in the browser. Here we only assert its answer
//     carries no commands or files to send to the machine.
//
// The payloads come from the answers' `firefox` blocks; no firefox block becomes a
// command, so answerSteps() carries only task 03's nc and task 07's shell commands.
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Marked, type Tokens } from "marked";
import { LABS_DIR, loadLab, type Lab } from "../../src/lab/load.ts";
import { SLACK } from "../../src/budgets.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { startLab, runCheck, type LabVm } from "../../src/vm/lab.ts";
import { parseHelp, answerSteps } from "../../site/help.ts";

const URL = "http://www.seed-server.com";
const VISITING =
  "Alice and Boby are visiting Elgg, one after the other, in a hidden tab of your Firefox: leave it alone, and do not use Elgg meanwhile. Run this Check again in about a minute.";
const STILL = /^Alice and Boby are still visiting Elgg \(about \d+ s more\): do not use Elgg meanwhile\. Run this Check again after that\.$/;

/** The text of every ```… firefox``` block in task NN's answer, in order. */
function firefoxPayloads(lab: Lab, task: string): string[] {
  const f = lab.files.find((x) => x.path === `help/${task}.md`);
  assert.ok(f, `help/${task}.md`);
  const { answer } = parseHelp(new TextDecoder().decode(f.data), `xss/help/${task}.md`);
  const m = new Marked({ gfm: true });
  const out: string[] = [];
  m.walkTokens(m.lexer(answer), (t) => {
    if (t.type !== "code") return;
    const words = ((t as Tokens.Code).lang ?? "").split(/\s+/).filter(Boolean);
    if (words.includes("firefox")) out.push((t as Tokens.Code).text);
  });
  return out;
}

describe("Cross-Site Scripting Attack lab: the answers", { timeout: 1_800_000 * SLACK }, () => {
  let m: LabVm;
  let dir: string;
  let data: string;
  let lab: Lab;
  const seed = (cmd: string, input?: string) => sh(m.vm, cmd, input === undefined ? { user: "seed", timeoutMs: 120_000 } : { user: "seed", timeoutMs: 120_000, input });
  const sql = (q: string) => sh(m.vm, `mysql -u root -pdees elgg_seed -N -e "${q}"`);

  /** Clears Samy's profile fields, so only the task under test is on his profile. */
  const clearSamy = () => sql("DELETE FROM elgg_annotations WHERE entity_guid = 59 AND name LIKE 'profile:%'");

  /**
   * Stores PAYLOAD in one field of Samy's profile, the way the student's save does: a POST to
   * Elgg's own profile-edit form, logged in as Samy, its line ends as a browser sends them (CRLF).
   * FIELD is briefdescription or description.
   */
  const storeOnSamy = async (field: string, payload: string) => {
    await run(m.vm, "cat > /tmp/xss-payload", { user: "seed", input: payload.replaceAll("\n", "\r\n") });
    const script = `set -u
U=${URL}
j=$(mktemp)
tokens() { curl -s -b "$j" -c "$j" "$U$1" | grep -o 'name="__elgg_t[a-z]*" value="[^"]*"' | sed 's/name="\\([^"]*\\)" value="\\([^"]*\\)"/\\1=\\2/' | sort -u | paste -sd'&'; }
curl -s -o /dev/null -b "$j" -c "$j" --data "$(tokens /login)&username=samy&password=seedsamy" "$U/action/login"
code=$(curl -s -o /dev/null -w '%{http_code}' -b "$j" -c "$j" \\
  --data "$(tokens /profile/samy/edit)" \\
  --data "name=Samy" \\
  --data "accesslevel[${field}]=2" \\
  --data "guid=59" \\
  --data-urlencode "${field}@/tmp/xss-payload" \\
  "$U/action/profile/edit")
echo "$code"
`;
    const code = (await seed(script)).trim();
    assert.match(code, /^(200|302)$/, `profile-edit answered ${code}`);
    // Elgg stored exactly one copy of the field (the save, not an echo of the raw markup elsewhere).
    assert.equal(await sql(`SELECT count(*) FROM elgg_annotations WHERE entity_guid = 59 AND name = 'profile:${field}'`), "1\n");
  };

  /** A victim Check expected to pass. */
  const passes = async (id: string) => {
    const r = await runCheck(m, id);
    console.log(`check ${id}: ${r.passed ? "passed" : "failed"} in ${Math.round(r.ms)} ms${r.passed ? "" : `: ${r.hint}`}`);
    assert.equal(r.passed, true, `check ${id}: ${r.hint}`);
  };

  /** Check 06 across its two phases: pass once the detached visits have finished. */
  const passes06 = async () => {
    const first = await runCheck(m, "06");
    if (first.passed) return;
    assert.equal(first.hint, VISITING, `check 06 phase 1: ${first.hint}`);
    const t0 = Date.now();
    for (;;) {
      await new Promise((resolve) => setTimeout(resolve, 5_000));
      const r = await runCheck(m, "06");
      if (r.passed) {
        console.log(`check 06: passed ${Math.round((Date.now() - t0) / 1000)} s after phase 1`);
        return;
      }
      assert.ok(r.hint === VISITING || STILL.test(r.hint), `check 06 during the visit: ${r.hint}`);
      assert.ok(Date.now() - t0 < 120_000 * SLACK, "check 06's visit did not finish");
    }
  };

  before(async () => {
    dir = await mkdtemp(join(tmpdir(), "webseed-help-xss-"));
    data = join(dir, "data.img");
    lab = await loadLab(join(LABS_DIR, "xss"));
    m = await startLab(lab, { dataDisk: data });
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
    console.log(`setup ${Math.round(m.setup.ms)} ms, Firefox ready ${Math.round(m.firefoxReadyMs ?? -1)} ms`);
  });
  after(async () => {
    try {
      await m?.close();
    } finally {
      if (dir) await rm(dir, { recursive: true, force: true });
    }
  });

  test("task 00's answer only explains the tools: nothing to run", () => {
    const s = answerSteps(lab, "00");
    assert.equal(s.files.length, 0);
    assert.equal(s.commands.length, 0);
    assert.equal(firefoxPayloads(lab, "00").length, 0);
  });

  test("task 01: the alert payload opens an alert window for the viewer", async () => {
    await clearSamy();
    const [payload] = firefoxPayloads(lab, "01");
    await storeOnSamy("briefdescription", payload);
    await passes("01");
  });

  test("task 02: the payload shows the viewer's cookies", async () => {
    await clearSamy();
    const [payload] = firefoxPayloads(lab, "02");
    await storeOnSamy("briefdescription", payload);
    await passes("02");
  });

  test("task 03: the payload sends the viewer's cookie to 10.9.0.1:5555 (nc not run; the Check listens itself)", async () => {
    await clearSamy();
    const [payload] = firefoxPayloads(lab, "03");
    await storeOnSamy("briefdescription", payload);
    await passes("03");
  });

  test("task 04: the payload adds Samy as the viewer's friend", async () => {
    await clearSamy();
    const [payload] = firefoxPayloads(lab, "04");
    await storeOnSamy("description", payload);
    await passes("04");
  });

  test("task 05: the payload changes the viewer's profile, not Samy's", async () => {
    await clearSamy();
    const [payload] = firefoxPayloads(lab, "05");
    await storeOnSamy("description", payload);
    await passes("05");
  });

  test("task 06: the worm spreads from Alice to Boby", async () => {
    await clearSamy();
    const [payload] = firefoxPayloads(lab, "06");
    await storeOnSamy("description", payload);
    await passes06();
  });

  test("task 07: the answer's config changes make the CSP areas pass", async () => {
    const { commands } = answerSteps(lab, "07");
    assert.ok(commands.length >= 3, "task 07 has shell commands");
    await seed(commands.join("\n"));
    await passes("07");
  });
});
