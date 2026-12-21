"""The CSRF lab's victim Checks (as root, in the lab machine): SEED's Elgg
users, the state the Checks reset and read, the lab's log of Elgg's actions
(lib/webseed-csrf.conf), and the Checks' time.

    import sys; sys.path.insert(0, "/opt/seed/lab/lib")
    import csrf         # first, so that the Check's time counts from here

Every query names users by user name: AS_USERS sets @alice and @samy to their
guids. Elgg 3.3 shows a profile field from the annotation "profile:<field>"
(it keeps a copy in the metadata "<field>"), a user's display name from the
metadata "name", and a friendship is the relationship (guid_one, "friend",
guid_two). Elgg caches none of them between requests, so a change made here
shows on the next request.
"""
import os
import secrets
import subprocess
import sys
import threading
import time

START = time.monotonic()
sys.path.insert(0, "/usr/local/lib/seed")
from elgg import login, sql  # noqa: E402  (for the Checks)

# A victim Check's whole time (spec 10's 25 s, less a margin for Python's start
# and the Check's last lines); the page stops a Check at 30 s.
BUDGET = 24.5
HOST = "www.seed-server.com"
ATTACKER = "http://www.attacker32.com"
# SEED's accounts: password and display name.
USERS = {"alice": ("seedalice", "Alice"), "samy": ("seedsamy", "Samy")}
# Every query starts with this: @alice and @samy are their guids.
AS_USERS = "".join(f"SET @{u} = (SELECT entity_guid FROM elgg_metadata WHERE name = 'username' AND value = '{u}' LIMIT 1);" for u in USERS)
ACTIONS = "/var/log/seed-csrf/actions.log"
# Elgg 3.3's profile fields (mod/profile/start.php); fields an admin defines
# are admin_defined_profile_<n>. Never "name" or "username".
PROFILE_FIELDS = ("description", "briefdescription", "location", "interests", "skills", "contactemail", "phone", "mobile", "website", "twitter")
# Elgg's access levels: what everybody can see.
ACCESS_PUBLIC = "2"


def deadline(reserve: float = 0.0) -> float:
    """The deadline for the Check's Victim: what is left of BUDGET since the
    Check started, less `reserve` seconds for work after the Victim."""
    return max(1.0, BUDGET - reserve - (time.monotonic() - START))


def query(q: str, timeout: float) -> list:
    """sql(), with @alice and @samy set."""
    return sql(AS_USERS + q, timeout=timeout)


def page_status(url: str) -> str:
    """The HTTP status of url on the attacker's site ("" if it does not answer
    within a second): the Check's victim is sent there."""
    try:
        r = subprocess.run(["curl", "-s", "-o", "/dev/null", "-m", "1", "-w", "%{http_code}", url],
                           capture_output=True, text=True, timeout=2)
    except (OSError, subprocess.TimeoutExpired):
        return ""
    return r.stdout.strip() if r.stdout.strip() not in ("", "000") else ""


def missing_page(url: str) -> str:
    """A hint if the attacker's site does not serve url, else ""."""
    status = page_status(url)
    if status == "200":
        return ""
    name = url.rsplit("/", 1)[1]
    if not status:
        return f"The attacker's site did not answer {url}. Check that the site is running, then run the Check again."
    return (f"The attacker's site answers {url} with HTTP status {status}, not 200.\n"
            f"It serves the files in /home/seed/lab/attacker: put {name} there, readable by everyone.")


def login_soon(user: str):
    """Starts logging `user` in (SEED's password), in the background, so that it
    runs while the Victim opens. Returns a function wait(timeout) that returns
    the session cookie, or raises the login's RuntimeError."""
    box = {}

    def run():
        try:
            box["cookie"] = login(user, USERS[user][0], timeout=min(10.0, deadline()))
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


def until(tab, test, limit: float, left) -> bool:
    """Lets the victim's page run until test() is true, for at most `limit`
    seconds, leaving at least 2.5 s of the Victim's time (left()) for the
    Check's last reads. True if test() became true."""
    end = time.monotonic() + limit
    while True:
        if test():
            return True
        if time.monotonic() >= end or left() < 2.5:
            return False
        tab.wait(0.3)


def marker() -> str:
    """A made-up text nobody can guess."""
    return "WebSeed check " + secrets.token_hex(8)


