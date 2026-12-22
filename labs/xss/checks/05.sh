#!/bin/bash
# Task 5: the Check empties Alice's profile (every field, SEED's display name
# back, and nothing else on her profile page: no widgets, no message board
# posts); then Alice, logged in, opens Samy's profile in a victim tab of the
# student's Firefox (victim.py). Passes if afterwards her profile has changed,
# while every Elgg action from the Check's mark (just before its reset) until
# its last read came from the session the Check logged her in with, and one did
# (the lab's request log, which Apache writes as root the moment it has read a
# request, so it has actions still running too; before its reset, the Check
# waits until Apache is handling no other request, so what started earlier has
# ended by then), and Samy's own profile has not changed. So neither an earlier
# change nor the student's own use of Elgg while the Check runs can pass it.
# The Check ends within xss.BUDGET seconds of its start.
exec python3 -I - <<'PY'
import sys
sys.path.insert(0, "/opt/seed/lab/lib")
import xss  # first: the Check's time counts from here
from victim import Victim, VictimError

alice = xss.login_soon("alice")
loaded = True
try:
    with Victim(deadline=xss.deadline()) as v:
        tab = v.tab()
        cookie = alice(v.left())
        # Marks the log, then waits until Apache is handling no other request:
        # what started earlier has ended before the reset below, and every
        # action that starts later is in the log after the mark.
        mark = xss.log_mark(v.left)
        xss.sql(xss.reset_profile("alice"), timeout=v.left())
        samy = xss.state(["samy"], timeout=v.left())[0]
        tab.set_cookie(xss.HOST, "Elgg", cookie)
        loaded = xss.load(tab, xss.SITE + "/profile/samy", v.left)
        is_changed = lambda: xss.changed("alice", xss.state(["alice"], timeout=v.left())[0]["alice"])
        xss.until(tab, lambda: xss.acted(xss.actions(mark), cookie) and is_changed(), 4, v.left)
        now = xss.state(["alice", "samy"], timeout=v.left())[0]
        alice_changed, samy_same = xss.changed("alice", now["alice"]), now["samy"] == samy["samy"]
        log = xss.actions(mark)
        v.untouched()
except (VictimError, RuntimeError) as e:
    print(e)
    sys.exit(1)
by_visit, other = xss.acted(log, cookie), xss.others(log, {cookie})
if alice_changed and by_visit and not other and samy_same:
    sys.exit(0)
if not alice_changed:
    print("Alice, logged in, opened Samy's profile, but her profile did not change.")
    if not loaded:
        print(xss.SLOW)
elif other:
    print(xss.OVERLAP)
elif not by_visit:
    print("Alice's profile changed while the Check ran, but not from the page the Check opened as Alice.")
    print("Run the Check again, and do not change Elgg's database while it runs.")
else:
    print("Alice's profile changed, but so did Samy's own profile while the Check ran.")
    print("Run the Check again, and do not change Samy's profile while it runs.")
sys.exit(1)
PY
