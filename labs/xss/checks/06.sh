#!/bin/bash
# Task 6, in two phases (lib/worm.py): the two victims take longer than a Check
# may run on a slow machine. A first run starts a detached visit; the next run
# reports its result (each run ends within xss.BUDGET seconds of its start, the
# visit within worm.VISIT_S seconds).
#
# The visit empties Alice's and Boby's profiles (every field, SEED's display
# names back, nothing else on their profile pages: no widgets, no message
# board), gives the site its name from SEED's database back (Elgg shows it on
# every page), and removes Samy from Boby's friends. Then, in a victim tab of
# the student's Firefox (victim.py), Alice, logged in, opens Samy's profile.
# Once her profile has changed, her tab leaves Samy's page (for about:blank),
# the visit waits until Apache is handling no request (so nothing her page
# sent is still arriving), removes whatever her visit may have put on her
# profile page outside her profile fields (widgets, message board posts,
# objects she made), and Boby, logged in, opens Alice's profile
# (not Samy's). So what acts for Boby on that page can only be in Alice's
# profile fields. Passes if Boby then has Samy as a friend and his profile
# holds a copy of hers (each field of hers that is not empty holds just the
# same in his), so it would spread from him too: SEED's DOM and Link approaches
# both do this. Each change must come with an action sent with the session the
# visit logged that user in with, and no one else may use Elgg meanwhile (the
# lab's request log, which Apache writes as root the moment it has read a
# request, so it has actions still running too; before its resets, the visit
# waits until Apache is handling no other request, so what started earlier has
# ended by then).
#
# Both visits use one tab (one cookie jar, with each user's Elgg cookie in
# turn), so Boby's page loads Elgg's scripts from the cache.
exec python3 -I - <<'PY'
import sys
sys.path.insert(0, "/opt/seed/lab/lib")
import worm  # first: the Check's time counts from here
from victim import VictimError

try:
    sys.exit(worm.check())
except (VictimError, RuntimeError) as e:
    print(e)
    sys.exit(1)
PY
