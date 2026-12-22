// For the web labs' tests: victim Checks whose tabs something else touches
// while they run, as a student could (spec 5.4). Over the guest's victim.py
// goes a copy of it with a patch at its end (here, through the Check's own
// session); everything else is the guest's own code.
import { sh, type Vm } from "../../src/vm/boot.ts";

/** victim.py's hint (TOUCHED) when a Check's tab has come to the front. */
export const TOUCHED =
  "The Check plays the victim in a tab of its own in your Firefox, and that tab came to the front while the Check ran: you switched to it, or closed the tab you were on. Leave the Check's tabs alone, then run the Check again.";

const LIB = "/usr/local/lib/seed/victim.py";
const COPY = "/run/webseed-victim-patched.py";

/**
 * Runs f while every Victim runs victim.py with `patch` (Python) appended, then puts the guest's victim.py back.
 * The patch goes after the module's last line, so a run as a program (seed-browser wait) never reaches it.
 */
export async function withPatchedVictim<T>(vm: Vm["vm"], patch: string, f: () => Promise<T>): Promise<T> {
  await sh(vm, `cp ${LIB} ${COPY} && cat >>${COPY} <<'PY'\n\n${patch}\nPY\nmount --bind ${COPY} ${LIB}`);
  try {
    return await f();
  } finally {
    await sh(vm, `umount ${LIB} && rm -f ${COPY}`);
  }
}

// Each new tab comes to the front: BiDi's browsingContext.activate, as the student's click on it does.
const IN_FRONT = `
_made = Victim.tabs


def _tabs_in_front(self, n, **user_context):
    tabs = _made(self, n, **user_context)
    for t in tabs:
        self._call("browsingContext.activate", {"context": t._ctx}, "activate")
    return tabs


Victim.tabs = _tabs_in_front
`;

/** Runs f while every Victim brings its tabs to the front, then puts the guest's victim.py back. */
export async function withTabsInFront<T>(vm: Vm["vm"], f: () => Promise<T>): Promise<T> {
  return withPatchedVictim(vm, IN_FRONT, f);
}
