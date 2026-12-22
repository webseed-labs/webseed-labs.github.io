"""Check 06 of the XSS lab (as root, in the lab machine), in two phases: the
worm's two victims, Alice and then Boby, take longer than a Check may run on a
slow or busy machine (about 20 s on a fast one).

    import sys; sys.path.insert(0, "/opt/seed/lab/lib")
    import worm        # first, so that the Check's time counts from here
    sys.exit(worm.check())

A first run starts a detached visit (`python3 worm.py visit ID`; twophase.py
says how). Once it holds the victim lock, the visit marks the lab's request
log, resets what it reads and plays both victims (checks/06.sh says how), all
within VISIT_S seconds. The next run of the Check reports how the visit went
(a result is reported once, within twophase.FRESH_S); the run after that
starts a new visit. A visit whose tabs the student touches stops at once
(victim.py's guard).
"""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import xss  # noqa: E402  (first: the Check's time counts from here)
import twophase  # noqa: E402  (xss puts /usr/local/lib/seed on the path)
from victim import Victim  # noqa: E402

# The detached visit's whole time, from its Victim to its end.
VISIT_S = 50.0
# In the visit: how long a login may take, how long each victim's page may take
# to load, and how long its scripts then have to act (Alice's, then Boby's).
LOGIN_S = 20.0
LOAD_S = 15.0
ACT_S = (10.0, 12.0)

VISITING = ("Alice and Boby are visiting Elgg, one after the other, in a hidden tab of your Firefox: leave it alone, and do not use Elgg meanwhile. "
            "Run this Check again in about a minute.")
STILL = "Alice and Boby are still visiting Elgg (about {left} s more): do not use Elgg meanwhile. Run this Check again after that."
NOT_ALICE = "Alice, logged in, opened Samy's profile, but her profile did not change, so the Check did not go on to Boby."
AFTER_ALICE = ("After Alice's visit, the lab's web server was still busy with a request (from her page, or from your own Firefox), "
               "so the Check did not go on to Boby.\n"
               "Let your own pages finish loading, do not use the lab's sites while the Check runs, and run the Check again.")


def deadline(reserve: float = 0.0) -> float:
    """What is left of xss.BUDGET since the Check started, less `reserve`."""
    return max(0.0, xss.BUDGET - reserve - (time.monotonic() - xss.START))


CHECK = twophase.Check("xss", __file__, visit_s=VISIT_S, deadline=deadline, visiting=VISITING, still=STILL)


# --- the visit ------------------------------------------------------------------------------------

def verdict(r: dict) -> tuple:
    """(passed, hint) from what the visit saw (see _victims())."""
    other = r["other"]
    if r["step"] == 2 and r["friend"] and r["boby_changed"] and r["boby_copy"] and r["by_visit"] and not other:
        return True, ""
    lines = []
    if r["step"] == 1 and not r["alice_changed"]:
        lines.append(NOT_ALICE)
        if not r["loaded"]:
            lines.append(xss.SLOW)
    elif other:
        lines.append(xss.OVERLAP)
    elif r["step"] == 1:
        lines.append("Alice's profile changed while the Check ran, but not from the page the Check opened as Alice.")
        lines.append("Run the Check again, and do not change Elgg's database while it runs.")
    elif not r["friend"] or not r["boby_changed"] or not r["boby_copy"]:
        lines.append("Alice, logged in, opened Samy's profile, and her profile changed.")
        lines.append("Then Boby, logged in, opened Alice's profile (not Samy's), but:")
        if not r["friend"]:
            lines.append("- Samy is not Boby's friend afterwards.")
        if not r["boby_changed"]:
            lines.append("- Boby's profile did not change.")
        elif not r["boby_copy"]:
            lines.append("- Boby's profile changed, but it is not a copy of Alice's (each field of hers, the same in his), so it would not spread from Boby.")
        if not r["loaded"]:
            lines.append(xss.SLOW)
    else:
        lines.append("Then Boby's friends and profile changed while the Check ran, but not from the page the Check opened as Boby.")
        lines.append("Run the Check again, and do not change Elgg's database while it runs.")
    return False, "\n".join(lines)


