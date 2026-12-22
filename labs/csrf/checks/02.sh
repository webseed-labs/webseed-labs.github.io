#!/bin/bash
# Task 2: Alice, logged in, opens http://www.attacker32.com/addfriend.html in a
# victim tab of the student's Firefox (victim.py), after the Check has removed
# any friendship between her and Samy. Passes if Samy is her friend afterwards,
# while every Elgg action that carried a session, from the Check's mark (just
# before its reset) until its last read, came from the session the Check logged
# her in with, and one did. The lab's request log, which Apache writes as root,
# has each request the moment Apache has read it, so it also has actions still
# running; before its reset, the Check waits until Apache is handling no other
# request, so what started earlier has ended by then. So neither an earlier
# friendship nor anyone's use of Elgg while the Check runs can pass it. (A
# change made directly with mysql, whose root password is SEED's, is out of
# scope, like sudo.) The Check ends within csrf.BUDGET seconds of its start.
exec python3 -I - <<'PY'
import sys
sys.path.insert(0, "/opt/seed/lab/lib")
import csrf  # first: the Check's time counts from here
from victim import Victim, VictimError

URL = csrf.ATTACKER + "/addfriend.html"
missing = csrf.missing_page(URL)
if missing:
    print(missing)
    sys.exit(1)
alice = csrf.login_soon("alice")
try:
    with Victim(deadline=csrf.deadline()) as v:
        tab = v.tab()
        cookie = alice(v.left())
        # Marks the log, then waits until Apache is handling no other request:
        # what started earlier has ended before the reset below, and every
        # action that starts later is in the log after the mark.
        mark = csrf.log_mark(v.left)
        csrf.query(f"DELETE {csrf.FRIENDSHIPS}", timeout=v.left())
        tab.set_cookie(csrf.HOST, "Elgg", cookie)
        tab.goto(URL, wait="none")
        csrf.until(tab, lambda: csrf.acted(csrf.actions(mark), cookie) and csrf.is_friend(v.left()), 8, v.left)
        friend = csrf.is_friend(v.left())
        log = csrf.actions(mark)
        v.untouched()
except (VictimError, RuntimeError) as e:
    print(e)
    sys.exit(1)
by_visit, other = csrf.acted(log, cookie), csrf.others(log, {cookie})
if friend and by_visit and not other:
    sys.exit(0)
if not friend:
    print(f"Alice, logged in, opened {URL}, but Samy is not her friend afterwards.")
    if not by_visit and csrf.anonymous(log):
        print(csrf.NO_COOKIE)
elif other:
    print(csrf.OVERLAP)
else:
    print("Samy became Alice's friend while the Check ran, but not from the page the Check opened as Alice.")
    print("Run the Check again, and do not change Elgg's database while it runs.")
sys.exit(1)
PY
