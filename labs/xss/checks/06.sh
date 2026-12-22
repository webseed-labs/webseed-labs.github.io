#!/bin/bash
# Task 6: the Check empties Alice's and Boby's profiles (every field, SEED's
# display names back, nothing else on their profile pages: no widgets, no
# message board), gives the site its name from SEED's database back (Elgg shows
# it on every page), and removes Samy from Boby's friends. Then, in a victim
# tab of the student's Firefox (victim.py), Alice, logged in, opens Samy's
# profile. Once her profile has changed, the Check again removes whatever her
# visit may have put on her profile page outside her profile fields (widgets,
# message board posts, objects she made), and Boby, logged in, opens Alice's
# profile (not Samy's). So what acts for Boby on that page can only be in
# Alice's profile fields. Passes if Boby then has Samy as a friend and his
# profile holds a copy of hers (each field of hers that is not empty holds just
# the same in his), so it would spread from him too: SEED's DOM and Link
# approaches both do this. Each change must come with an action sent with the
# session the Check logged that user in with, and no one else may use Elgg
# meanwhile (the lab's request log, which Apache writes as root the moment it
# has read a request, so it has actions still running too; before its resets,
# the Check waits until Apache is handling no other request, so what started
# earlier has ended by then).
#
# Both visits use one tab (one cookie jar, with each user's Elgg cookie in
# turn), so Boby's page loads Elgg's scripts from the cache. The Check ends
# within xss.BUDGET seconds of its start.
exec python3 -I - <<'PY'
import sys
sys.path.insert(0, "/opt/seed/lab/lib")
import xss  # first: the Check's time counts from here
from victim import Victim, VictimError

ALICE, BOBY = xss.USERS["alice"][0], xss.USERS["boby"][0]
logins = {u: xss.login_soon(u) for u in ("alice", "boby")}
step, loaded, cookies = 1, True, {}
try:
    with Victim(deadline=xss.deadline()) as v:
        tab = v.tab()
        cookies = {u: wait(v.left()) for u, wait in logins.items()}
        # Marks the log, then waits until Apache is handling no other request:
        # what started earlier has ended before the reset below, and every
        # action that starts later is in the log after the mark.
        mark = xss.log_mark(v.left)
        xss.sql(xss.unfriend(BOBY, xss.SAMY) + xss.reset_profile("alice", "boby") + xss.RESET_SITE_NAME, timeout=v.left())
        now = lambda: xss.state(["alice", "boby"], timeout=v.left(), friend=(BOBY, xss.SAMY))
        # 1. Alice on Samy's profile.
        tab.set_cookie(xss.HOST, "Elgg", cookies["alice"])
        loaded = xss.load(tab, xss.SITE + "/profile/samy", v.left)
        alice = xss.until(tab, lambda: xss.acted(xss.actions(mark), cookies["alice"]) and xss.changed("alice", now()[0]["alice"]), 4, v.left)
        if alice and not xss.others(xss.actions(mark), set(cookies.values())):
            # 2. Boby on Alice's profile.
            step = 2
            # Only Alice's profile fields may be left to act for Boby.
            xss.sql(xss.clear_page("alice", since=xss.EPOCH), timeout=v.left())
            tab.set_cookie(xss.HOST, "Elgg", cookies["boby"])
            loaded = xss.load(tab, xss.SITE + "/profile/alice", v.left)

            def done():
                p, friend = now()
                return friend and xss.copied(p["alice"][0], p["boby"][0])

            xss.until(tab, lambda: xss.acted(xss.actions(mark), cookies["boby"]) and done(), 5, v.left)
            p, friend = now()
            boby_changed, boby_copy = xss.changed("boby", p["boby"]), xss.copied(p["alice"][0], p["boby"][0])
            by_visit = xss.acted(xss.actions(mark), cookies["boby"])
        else:
            alice_changed = xss.changed("alice", now()[0]["alice"])
        log = xss.actions(mark)
        v.untouched()
except (VictimError, RuntimeError) as e:
    print(e)
    sys.exit(1)
other = xss.others(log, set(cookies.values()))
if step == 2 and friend and boby_changed and boby_copy and by_visit and not other:
    sys.exit(0)
if step == 1 and not alice_changed:
    print("Alice, logged in, opened Samy's profile, but her profile did not change, so the Check did not go on to Boby.")
    if not loaded:
        print(xss.SLOW)
elif other:
    print(xss.OVERLAP)
elif step == 1:
    print("Alice's profile changed while the Check ran, but not from the page the Check opened as Alice.")
    print("Run the Check again, and do not change Elgg's database while it runs.")
elif not friend or not boby_changed or not boby_copy:
    print("Alice, logged in, opened Samy's profile, and her profile changed.")
    print("Then Boby, logged in, opened Alice's profile (not Samy's), but:")
    if not friend:
        print("- Samy is not Boby's friend afterwards.")
    if not boby_changed:
        print("- Boby's profile did not change.")
    elif not boby_copy:
        print("- Boby's profile changed, but it is not a copy of Alice's (each field of hers, the same in his), so it would not spread from Boby.")
    if not loaded:
        print(xss.SLOW)
else:
    print("Then Boby's friends and profile changed while the Check ran, but not from the page the Check opened as Boby.")
    print("Run the Check again, and do not change Elgg's database while it runs.")
sys.exit(1)
PY
