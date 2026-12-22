#!/bin/bash
# Task 3, in two phases (a visit takes longer than a Check may run). A first run
# starts a detached visit, which sets the IoT device's temperature back to 20,
# marks the IoT server's request log and flushes local-dns's cache; then a
# victim tab in the student's Firefox (victim.py, its own user context, no
# proxy) opens http://www.attacker32.com/ and stays there for up to a minute
# (the whole visit ends within rebinding.VISIT_S seconds). The next run
# reports the visit's result: it passes if the victim's own page set the IoT
# device's temperature to 88 through www.attacker32.com (lib/rebinding.py says
# how the Check knows that the request was the victim's, from its browser, and
# that the address came from the local DNS server). Each run ends within
# rebinding.BUDGET seconds of its start.
exec python3 -I - <<'PY'
import sys
sys.path.insert(0, "/opt/seed/lab/lib")
import rebinding  # first: the Check's time counts from here
from victim import VictimError

try:
    sys.exit(rebinding.check())
except VictimError as e:
    print(e)
    sys.exit(1)
PY