def reset_profile() -> str:
    """SQL that empties Alice's profile: every profile field (Elgg's annotations
    and their copies in metadata), and SEED's display name back."""
    fields = ", ".join(f"'{f}'" for f in PROFILE_FIELDS)
    return (f"DELETE FROM elgg_metadata WHERE entity_guid = @alice AND (name IN ({fields}) OR name LIKE 'admin\\_defined\\_profile\\_%');"
            "DELETE FROM elgg_annotations WHERE entity_guid = @alice AND name LIKE 'profile:%';"
            f"UPDATE elgg_metadata SET value = '{USERS['alice'][1]}' WHERE entity_guid = @alice AND name = 'name';")


def set_field(field: str, value: str) -> str:
    """SQL that gives Alice's profile field `field` the text `value`, public, as
    Elgg stores it (value has no quote or backslash)."""
    return (f"INSERT INTO elgg_annotations (entity_guid, name, value, value_type, owner_guid, access_id, time_created) "
            f"VALUES (@alice, 'profile:{field}', '{value}', 'text', @alice, {ACCESS_PUBLIC}, UNIX_TIMESTAMP());"
            f"INSERT INTO elgg_metadata (entity_guid, name, value, value_type, time_created) "
            f"VALUES (@alice, '{field}', '{value}', 'text', UNIX_TIMESTAMP());")


# Alice -> Samy, as Elgg's friend list shows it (Samy among Alice's friends).
FRIEND = "FROM elgg_entity_relationships WHERE guid_one = @alice AND relationship = 'friend' AND guid_two = @samy"
# Any friendship between Alice and Samy, either way.
FRIENDSHIPS = ("FROM elgg_entity_relationships WHERE relationship = 'friend' AND "
               "((guid_one = @alice AND guid_two = @samy) OR (guid_one = @samy AND guid_two = @alice))")


def is_friend(timeout: float) -> bool:
    """True if Samy is Alice's friend."""
    return query(f"SELECT count(*) {FRIEND}", timeout) != [["0"]]


def field(name: str, timeout: float, drop: str = None) -> list:
    """Alice's profile field `name` as Elgg shows it: (value, access_id) of each
    of its values. With `drop` (a text from marker()), the field's values that
    are just that text are removed afterwards, in the same call."""
    q = f"SELECT value, access_id FROM elgg_annotations WHERE entity_guid = @alice AND name = 'profile:{name}';"
    if drop is not None:
        q += (f"DELETE FROM elgg_annotations WHERE entity_guid = @alice AND name = 'profile:{name}' AND value = '{drop}';"
              f"DELETE FROM elgg_metadata WHERE entity_guid = @alice AND name = '{name}' AND value = '{drop}';")
    return [tuple(r) for r in query(q, timeout)]


def log_mark() -> int:
    """Where the action log ends now: actions() reads what comes after."""
    try:
        return os.path.getsize(ACTIONS)
    except OSError:
        return 0


def actions(mark: int) -> list:
    """Elgg's actions on the site since `mark`: (HTTP status, session cookie,
    persistent login cookie, request line) each ("-" for a cookie the request
    did not carry). Apache writes the log, as root; it escapes what a request
    could use to forge a line."""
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
        if len(parts) == 6 and parts[1] == HOST:
            out.append((parts[2], parts[3], parts[4], parts[5]))
    return out


def acted(entries: list, cookie: str) -> bool:
    """True if an action was sent with the session cookie `cookie` and Elgg did
    not answer it with an error status. That is not proof that it succeeded
    (Elgg redirects a form's action, 302, whether it did or refused it): what
    the action did, the Checks read from the database. Changes made there
    directly with mysql (SEED's root password) are out of scope, like sudo."""
    return any(c == cookie and s.isdigit() and 200 <= int(s) < 400 for s, c, _, _ in entries)


def anonymous(entries: list) -> bool:
    """True if an action reached Elgg with no session cookie and no persistent
    login cookie: Elgg does not know who sent it, so it acts for nobody."""
    return any(c == "-" and p == "-" for _, c, p, _ in entries)


def others(entries: list, cookies) -> bool:
    """True if someone else used Elgg: an action with a cookie, but no session
    cookie of the Check's (`cookies`)."""
    return any(c not in cookies and not (c == "-" and p == "-") for _, c, p, _ in entries)


OVERLAP = ("Someone used Elgg while the Check ran (for example, added a friend or saved a profile), so the Check cannot tell what its own visit did.\n"
           "Run the Check again, and do not use Elgg while it runs.")
NO_COOKIE = "An Elgg action reached the site without a session cookie while the Check ran, so Elgg did not know it came from Alice."
