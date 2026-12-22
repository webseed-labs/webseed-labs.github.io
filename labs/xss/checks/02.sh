#!/bin/bash
# Task 2: Alice, logged in, opens Samy's profile in a victim tab of the
# student's Firefox (victim.py); passes if an alert window there shows her
# Elgg session cookie. The Check logs her in just before the visit, so the
# cookie's value is new: nothing typed beforehand can contain it. The Check
# ends within xss.BUDGET seconds of its start.
exec python3 -I - <<'PY'
import sys
sys.path.insert(0, "/opt/seed/lab/lib")
import xss  # first: the Check's time counts from here
from victim import Victim, VictimError

alice = xss.login_soon("alice")
tab, error, loaded, cookies = None, None, True, set()
try:
    with Victim(deadline=xss.deadline()) as v:
        tab = v.tab()
        cookie = alice(v.left())
        cookies.add(cookie)
        tab.set_cookie(xss.HOST, "Elgg", cookie)
        loaded = xss.load(tab, xss.SITE + "/profile/samy", v.left)
        tab.wait(1)
        # Elgg keeps the session's cookie; read it again in case it changed.
        cookies.add(tab.cookies(xss.HOST).get("Elgg") or cookie)
        v.untouched()
except (VictimError, RuntimeError) as e:
    error = e
alerts = [message or "" for kind, message in tab.prompts if kind == "alert"] if tab is not None else []
if any(c in m for m in alerts for c in cookies):
    try:
        v.untouched()  # also if the visit ended early: what its tab said
    except VictimError as e:
        print(e)
        sys.exit(1)
    sys.exit(0)
if error is not None:
    print(error)
    sys.exit(1)
if not alerts:
    print("Alice, logged in, opened Samy's profile, but no alert window appeared.")
else:
    said = " ".join(alerts[0].split())
    print("An alert window appeared when Alice opened Samy's profile, but it did not show her cookies.")
    print("It said: " + (said if len(said) <= 80 else said[:77] + "..."))
if not loaded:
    print(xss.SLOW)
sys.exit(1)
PY
