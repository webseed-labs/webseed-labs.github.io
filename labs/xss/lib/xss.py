"""The XSS lab's Checks (as root, in the lab machine): SEED's Elgg users, the
profiles and friendships the Checks reset and read, the lab's log of Elgg's
actions (lib/webseed-xss.conf), and the Checks' time.

    import sys; sys.path.insert(0, "/opt/seed/lab/lib")
    import xss          # first, so that the Check's time counts from here

Elgg 3.3 shows a profile field from the annotation "profile:<field>" (it
keeps a copy in the metadata "<field>"), a user's display name from the
metadata "name", and a friendship is the relationship (guid_one, "friend",
guid_two). Elgg caches none of them between requests, so a change made here
shows on the next page.
"""
import os
import sys
import threading
import time

START = time.monotonic()
# The Check's start on the database's clock (UNIX time), for clear_page().
EPOCH = int(time.time())
sys.path.insert(0, "/usr/local/lib/seed")
from elgg import login, sql  # noqa: E402,F401  (for the Checks)

# A victim Check's whole time (spec 10's 25 s, less a margin for Python's start
# and the Check's last lines); the page stops a Check at 30 s.
BUDGET = 24.5
SITE = "http://www.seed-server.com"
HOST = "www.seed-server.com"
# SEED's accounts: guid, password and display name.
USERS = {"alice": (56, "seedalice", "Alice"), "boby": (57, "seedboby", "Boby"), "samy": (59, "seedsamy", "Samy")}
SAMY = USERS["samy"][0]
ACTIONS = "/var/log/seed-xss/actions.log"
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


def login_soon(user: str):
    """Starts logging `user` in (SEED's password), in the background, so that it
    runs while the Victim opens. Returns a function wait(timeout) that returns
    the session cookie, or raises the login's RuntimeError."""
    box = {}

    def run():
        try:
            box["cookie"] = login(user, USERS[user][1], timeout=min(10.0, deadline()))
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


def log_mark() -> int:
    """Where the action log ends now: actions() reads what comes after."""
    try:
        return os.path.getsize(ACTIONS)
    except OSError:
        return 0


def actions(mark: int) -> list:
    """Elgg's actions on the site since `mark`: (HTTP status, session cookie,
    request line) each. Apache writes the log, as root; it escapes what a
    request could use to forge a line."""
    try:
        with open(ACTIONS, "rb") as f:
            if os.fstat(f.fileno()).st_size < mark:
                mark = 0  # a new log
            f.seek(mark)
            data = f.read()
    except OSError:
        return []
    out = []
    for line in data.decode("utf-8", "replace").splitlines():
        parts = line.split("\t")
        if len(parts) == 5 and parts[1] == HOST:
            out.append((parts[2], parts[3], parts[4]))
    return out


def acted(entries: list, cookie: str) -> bool:
    """True if an action was sent with the session cookie `cookie` and Elgg did
    not answer it with an error status. That is not proof that it succeeded
    (Elgg redirects a form's action, 302, whether it did or refused it): what
    the action did, the Checks read from the database. Changes made there
    directly with mysql (SEED's root password) are out of scope, like sudo."""
    return any(c == cookie and s.isdigit() and 200 <= int(s) < 400 for s, c, _ in entries)


def others(entries: list, cookies) -> bool:
    """True if someone else used Elgg: an action with no session cookie of the
    Check's (`cookies`)."""
    return any(c not in cookies for _, c, _ in entries)


OVERLAP = ("Someone used Elgg while the Check ran (for example, saved a profile or added a friend), so the Check cannot tell what its own visit did.\n"
           "Run the Check again, and do not use Elgg while it runs.")
