"""The XSS lab's Checks (as root, in the lab machine): SEED's Elgg users, the
profiles and friendships the Checks reset and read, the lab's log of the
requests its sites get (lib/webseed-xss.conf), and the Checks' time.

    import sys; sys.path.insert(0, "/opt/seed/lab/lib")
    import xss          # first, so that the Check's time counts from here

Importing it also waits for setup's warm-up of Elgg, if it still runs (see
WARM_S).

Elgg 3.3 shows a profile field from the annotation "profile:<field>" (it
keeps a copy in the metadata "<field>"), a user's display name from the
metadata "name", and a friendship is the relationship (guid_one, "friend",
guid_two). Elgg caches none of them between requests, so a change made here
shows on the next page.
"""
import os
import re
import sys
import threading
import time
import urllib.parse

START = time.monotonic()
# The Check's start on the database's clock (UNIX time), for clear_page().
EPOCH = int(time.time())
sys.path.insert(0, "/usr/local/lib/seed")
from elgg import login, sql  # noqa: E402,F401  (for the Checks)

# A victim Check's whole time (spec 10's 40 s, less a margin for Python's start
# and the Check's last lines); the page stops a Check at 45 s.
BUDGET = 39.5
SITE = "http://www.seed-server.com"
HOST = "www.seed-server.com"
# SEED's accounts: guid, password and display name.
USERS = {"alice": (56, "seedalice", "Alice"), "boby": (57, "seedboby", "Boby"), "samy": (59, "seedsamy", "Samy")}
SAMY = USERS["samy"][0]
# Every request to the lab's sites, written by Apache (mod_log_forensic) the
# moment it has read the request, before anything acts on it: "+ID|request
# line|header:value|...", and "-ID" when the request ends (lib/webseed-xss.conf).
REQUESTS = "/var/log/seed-xss/requests.log"
# How long a victim's page may take to load (its onload handlers run then).
LOAD_S = 8
# Elgg 3.3's profile fields (mod/profile/start.php); fields an admin defines
# are admin_defined_profile_<n>. Never "name" or "username".
PROFILE_FIELDS = ("description", "briefdescription", "location", "interests", "skills", "contactemail", "phone", "mobile", "website", "twitter")


def deadline(reserve: float = 0.0) -> float:
    """The deadline for the Check's Victim: what is left of BUDGET since the
    Check started, less `reserve` seconds for work after the Victim."""
    return max(1.0, BUDGET - reserve - (time.monotonic() - START))


def load(tab, url: str, left, limit: float = LOAD_S, stop=None) -> bool:
    """Opens url in a victim's tab and waits until the page has loaded (its
    onload handlers have run), for at most `limit` seconds and while the
    Victim's time (left()) allows, or until stop() is true: an image whose
    server never answers (nc) keeps a page loading. True if it loaded."""
    tab.goto(url, wait="interactive")
    end = time.monotonic() + max(0.0, min(limit, left() - 2.5))
    while True:
        if tab.eval("document.readyState") == "complete":
            return True
        if time.monotonic() >= end or (stop is not None and stop()):
            return False
        tab.wait(0.2)


SLOW = "The page did not finish loading while the Check waited (something it loads never arrived), so its onload handlers did not run."


def until(tab, test, limit: float, left) -> bool:
    """Lets the page's scripts run until test() is true, for at most `limit`
    seconds, leaving at least 2.5 s of the Victim's time (left()) for the
    Check's last reads. True if test() became true."""
    end = time.monotonic() + limit
    while True:
        if test():
            return True
        if time.monotonic() >= end or left() < 2.5:
            return False
        tab.wait(0.3)


def login_soon(user: str, timeout: float = None):
    """Starts logging `user` in (SEED's password), in the background, so that it
    runs while the Victim opens; the login may take `timeout` seconds (by
    default 10, within the Check's time). Returns a function wait(timeout) that
    returns the session cookie, or raises the login's RuntimeError."""
    box = {}
    limit = min(10.0, deadline()) if timeout is None else timeout

    def run():
        try:
            box["cookie"] = login(user, USERS[user][1], timeout=limit)
        except RuntimeError as e:
            box["error"] = e

    t = threading.Thread(target=run, daemon=True)
    t.start()

    def wait(timeout: float) -> str:
        t.join(max(0.0, timeout))
        if "error" in box:
            raise box["error"]
        if "cookie" not in box:
            raise RuntimeError("Elgg did not log the victim in within the Check's time. Run the Check again.")
        return box["cookie"]

    return wait


