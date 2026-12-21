#!/bin/bash
# Task 2: Alice, logged in, opens http://www.attacker32.com/addfriend.html in a
# victim tab of the student's Firefox (victim.py), after the Check has removed
# any friendship between her and Samy. Passes if Samy is her friend
# afterwards, while the only Elgg actions on the site since her login that
# carried a session were sent with the session the Check logged her in with,
# and Elgg answered one of them without an error status (the lab's action
# log, which Apache writes as root). So neither an earlier friendship nor
# anyone's use of Elgg while the Check runs can pass it. (A change made
# directly with mysql, whose root password is SEED's, is out of scope, like
# sudo.) The Check ends within csrf.BUDGET seconds of its start.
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
        # From here on, every action on the site is in the log the Check reads.
        mark = csrf.log_mark()
        csrf.query(f"DELETE {csrf.FRIENDSHIPS}", timeout=v.left())
        tab.set_cookie(csrf.HOST, "Elgg", cookie)
        tab.goto(URL, wait="none")
        csrf.until(tab, lambda: csrf.acted(csrf.actions(mark), cookie) and csrf.is_friend(v.left()), 8, v.left)
        friend = csrf.is_friend(v.left())
        log = csrf.actions(mark)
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
