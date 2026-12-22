#!/bin/bash
# Task 2: the victim, in two tabs of the student's Firefox (victim.py) of
# the same fixed size, opens the defender's page on its own in both, then the
# attacker's page, http://www.cjlab-attacker.com/, in both at once. In the
# first tab, once the page has loaded and kept still for a second, the victim
# clicks the centre of the Explore Menu button that the attacker's page shows
# (where the page's frame of the defender's site has it), with the mouse:
# Firefox sends the click where a user's goes, into a frame too, and each
# document of the tab tells the Check what reached it. Passes if the attacker's
# page showed the defender's page in a frame, the button looked there as it
# does on the defender's own page (the Check compares screenshots of a band
# across it), the click went to the attacker's page and to no document but
# pages of the attacker's site framed in no other site's, and it opened SEED's
# hacked.html (a new document) within 3 s; and if in the second tab, where
# nobody clicked, the attacker's page stayed. Each tab is a new user context
# (its own cookies, storage and cache). The Check ends within
# clickjacking.BUDGET seconds of its start.
exec python3 -I - <<'PY'
import sys
sys.path.insert(0, "/opt/seed/lab/lib")
import clickjacking as cj  # first: the Check's time counts from here
from victim import Victim, VictimError

missing = cj.missing(cj.ATTACKER)
if missing:
    print(missing)
    sys.exit(1)
try:
    with Victim(deadline=cj.deadline()) as v:
        hint = cj.attack(v)
        v.untouched()
except VictimError as e:
    hint = str(e)
if hint:
    print(hint)
    sys.exit(1)
PY
