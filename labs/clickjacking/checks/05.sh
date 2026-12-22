#!/bin/bash
# Task 5: the Check asks the defender's site for http://www.cjlab.com/ with
# curl, as root, and wants SEED's page (HTTP status 200, its Explore Menu
# button) with the handout's headers: X-Frame-Options DENY, and a
# Content-Security-Policy whose frame-ancestors directive is 'none'. Then the
# victim, in a tab of the student's Firefox (victim.py), opens the Checks' own
# page http://www.cjlab-attacker.com/webseed-check/frame.html (a frame of
# http://www.cjlab.com/ and nothing else, served from a folder only root can
# change). Passes if Firefox refused to show the defender's page in that frame
# (its page that says the site forbids framing is there instead) and the tab
# stayed on the Check's page. The tab is a new user context. The Check ends
# within clickjacking.BUDGET seconds of its start.
exec python3 -I - <<'PY'
import os
import sys
sys.path.insert(0, "/opt/seed/lab/lib")
import clickjacking as cj  # first: the Check's time counts from here
from victim import Victim, VictimError

status, found, body = cj.headers()
if status is None:
    print(f"The defender's site did not answer {cj.DEFENDER}. If you changed Apache's configuration, sudo apache2ctl configtest shows what is wrong with it.")
    sys.exit(1)
if status != 200 or b"Explore Menu" not in body:
    print(f"The defender's site answers {cj.DEFENDER} with HTTP status {status}" + ("." if status != 200 else ", but not with its page with the Explore Menu button."))
    print("Task 5 asks you to change only the headers the site sends with its page.")
    sys.exit(1)
problems = cj.frame_headers(found)
if problems:
    print("\n".join(problems))
    print("Apache reads its configuration when it starts: after you change it, run sudo apache2ctl graceful (sudo apache2ctl configtest shows what is wrong with it).")
    if os.path.exists("/etc/apache2/sites-available/apache_defender.conf.broken"):
        print("When the lab last started, Apache could not read your edited apache_defender.conf: WebSeed put SEED's file back and kept yours as /etc/apache2/sites-available/apache_defender.conf.broken.")
    sys.exit(1)
try:
    with Victim(deadline=cj.deadline()) as v:
        hint = cj.stopped(cj.framing(v))
        v.untouched()
except VictimError as e:
    hint = str(e)
if hint:
    print(hint)
    sys.exit(1)
PY