def reset_profile(*users: str) -> str:
    """SQL that empties the users' profiles: every profile field (Elgg's
    annotations and their copies in metadata), SEED's display name back, and
    nothing on their profile pages besides (clear_page()), so that nothing put
    there before the Check is left (run it with sql())."""
    fields = ", ".join(f"'{f}'" for f in PROFILE_FIELDS)
    q = []
    for user in users:
        guid, _, name = USERS[user]
        q.append(f"DELETE FROM elgg_metadata WHERE entity_guid = {guid} AND (name IN ({fields}) OR name LIKE 'admin\\_defined\\_profile\\_%');"
                 f"DELETE FROM elgg_annotations WHERE entity_guid = {guid} AND name LIKE 'profile:%';"
                 f"UPDATE elgg_metadata SET value = '{name}' WHERE entity_guid = {guid} AND name = 'name';"
                 + clear_page(user))
    return "".join(q)


def clear_page(user: str, since: int = None) -> str:
    """SQL that removes what can show on the user's profile page besides the
    profile fields: the page's widgets (disabled; SEED's users have none), the
    other annotations on the user (message board posts), and, with `since`
    (UNIX time), the objects the user owns or contains created since then
    (disabled). Run it with sql()."""
    guid = USERS[user][0]
    q = (f"UPDATE elgg_entities SET enabled = 'no' WHERE type = 'object' AND subtype = 'widget' AND owner_guid = {guid};"
         f"DELETE FROM elgg_annotations WHERE entity_guid = {guid} AND name NOT LIKE 'profile:%';")
    if since is not None:
        q += f"UPDATE elgg_entities SET enabled = 'no' WHERE type = 'object' AND (owner_guid = {guid} OR container_guid = {guid}) AND time_created >= {since - 1};"
    return q


# SQL that gives the site its name from SEED's database back: Elgg shows the
# name in every page's header (run it with sql()).
RESET_SITE_NAME = "UPDATE elgg_metadata SET value = 'Elgg For SEED Labs' WHERE entity_guid = 1 AND name = 'name';"


def unfriend(guid_one: int, guid_two: int) -> str:
    """SQL that removes guid_two from guid_one's friends (run it with sql())."""
    return f"DELETE FROM elgg_entity_relationships WHERE guid_one = {guid_one} AND relationship = 'friend' AND guid_two = {guid_two};"


def state(users, timeout: float, friend: tuple = None) -> tuple:
    """In one query: each user's profile as Elgg shows it, (fields, display
    name) with each field's values sorted; and whether friend[1] is friend[0]'s
    friend (None without `friend`)."""
    q = []
    for user in users:
        guid = USERS[user][0]
        q.append(f"SELECT '{user}', name, value FROM elgg_annotations WHERE entity_guid = {guid} AND name LIKE 'profile:%'"
                 f" UNION ALL SELECT '{user}', '', value FROM elgg_metadata WHERE entity_guid = {guid} AND name = 'name'")
    if friend is not None:
        q.append(f"SELECT '', 'friend', count(*) FROM elgg_entity_relationships WHERE guid_one = {friend[0]} AND relationship = 'friend' AND guid_two = {friend[1]}")
    out = {u: ({}, "") for u in users}
    is_friend = None
    for user, field, value in sql(" UNION ALL ".join(q), timeout=timeout):
        if not user:
            is_friend = value != "0"
        elif field:
            out[user][0].setdefault(field.removeprefix("profile:"), []).append(value)
        else:
            out[user] = (out[user][0], value)
    for fields, _ in out.values():
        for v in fields.values():
            v.sort()
    return out, is_friend


def changed(user: str, profile: tuple) -> bool:
    """True if `user`'s profile (fields, name) is no longer what reset_profile() left."""
    fields, name = profile
    return bool(fields) or name != USERS[user][2]


def copied(a: dict, b: dict) -> bool:
    """True if b's profile holds a copy of a's: a has a field that is not
    empty, and each field of a that is not empty holds just the same in b."""
    full = {f: v for f, v in a.items() if any(x.strip() for x in v)}
    return bool(full) and all(b.get(f) == v for f, v in full.items())


# --- The request log. This block is the same in labs/csrf/lib/csrf.py and
# labs/xss/lib/xss.py (test/labs-content.test.ts compares them). ---

