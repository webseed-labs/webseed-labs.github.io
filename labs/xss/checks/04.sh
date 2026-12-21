#!/bin/bash
# Task 4: the Check removes Samy from Alice's friends; then Alice, logged in,
# opens Samy's profile in a victim tab of the student's Firefox (victim.py).
# Passes if Samy is her friend afterwards, while the only Elgg actions on the
# site since her login were sent with the session the Check logged her in
# with, and Elgg answered one of them without an error status (the lab's
# action log, which Apache writes as root). So neither an earlier friendship
# nor the student's own use of Elgg while the Check runs can pass it. (A
# change made directly with mysql, whose root password is SEED's, is out of
# scope, like sudo.) The Check ends within xss.BUDGET seconds of its start.
exec python3 -I - <<'PY'
import sys
sys.path.insert(0, "/opt/seed/lab/lib")
import xss  # first: the Check's time counts from here
from victim import Victim, VictimError

ALICE = xss.USERS["alice"][0]
alice = xss.login_soon("alice")
loaded = True
try:
    with Victim(deadline=xss.deadline()) as v:
        xss.sql(xss.unfriend(ALICE, xss.SAMY), timeout=v.left())
        tab = v.tab()
        cookie = alice(v.left())
        tab.set_cookie(xss.HOST, "Elgg", cookie)
        mark = xss.log_mark()
        loaded = xss.load(tab, xss.SITE + "/profile/samy", v.left)
        is_friend = lambda: xss.state([], timeout=v.left(), friend=(ALICE, xss.SAMY))[1]
        xss.until(tab, lambda: xss.acted(xss.actions(mark), cookie) and is_friend(), 4, v.left)
        friend = is_friend()
        log = xss.actions(mark)
except (VictimError, RuntimeError) as e:
    print(e)
    sys.exit(1)
by_visit, other = xss.acted(log, cookie), xss.others(log, {cookie})
if friend and by_visit and not other:
    sys.exit(0)
if not friend:
    print("Alice, logged in, opened Samy's profile, but Samy is not her friend afterwards.")
    if not loaded:
        print(xss.SLOW)
elif other:
    print(xss.OVERLAP)
else:
    print("Samy became Alice's friend while the Check ran, but not from the page the Check opened as Alice.")
    print("Run the Check again, and do not change Elgg's database while it runs.")
sys.exit(1)
PY
