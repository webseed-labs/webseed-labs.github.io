#!/bin/bash
# Task 4: Check 03's test, then Check 02's, in the same two tabs (new user
# contexts) of the student's Firefox (victim.py): both open the Checks' own
# framing page, whose frame of the defender's page must take each tab to the
# defender's page within 4 s after it loaded (the frame buster is in place),
# then the attacker's page. Passes if both pass: the student's attacker page
# still shows the defender's page in a frame and turns the victim's click into
# SEED's hacked.html, with the second tab, where nobody clicked, staying on
# it (so the attacker's page defeats the frame buster). If the frame buster did
# not act, the Check opens the defender's page in both tabs itself and gives
# the hints of both tests. The Check ends within clickjacking.BUDGET seconds of
# its start.
exec python3 -I - <<'PY'
import sys
sys.path.insert(0, "/opt/seed/lab/lib")
import clickjacking as cj  # first: the Check's time counts from here
from victim import Victim, VictimError

missing = cj.missing(cj.DEFENDER) or cj.missing(cj.ATTACKER)
if missing:
    print(missing)
    sys.exit(1)
try:
    with Victim(deadline=cj.deadline()) as v:
        hint = cj.attack(v, bust=True)
        v.untouched()
except VictimError as e:
    hint = str(e)
if hint:
    print(hint)
    sys.exit(1)
PY
