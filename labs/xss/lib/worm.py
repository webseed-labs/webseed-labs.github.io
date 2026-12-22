"""Check 06 of the XSS lab (as root, in the lab machine), in two phases: the
worm's two victims, Alice and then Boby, take longer than a Check may run on a
slow or busy machine (about 20 s on a fast one).

    import sys; sys.path.insert(0, "/opt/seed/lab/lib")
    import worm        # first, so that the Check's time counts from here
    sys.exit(worm.check())

A first run starts a detached visit (`python3 worm.py visit ID`). Once it holds
the victim lock, the visit marks the lab's request log, resets what it reads
and plays both victims (checks/06.sh says how), all within VISIT_S seconds.
The next run of the Check reports how the visit went (a result is reported
once, within FRESH_S); the run after that starts a new visit. A visit whose
tabs the student touches stops at once (victim.py's guard).
"""
import json
import os
import secrets
import subprocess
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import xss  # noqa: E402  (first: the Check's time counts from here)
import victim  # noqa: E402  (xss puts /usr/local/lib/seed on the path)
from victim import Victim, VictimError  # noqa: E402

# The detached visit's whole time, from its Victim to its end.
VISIT_S = 50.0
# A visit's result is reported by the next run of the Check within this time.
FRESH_S = 600.0
# In the visit: how long a login may take, how long each victim's page may take
# to load, and how long its scripts then have to act (Alice's, then Boby's).
LOGIN_S = 20.0
LOAD_S = 15.0
ACT_S = (10.0, 12.0)
STATE_DIR = "/var/lib/seed/xss"
STATE = STATE_DIR + "/visit.json"
LOCK = STATE_DIR + "/check.lock"
VISIT_LOG = "/var/log/seed/xss-visit.log"

VISITING = ("Alice and Boby are visiting Elgg, one after the other, in a hidden tab of your Firefox: leave it alone, and do not use Elgg meanwhile. "
            "Run this Check again in about a minute.")
STILL = "Alice and Boby are still visiting Elgg (about {left} s more): do not use Elgg meanwhile. Run this Check again after that."
BUSY_CHECK = "This Check is already starting a visit. Run it again in a few seconds."
NOT_ALICE = "Alice, logged in, opened Samy's profile, but her profile did not change, so the Check did not go on to Boby."


def deadline(reserve: float = 0.0) -> float:
    """What is left of xss.BUDGET since the Check started, less `reserve`."""
    return max(0.0, xss.BUDGET - reserve - (time.monotonic() - xss.START))


def boot_id() -> str:
    with open("/proc/sys/kernel/random/boot_id") as f:
        return f.read().strip()


def load_state():
    try:
        with open(STATE) as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def save_state(st) -> None:
    os.makedirs(STATE_DIR, mode=0o700, exist_ok=True)
    os.chmod(STATE_DIR, 0o700)
    tmp = STATE + ".new"
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        json.dump(st, f)
    os.replace(tmp, STATE)


def visit_alive(st) -> bool:
    """True while the visit that st describes still runs (this boot, its own process)."""
    if not st or st.get("boot") != boot_id():
        return False
    try:
        with open(f"/proc/{int(st.get('pid', 0))}/cmdline", "rb") as f:
            args = f.read().split(b"\0")
    except (OSError, ValueError):
        return False
    return b"visit" in args and st["id"].encode() in args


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
            # Only Alice's profile fields may be left to act for Boby.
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
    st = load_state()
    if not st or st.get("id") != vid or st.get("state") != "starting":
        return
    # The visit alone writes the state from now on, until it is done (check() only reads it meanwhile).
    st.update(pid=os.getpid())
    save_state(st)

    def visiting(left):
        st.update(state="visiting", ends=time.time() + left + 1)
        save_state(st)

    try:
        passed, hint = verdict(_victims(visiting))
    except (VictimError, RuntimeError) as e:
        passed, hint = False, str(e)
    except Exception as e:  # the result must be written whatever happens
        passed, hint = False, f"The Check's visit failed. Run the Check again.\nDetails: {type(e).__name__}: {e}"
    st.update(state="done", passed=passed, hint=hint, ended=time.time())
    save_state(st)


# --- the Check ------------------------------------------------------------------------------------

def _report(st) -> int:
    st["reported"] = True
    save_state(st)
    if st.get("hint"):
        print(st["hint"])
    return 0 if st.get("passed") else 1


def _start() -> int:
    """Phase 1: starts the visit (which resets what it reads), and says so."""
    if not victim.firefox_running():
        print(victim.NOT_RUNNING)
        return 1
    if victim.ready_pid() is None:
        print(victim._starting())
        return 1
    vid = secrets.token_hex(8)
    save_state({"id": vid, "boot": boot_id(), "state": "starting", "created": time.time(), "reported": False})
    # From here the visit writes the state (its pid first); this run only reads it, until it is done.
    os.makedirs(os.path.dirname(VISIT_LOG), exist_ok=True)
    with open(VISIT_LOG, "ab") as log:
        os.chmod(VISIT_LOG, 0o600)
        p = subprocess.Popen([sys.executable, "-I", os.path.abspath(__file__), "visit", vid], stdin=subprocess.DEVNULL, stdout=log,
                             stderr=log, start_new_session=True, close_fds=True)
    # Wait until the visit has reset what it reads (or could not), within the Check's time.
    while deadline(0.5) > 0:
        exited = p.poll() is not None
        now = load_state() or {}
        if now.get("id") != vid or now.get("state") == "visiting":
            break
        if now.get("state") == "done":
            return _report(now)
        if exited:
            print("The Check's visit did not start. Run the Check again.")
            return 1
        time.sleep(0.2)
    print(VISITING)
    return 1


def check() -> int:
    import fcntl

    os.makedirs(STATE_DIR, mode=0o700, exist_ok=True)
    fd = os.open(LOCK, os.O_RDWR | os.O_CREAT, 0o600)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        print(BUSY_CHECK)
        return 1
    st = load_state()
    if st and st.get("state") in ("starting", "visiting") and visit_alive(st):
        print(STILL.format(left=max(1, round(st.get("ends", time.time() + VISIT_S) - time.time()))))
        return 1
    if st and st.get("state") == "done" and not st.get("reported") and st.get("boot") == boot_id() \
            and time.time() - st.get("ended", 0) < FRESH_S:
        return _report(st)
    return _start()


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "visit":
        visit(sys.argv[2])
        sys.exit(0)
    print("usage: worm.py visit ID", file=sys.stderr)
    sys.exit(2)
