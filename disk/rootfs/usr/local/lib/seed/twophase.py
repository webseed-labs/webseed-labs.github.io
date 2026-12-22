"""A victim Check in two phases, for a visit that takes longer than a Check
may run (as root, in the lab machine): the first run starts a detached visit,
and the next run reports how it went.

    import sys; sys.path.insert(0, "/usr/local/lib/seed")
    import twophase
    CHECK = twophase.Check("xss", __file__, visit_s=50, deadline=deadline,
                           visiting=VISITING, still=STILL)

    def visit(vid):            # python3 -I LAB.py visit ID
        CHECK.visit(vid, body)  # body(visiting) -> (passed, hint)

    sys.exit(CHECK.check())    # the Check

A first run writes the visit's state ("starting") and starts `python3 -I
SCRIPT visit ID` in a session of its own, then waits, within the Check's time
(deadline(0.5) > 0), until the visit says "visiting", and says `visiting`. The
visit writes its pid, then calls body(visiting): body calls visiting(seconds)
once it has reset what it reads, with the time it still needs, and returns
(passed, hint); a VictimError fails the visit with its hint. Then the visit
writes "done" with the result. A run while the visit goes on says `still`
(with the seconds left, {left}); the next run reports the result (once, the
same boot, within `fresh_s`); the run after that starts a new visit. One run
at a time: a run while another holds the lock says BUSY_CHECK.

The state is in /var/lib/seed/NAME/visit.json (the directory root's, 700;
the file 600), the visit's output in /var/log/seed/NAME-visit.log (600).
"""
import fcntl
import json
import os
import secrets
import subprocess
import sys
import time

import victim
from victim import VictimError

# A visit's result is reported by the next run of the Check within this time.
FRESH_S = 600.0

BUSY_CHECK = "This Check is already starting a visit. Run it again in a few seconds."
NOT_STARTED = "The Check's visit did not start. Run the Check again."
NO_RESULT = "The visit ended without a result. Run the Check again."
FAILED = "The Check's visit failed. Run the Check again."


def boot_id() -> str:
    with open("/proc/sys/kernel/random/boot_id") as f:
        return f.read().strip()


class Check:
    """A Check in two phases. name: the state's directory and log (see the module's text); script: the lab's
    module, run as `python3 -I script visit ID`; visit_s: how long a visit may take; deadline(reserve): the
    seconds left of the Check's own time; visiting, still: the hints of a first run and of a run meanwhile;
    ready(): None, or a hint that keeps a first run from starting a visit (a server of the lab's that is down)."""

    def __init__(self, name, script, *, visit_s, deadline, visiting, still, ready=None, fresh_s=FRESH_S):
        self.dir = f"/var/lib/seed/{name}"
        self.state = self.dir + "/visit.json"
        self.lock = self.dir + "/check.lock"
        self.log = f"/var/log/seed/{name}-visit.log"
        self.script = os.path.abspath(script)
        self.visit_s = visit_s
        self.deadline = deadline
        self.visiting = visiting
        self.still = still
        self.ready = ready
        self.fresh_s = fresh_s

    # --- the state ------------------------------------------------------------------------------

    def load(self):
        try:
            with open(self.state) as f:
                return json.load(f)
        except (OSError, ValueError):
            return None

    def save(self, st) -> None:
        os.makedirs(self.dir, mode=0o700, exist_ok=True)
        os.chmod(self.dir, 0o700)
        tmp = self.state + ".new"
        fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w") as f:
            json.dump(st, f)
        os.replace(tmp, self.state)

    def alive(self, st) -> bool:
        """True while the visit that st describes still runs (this boot, its own process)."""
        if not st or st.get("boot") != boot_id():
            return False
        try:
            with open(f"/proc/{int(st.get('pid', 0))}/cmdline", "rb") as f:
                args = f.read().split(b"\0")
        except (OSError, ValueError):
            return False
        return b"visit" in args and st["id"].encode() in args

    # --- the visit ------------------------------------------------------------------------------

    def visit(self, vid: str, body) -> None:
        """The detached visit (python3 -I script visit ID): body(visiting) -> (passed, hint)."""
        st = self.load()
        if not st or st.get("id") != vid or st.get("state") != "starting":
            return
        # The visit alone writes the state from now on, until it is done (check() only reads it meanwhile).
        st.update(pid=os.getpid())
        self.save(st)

        def visiting(seconds):
            st.update(state="visiting", ends=time.time() + seconds)
            self.save(st)

        try:
            passed, hint = body(visiting)
        except VictimError as e:
            passed, hint = False, str(e)
        except Exception as e:  # the result must be written whatever happens
            passed, hint = False, f"{FAILED}\nDetails: {type(e).__name__}: {e}"
        if not passed and not hint:
            hint = NO_RESULT
        st.update(state="done", passed=passed, hint=hint, ended=time.time())
        self.save(st)

    # --- the Check ------------------------------------------------------------------------------

    def check(self) -> int:
        os.makedirs(self.dir, mode=0o700, exist_ok=True)
        fd = os.open(self.lock, os.O_RDWR | os.O_CREAT, 0o600)
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            print(BUSY_CHECK)
            return 1
        st = self.load()
        if st and st.get("state") in ("starting", "visiting") and self.alive(st):
            print(self.still.format(left=max(1, round(st.get("ends", time.time() + self.visit_s) - time.time()))))
            return 1
        if st and st.get("state") == "done" and not st.get("reported") and st.get("boot") == boot_id() \
                and time.time() - st.get("ended", 0) < self.fresh_s:
            return self._report(st)
        return self._start()

    def _report(self, st) -> int:
        st["reported"] = True
        self.save(st)
        if st.get("hint"):
            print(st["hint"])
        return 0 if st.get("passed") else 1

    def _start(self) -> int:
        """Phase 1: starts the visit (which resets what it reads), and says so."""
        if not victim.firefox_running():
            print(victim.NOT_RUNNING)
            return 1
        if victim.ready_pid() is None:
            print(victim._starting())
            return 1
        hint = self.ready() if self.ready else None
        if hint:
            print(hint)
            return 1
        vid = secrets.token_hex(8)
        self.save({"id": vid, "boot": boot_id(), "state": "starting", "created": time.time(), "reported": False})
        # From here the visit writes the state (its pid first); this run only reads it, until it is done.
        os.makedirs(os.path.dirname(self.log), exist_ok=True)
        with open(self.log, "ab") as log:
            os.chmod(self.log, 0o600)
            p = subprocess.Popen([sys.executable, "-I", self.script, "visit", vid], stdin=subprocess.DEVNULL, stdout=log,
                                 stderr=log, start_new_session=True, close_fds=True)
        # Wait until the visit has reset what it reads (or could not), within the Check's time.
        while self.deadline(0.5) > 0:
            exited = p.poll() is not None
            now = self.load() or {}
            if now.get("id") != vid or now.get("state") == "visiting":
                break
            if now.get("state") == "done":
                return self._report(now)
            if exited:
                print(NOT_STARTED)
                return 1
            time.sleep(0.2)
        print(self.visiting)
        return 1