# Apache's status page (mod_status), at http://127.0.0.1/server-status for this
# machine only: how many requests Apache is acting on. lib/webseed-<lab>.conf
# turns ExtendedStatus off, so the page names no request.
STATUS = "/server-status?auto"
# Scoreboard states of a worker that has read a request and may still act on
# it: sending the reply (W: its handler runs, for example PHP reading a POST's
# body or running Elgg), logging (L), looking a name up (D), finishing in a
# graceful restart (G). A worker still reading a request's headers (R) has not
# written the request to REQUESTS yet, so it lands after the mark. (Apache
# writes it there a moment before it marks the worker W: log_mark() looks
# twice.)
BUSY_STATES = "WLDG"
# How long log_mark() waits, at most, for Apache to finish them.
SETTLE = 3.0
# The most bytes of REQUESTS that actions() reads from a mark: more is a flood
# of requests while the Check runs (BUSY).
READ_CAP = 16 << 20
# What actions() has read since each mark: [where the mark's line starts, the
# end of the last whole line read, the actions so far].
_read = {}
STATUS_FAILED = ("The Check could not read Apache's status page (http://127.0.0.1/server-status), which tells it whether anyone is using the sites.\n"
                 "Run the Check again.")
BUSY = ("The lab's web server was still busy with another request when the Check started (for example, a page still loading in your Firefox, or a form still being sent), so the Check could not tell what that request would change.\n"
        "Let your own pages finish loading, do not use the lab's sites while the Check runs, and run the Check again.")


class Request:
    """A request in REQUESTS: its request line, the site it asked for (as Apache
    finds the site: the URL's host, else the Host header, in lower case, without
    a port), and the session cookies (Elgg) and persistent login cookies
    (elggperm, "Remember me") it was sent with."""

    __slots__ = ("id", "line", "host", "elgg", "perm")

    def __init__(self, rid: str, line: str, host: str, elgg: set, perm: set):
        self.id, self.line, self.host, self.elgg, self.perm = rid, line, host, elgg, perm


def _unescape(s: str) -> str:
    """mod_log_forensic's escapes (%XX) undone."""
    return re.sub(r"%([0-9A-Fa-f]{2})", lambda m: chr(int(m.group(1), 16)), s)


def _is_action(line: str) -> bool:
    """True for an Elgg action however its URL is written: any request but GET,
    HEAD and OPTIONS, and any whose URL says "action" (in any case) once
    decoded. Elgg decodes a URL once; this decodes it until nothing changes."""
    method, _, rest = line.partition(" ")
    target = rest.rsplit(" HTTP/", 1)[0]
    for _ in range(5):
        decoded = urllib.parse.unquote(target)
        if decoded == target:
            break
        target = decoded
    return method.upper() not in ("GET", "HEAD", "OPTIONS") or "action" in target.lower()


def _action(text: str):
    """The Request of a "+" line (text after the "+"), if it is an action."""
    fields = text.split("|")
    line = _unescape(fields[1]) if len(fields) > 1 else ""
    if not _is_action(line):
        return None
    elgg, perm, host = set(), set(), ""
    for header in fields[2:]:
        name, _, value = header.partition(":")
        name = _unescape(name).strip().lower()
        if name == "host":
            host = _unescape(value)
        if name != "cookie":
            continue
        # As PHP reads cookies, and more: names and values URL-decoded.
        for part in re.split("[;,]", _unescape(value)):
            k, eq, v = part.partition("=")
            k, v = urllib.parse.unquote(k).strip(), urllib.parse.unquote(v).strip()
            if eq and k == "Elgg":
                elgg.add(v)
            elif eq and k == "elggperm":
                perm.add(v)
    url = re.match(r"(?i)\S+\s+https?://([^/?#\s]*)", line)
    host = (url.group(1) if url else host).split(":")[0].strip().lower().rstrip(".")
    return Request(fields[0], line, host, elgg, perm)


def _busy(timeout: float) -> int:
    """How many requests Apache is acting on now, besides this question."""
    import http.client  # here, not at the top: only log_mark() needs it

    conn = http.client.HTTPConnection("127.0.0.1", 80, timeout=timeout)
    try:
        conn.request("GET", STATUS)
        r = conn.getresponse()
        page = r.read().decode("ascii", "replace")
    finally:
        conn.close()
    board = re.search(r"^Scoreboard: (\S+)$", page, re.M)
    if r.status != 200 or not board:
        raise ValueError("not the status page")
    return sum(board.group(1).count(c) for c in BUSY_STATES) - 1


