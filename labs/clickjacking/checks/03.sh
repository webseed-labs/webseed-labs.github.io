#!/bin/bash
# Task 3: the victim, in a tab of the student's Firefox (victim.py), opens the
# Checks' own page http://www.cjlab-attacker.com/webseed-check/frame.html (a
# frame of http://www.cjlab.com/ and nothing else, served from a folder only
# root can change, on the attacker's site, so the defender's page gets the
# same Referer from it as from the student's attacker page, the attacker's
# origin). Passes if, within 4 s of that page loading, the tab is on a page
# of www.cjlab.com: the defender's page, in the frame, took the top window.
# The tab is a new user context. The Check ends within clickjacking.BUDGET
# seconds of its start.
exec python3 -I - <<'PY'
import sys
sys.path.insert(0, "/opt/seed/lab/lib")
import clickjacking as cj  # first: the Check's time counts from here
from victim import Victim, VictimError

missing = cj.missing(cj.DEFENDER)
if missing:
    print(missing)
    sys.exit(1)
try:
    with Victim(deadline=cj.deadline()) as v:
        hint = cj.busted(cj.framing(v))
        v.untouched()
except VictimError as e:
    hint = str(e)
if hint:
    print(hint)
    sys.exit(1)
PY
