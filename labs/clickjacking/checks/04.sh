#!/bin/bash
# Task 4: Check 03's test and Check 02's test at once, each in tabs of its own
# (new user contexts) in the student's Firefox (victim.py). Passes if both
# pass: the defender's page still takes the top window when the Checks' own
# page frames it (its frame buster is in place), and the student's attacker
# page still shows it in a frame and turns the victim's click into SEED's
# hacked.html, with a second tab where nobody clicked staying on it (so the
# attacker's page defeats the frame buster). The Check ends within
# clickjacking.BUDGET seconds of its start.
exec python3 -I - <<'PY'
import sys
sys.path.insert(0, "/opt/seed/lab/lib")
import clickjacking as cj  # first: the Check's time counts from here
from victim import Victim, VictimError

missing = cj.missing(cj.DEFENDER) or cj.missing(cj.ATTACKER)
if missing:
    print(missing)
    sys.exit(1)
hints = []
try:
    with Victim(deadline=cj.deadline()) as v:
        test, control, tab = cj.new_views(v, 3)
        frame = cj.framing(v, tab, start=False)
        attacked = cj.attack(v, also=[(frame, cj.FRAMING)], views=(test, control))
        # The framing page has had all of attack()'s time to load and be busted.
        bust = cj.busted(frame, limit=1.0)
    if bust:
        hints.append(bust)
        if bust.startswith(cj.STAYED.format(framing=cj.FRAMING)):
            hints.append("Task 4 asks you to defeat the defender's frame buster of Task 3 from the attacker's page: keep the frame buster in the defender's page.")
    if attacked:
        hints.append(attacked)
except VictimError as e:
    hints = [str(e)]
if hints:
    print("\n".join(hints))
    sys.exit(1)
PY
