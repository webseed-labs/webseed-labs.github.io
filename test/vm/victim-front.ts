// For the web labs' tests: victim Checks whose tabs come to the front of the
// student's Firefox, as a student's click on one does (spec 5.4). Over the
// guest's victim.py goes a copy of it whose Victim.tabs() brings each new tab
// to the front (BiDi's browsingContext.activate, through the Check's own
// session); everything else is the guest's own code.
import { sh, type Vm } from "../../src/vm/boot.ts";

/** victim.py's hint (TOUCHED) when a Check's tab has come to the front. */
export const TOUCHED =
  "The Check plays the victim in a tab of its own in your Firefox, and that tab came to the front while the Check ran: you switched to it, or closed the tab you were on. Leave the Check's tabs alone, then run the Check again.";

const LIB = "/usr/local/lib/seed/victim.py";
const COPY = "/run/webseed-victim-front.py";
// After the module's last line, so a run as a program (seed-browser wait) never reaches it.
const PATCH = `
# test/vm/victim-front.ts: each new tab comes to the front.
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
  await sh(vm, `cp ${LIB} ${COPY} && cat >>${COPY} <<'PY'\n${PATCH}PY\nmount --bind ${COPY} ${LIB}`);
  try {
    return await f();
  } finally {
    await sh(vm, `umount ${LIB} && rm -f ${COPY}`);
  }
}