def _idle(left) -> None:
    """Waits until Apache is handling no request (log_mark()'s wait: its mark is
    not needed); RuntimeError(AFTER_ALICE) if it stays busy."""
    try:
        xss.log_mark(left)
    except RuntimeError as e:
        raise RuntimeError(AFTER_ALICE if str(e) == xss.BUSY else str(e)) from None


def _victims(visiting) -> dict:
    """Alice's visit, then Boby's (checks/06.sh); calls visiting() once the
    resets are done. Raises VictimError or RuntimeError with a hint."""
    alice_guid, boby_guid = xss.USERS["alice"][0], xss.USERS["boby"][0]
    logins = {u: xss.login_soon(u, timeout=LOGIN_S) for u in ("alice", "boby")}
    r = {"step": 1, "loaded": True, "alice_changed": False, "friend": False, "boby_changed": False, "boby_copy": False, "by_visit": False}
    with Victim(deadline=VISIT_S) as v:

        def guard():
            # A visit whose tabs the student has touched stops at once (untouched() says how).
            if v.touched:
                v.untouched()

        def until(test, limit):
            ok = xss.until(tab, lambda: v.touched or test(), limit, v.left)
            guard()
            return ok

        tab = v.tab()
        cookies = {u: wait(v.left()) for u, wait in logins.items()}
        # Marks the log, then waits until Apache is handling no other request:
        # what started earlier has ended before the reset below, and every
        # action that starts later is in the log after the mark.
        mark = xss.log_mark(v.left)
        xss.sql(xss.unfriend(boby_guid, xss.SAMY) + xss.reset_profile("alice", "boby") + xss.RESET_SITE_NAME, timeout=v.left())
        visiting(v.left())
        now = lambda: xss.state(["alice", "boby"], timeout=v.left(), friend=(boby_guid, xss.SAMY))  # noqa: E731
        # 1. Alice on Samy's profile.
        tab.set_cookie(xss.HOST, "Elgg", cookies["alice"])
        r["loaded"] = xss.load(tab, xss.SITE + "/profile/samy", v.left, LOAD_S, stop=lambda: v.touched)
        guard()
        alice = until(lambda: xss.acted(xss.actions(mark), cookies["alice"]) and xss.changed("alice", now()[0]["alice"]), ACT_S[0])
        if alice and not xss.others(xss.actions(mark), set(cookies.values())):
            # 2. Boby on Alice's profile.
            r["step"] = 2
            # Only Alice's profile fields may be left to act for Boby: her page
            # goes first (with any request it could still send), and once Apache
            # is idle nothing of hers is still arriving, so the reset is the last
            # word on her page, and no request of her page's carries Boby's cookie.
            tab.goto("about:blank")
            _idle(v.left)
            xss.sql(xss.clear_page("alice", since=xss.EPOCH), timeout=v.left())
            tab.set_cookie(xss.HOST, "Elgg", cookies["boby"])
            r["loaded"] = xss.load(tab, xss.SITE + "/profile/alice", v.left, LOAD_S, stop=lambda: v.touched)
            guard()

            def done():
                p, friend = now()
                return friend and xss.copied(p["alice"][0], p["boby"][0])

            until(lambda: xss.acted(xss.actions(mark), cookies["boby"]) and done(), ACT_S[1])
            p, r["friend"] = now()
            r["boby_changed"], r["boby_copy"] = xss.changed("boby", p["boby"]), xss.copied(p["alice"][0], p["boby"][0])
            r["by_visit"] = xss.acted(xss.actions(mark), cookies["boby"])
        else:
            r["alice_changed"] = xss.changed("alice", now()[0]["alice"])
        log = xss.actions(mark)
        v.untouched()
    r["other"] = xss.others(log, set(cookies.values()))
    return r


def visit(vid: str) -> None:
    """The detached visit: python3 worm.py visit ID, started by check()."""

    def body(visiting):
        try:
            return verdict(_victims(lambda left: visiting(left + 1)))
        except RuntimeError as e:
            return False, str(e)

    CHECK.visit(vid, body)


def check() -> int:
    return CHECK.check()


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "visit":
        visit(sys.argv[2])
        sys.exit(0)
    print("usage: worm.py visit ID", file=sys.stderr)
    sys.exit(2)
