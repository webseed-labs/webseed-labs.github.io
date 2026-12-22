#!/bin/bash
# Task 3: the Check empties Alice's profile (every field, SEED's display name
# back) and gives her brief description a made-up text (removed again at the
# end, if it is still there); then Alice, logged in, opens
# http://www.attacker32.com/editprofile.html in a victim tab of the student's
# Firefox (victim.py). Passes if afterwards her brief description says the
# handout's "Samy is my Hero" (in any case), where everybody can see it, while
# every Elgg action that carried a session, from the Check's mark (just before
# its reset) until its last read, came from the session the Check logged her in
# with, and one did. The lab's request log, which Apache writes as root, has
# each request the moment Apache has read it, so it also has actions still
# running; before its reset, the Check waits until Apache is handling no other
# request, so what started earlier has ended by then. So neither an earlier
# change nor anyone's use of Elgg while the Check runs can pass it. (A change
# made directly with mysql, whose root password is SEED's, is out of scope,
# like sudo.) The Check ends within csrf.BUDGET seconds of its start.
exec python3 -I - <<'PY'
import sys
sys.path.insert(0, "/opt/seed/lab/lib")
import csrf  # first: the Check's time counts from here
from victim import Victim, VictimError

URL = csrf.ATTACKER + "/editprofile.html"
PHRASE = "Samy is my Hero"
missing = csrf.missing_page(URL)
if missing:
    print(missing)
    sys.exit(1)
alice = csrf.login_soon("alice")
said = lambda values: any(PHRASE.lower() in v.lower() for v, _ in values)
# The made-up text while it may be in her profile; the Check removes it at the
# end, within the second it keeps for that.
made_up = None
try:
    with Victim(deadline=csrf.deadline(reserve=1.0)) as v:
        tab = v.tab()
        cookie = alice(v.left())
        # Marks the log, then waits until Apache is handling no other request:
        # what started earlier has ended before the reset below, and every
        # action that starts later is in the log after the mark.
        mark = csrf.log_mark(v.left)
        made_up = csrf.marker()
        csrf.query(csrf.reset_profile() + csrf.set_field("briefdescription", made_up), timeout=v.left())
        tab.set_cookie(csrf.HOST, "Elgg", cookie)
        tab.goto(URL, wait="none")
        csrf.until(tab, lambda: csrf.acted(csrf.actions(mark), cookie) and said(csrf.field("briefdescription", v.left())), 8, v.left)
        brief = csrf.field("briefdescription", v.left(), drop=made_up)
        made_up = None  # removed by that read
        log = csrf.actions(mark)
        v.untouched()
except (VictimError, RuntimeError) as e:
    print(e)
    sys.exit(1)
finally:
    if made_up:
        try:
            csrf.query(csrf.unset("briefdescription", made_up), timeout=1.0)
        except RuntimeError:
            pass
by_visit, other = csrf.acted(log, cookie), csrf.others(log, {cookie})
public = all(a == csrf.ACCESS_PUBLIC for _, a in brief)
if said(brief) and public and by_visit and not other:
    sys.exit(0)
if not said(brief):
    print(f'Alice, logged in, opened {URL}, but her brief description does not say "{PHRASE}" afterwards.')
    if not by_visit and csrf.anonymous(log):
        print(csrf.NO_COOKIE)
elif other:
    print(csrf.OVERLAP)
elif not by_visit:
    print("Alice's brief description changed while the Check ran, but not from the page the Check opened as Alice.")
    print("Run the Check again, and do not change Elgg's database while it runs.")
else:
    print(f'Alice\'s brief description says "{PHRASE}" now, but not everybody can see it: its access level is not Public.')
sys.exit(1)
PY