def log_mark(left) -> int:
    """Marks where REQUESTS ends, then waits until Apache acts on no other
    request: two looks in a row, 0.1 s apart (at most SETTLE seconds, leaving
    the Victim's time left() at least 5 s, and never past left()). Every
    request that started before the mark has then ended, so the Check's reset,
    which comes next, undoes what it did; every request that starts later is
    in REQUESTS after the mark, where actions() reads. Raises
    RuntimeError(BUSY) if Apache is still busy, or at once if left() is under
    0.5 s."""
    try:
        mark = os.path.getsize(REQUESTS)
    except OSError:
        mark = 0
    if left() < 0.5:
        raise RuntimeError(BUSY)
    end = time.monotonic() + min(max(0.2, min(SETTLE, left() - 5.0)), left() - 0.3)
    quiet, seen = 0, False
    while True:
        try:
            busy = _busy(min(1.0, max(0.05, end - time.monotonic())))
            seen = True
        except Exception:  # noqa: BLE001  (no answer, or not the page it should be)
            busy = None
        quiet = quiet + 1 if busy is not None and busy <= 0 else 0
        if quiet == 2:
            return mark
        if time.monotonic() + 0.1 >= end:
            raise RuntimeError(BUSY if seen else STATUS_FAILED)
        time.sleep(0.1)


def _line_start(f, pos: int) -> int:
    """Where the line of REQUESTS (open as f) that holds byte pos-1 starts:
    pos itself if a line ends there."""
    while pos > 0:
        step = min(pos, 1 << 16)
        f.seek(pos - step)
        cut = f.read(step).rfind(b"\n")
        if cut >= 0:
            return pos - step + cut + 1
        pos -= step
    return 0


def actions(mark: int) -> list:
    """The actions on the lab's sites that started after `mark` (from
    log_mark()), whether they have ended or not, and the one whose line the
    mark cuts (Apache was writing it then). Apache writes REQUESTS as root,
    once it has read a request and before anything acts on it, so an action
    that changed anything before this call is in it. It escapes what a request
    could use to forge a line or a field. Each call reads only what is new
    since the last one; raises RuntimeError(BUSY) once more than READ_CAP
    bytes have come after the mark."""
    try:
        with open(REQUESTS, "rb") as f:
            size = os.fstat(f.fileno()).st_size
            state = _read.get(mark)
            if state is None or size < state[1]:  # (or a new log)
                first = _line_start(f, min(mark, size))
                state = _read[mark] = [first, first, []]
            first, done, found = state
            if size - first > READ_CAP:
                raise RuntimeError(BUSY)
            f.seek(done)
            data = f.read(size - done)
    except OSError:
        return list(_read.get(mark, (0, 0, []))[2])
    data = data[:data.rfind(b"\n") + 1]  # whole lines only
    state[1] = done + len(data)
    lines = data.decode("utf-8", "replace").splitlines()
    found += [r for r in (_action(line[1:]) for line in lines if line.startswith("+")) if r]
    return list(found)


def acted(entries: list, cookie: str) -> bool:
    """True if an action was sent with the session cookie `cookie`, and no
    other. That is not proof that it did anything (Elgg redirects a form's
    action, 302, whether it did or refused it): what the action did, the
    Checks read from the database. Changes made there directly with mysql
    (SEED's root password) are out of scope, like sudo."""
    return any(r.elgg == {cookie} for r in entries)


# --- End of the request log. ---


def others(entries: list, cookies) -> bool:
    """True if someone else used Elgg: an action with a cookie, but not just
    session cookies of the Check's (`cookies`), or one that reached Elgg's
    site with no cookie at all."""
    return any((r.elgg or r.perm or r.host == HOST) and not (r.elgg and r.elgg <= set(cookies)) for r in entries)


OVERLAP = ("Someone used Elgg while the Check ran (for example, saved a profile or added a friend), so the Check cannot tell what its own visit did.\n"
           "Run the Check again, and do not use Elgg while it runs.")


# Setup warms Elgg in the background (lib/warm.sh, as seed_daemon elgg-warm).
# Importing this module waits for that, for at most WARM_S of the Check's time:
# the Check's first visit to a page not warmed yet would build Elgg's files
# alongside the warm-up, slower than either alone.
WARM_PID = "/run/seed/elgg-warm.pid"
WARM_S = 20.0


def _warming(pid: int) -> bool:
    """True while the warm-up runs (a zombie has ended)."""
    try:
        with open(f"/proc/{pid}/stat") as f:
            return f.read().rsplit(")", 1)[1].split()[0] != "Z"
    except (OSError, IndexError):
        return False


def _warmed(limit: float = WARM_S) -> None:
    try:
        with open(WARM_PID) as f:
            pid = int(f.read())
    except (OSError, ValueError):
        return
    end = time.monotonic() + limit
    while time.monotonic() < end and _warming(pid):
        time.sleep(0.2)


_warmed()
