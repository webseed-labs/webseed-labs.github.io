#!/bin/bash
# Task 1: Alice, logged in, opens Samy's profile in a victim tab of the
# student's Firefox (victim.py); passes if an alert window opens in that tab.
# The evidence is the Check's own visit: nothing typed beforehand can open a
# window in it. The Check ends within xss.BUDGET seconds of its start.
exec python3 -I - <<'PY'
import sys
sys.path.insert(0, "/opt/seed/lab/lib")
import xss  # first: the Check's time counts from here
from victim import Victim, VictimError

alice = xss.login_soon("alice")
tab, error, loaded = None, None, True
try:
    with Victim(deadline=xss.deadline()) as v:
        tab = v.tab()
        tab.set_cookie(xss.HOST, "Elgg", alice(v.left()))
        loaded = xss.load(tab, xss.SITE + "/profile/samy", v.left)
        tab.wait(1)
        v.untouched()
except (VictimError, RuntimeError) as e:
    error = e
if tab is not None and any(kind == "alert" for kind, _ in tab.prompts):
    try:
        v.untouched()  # also if the visit ended early: what its tab said
    except VictimError as e:
        print(e)
        sys.exit(1)
    sys.exit(0)
if error is not None:
    print(error)
    sys.exit(1)
print("Alice, logged in, opened Samy's profile, but no alert window appeared.")
if not loaded:
    print(xss.SLOW)
sys.exit(1)
PY
