#!/bin/bash
# Task 7: opens http://www.example32b.com and http://www.example32c.com in a
# victim tab of the student's Firefox (victim.py, no login) and reads the six
# areas. Passes if Areas 5 and 6 show OK on example32b (item 3) and Areas 1,
# 2, 4, 5 and 6 on example32c (item 4), Area 3 still shows Failed on both
# (each page still has a policy that blocks inline code without a nonce),
# and the sites still send SEED's page and scripts unchanged (as the Check
# fetches them, within 6 s), so only a changed policy can pass it. The Check
# ends within xss.BUDGET seconds of its start. When setup had to put SEED's
# apache_csp.conf back (setup.sh), a failing Check says so.
exec python3 -I - <<'PY'
import os
import sys
import threading
import time
import urllib.error
import urllib.request
sys.path.insert(0, "/opt/seed/lab/lib")
import xss  # first: the Check's time counts from here
from victim import Victim, VictimError

SEED = "/opt/seed/lab/lib/csp/"
# Each site, and the areas the task asks to show OK there.
SITES = {"www.example32b.com": ("item 3", (5, 6)), "www.example32c.com": ("item 4", (1, 2, 4, 5, 6))}
web = urllib.request.build_opener(urllib.request.ProxyHandler({}))
# The fetches' share of the Check's time, and each fetch's at most.
FETCHES_END = xss.START + 6
FETCH_S = 2.0
LATE = "late"
BROKEN = "/etc/apache2/sites-available/apache_csp.conf.broken"


def fail():
    """Exits 1, saying first if setup put SEED's apache_csp.conf back."""
    if os.path.exists(BROKEN):
        print(f"When the lab last started, Apache could not read your edited apache_csp.conf: WebSeed put SEED's file back and kept yours as {BROKEN}.")
    sys.exit(1)


def get(url):
    """(HTTP status, body) of url, (None, b"") if it fails, or (LATE, b"") if
    it does not answer in time (at most FETCH_S, within the fetches' time)."""
    left = min(FETCH_S, FETCHES_END - time.monotonic())
    if left <= 0.05:
        return LATE, b""
    box = {}

    def run():
        try:
            with web.open(url, timeout=left) as r:
                box["r"] = (r.status, r.read())
        except urllib.error.HTTPError as e:
            box["r"] = (e.code, b"")
        except OSError:
            box["r"] = (None, b"")

    t = threading.Thread(target=run, daemon=True)
    t.start()
    t.join(left)  # urllib's timeout is per socket operation: this bounds the whole fetch
    return box.get("r", (LATE, b""))


def seed(name):
    with open(SEED + name, "rb") as f:
        return f.read()


problems, late = [], []
scripts = {"script_area5.js": "http://www.example60.com/script_area5.js", "script_area6.js": "http://www.example70.com/script_area6.js"}
for site in SITES:
    url = f"http://{site}/"
    status, body = get(url)
    if status in (LATE, None):
        late.append(f"{url} did not answer{' in time' if status == LATE else ''}.")
    elif status != 200:
        problems.append(f"{url} answers with HTTP status {status}, not 200.")
    elif body.strip() != seed("index.html").strip():
        problems.append(f"{url} no longer sends SEED's page (index.html).")
    scripts[f"script_area4.js on {site}"] = f"http://{site}/script_area4.js"
for name, url in scripts.items():
    status, body = get(url)
    if status in (LATE, None):
        late.append(f"{url} did not answer{' in time' if status == LATE else ''}.")
    elif status != 200 or body != seed(name.split(" ")[0]):
        problems.append(f"{url} is not SEED's {name.split(' ')[0]} any more.")
if late:
    print("\n".join(late))
    print("Run the Check again. If it fails the same way, sudo apache2ctl configtest shows what is wrong with Apache's configuration.")
    fail()
if problems:
    print("\n".join(problems))
    print("Task 7 asks you to change only the policies. SEED's files are in /home/seed/lab/csp.")
    sys.exit(1)

areas = {}
try:
    with Victim(deadline=xss.deadline()) as v:
        tab = v.tab()
        for site in SITES:
            xss.load(tab, f"http://{site}/", v.left, limit=5)
            areas[site] = tab.eval("[1, 2, 3, 4, 5, 6].map(i => { const e = document.getElementById('area' + i); return e ? e.textContent.trim() : ''; })")
        v.untouched()
except (VictimError, RuntimeError) as e:
    print(e)
    sys.exit(1)
for site, (item, want) in SITES.items():
    shown = areas[site]
    not_ok = [i for i in want if shown[i - 1] != "OK"]
    if not_ok:
        names = ", ".join(str(i) for i in want[:-1]) + " and " + str(want[-1])
        problems.append(f"{site} ({item}): Areas {names} should show OK; " +
                        ", ".join(f"Area {i} shows {shown[i - 1] or 'nothing'}" for i in not_ok) + ".")
    if shown[2] != "Failed":
        problems.append(f"{site}: Area 3 shows {shown[2] or 'nothing'}: the page no longer blocks inline code without a nonce. Keep a policy that does.")
if problems:
    print("\n".join(problems))
    fail()
PY
