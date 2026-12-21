"""SEED's Elgg site, for web labs' Checks (as root, in the lab machine).

    import sys; sys.path.insert(0, "/usr/local/lib/seed")
    from elgg import login, sql

login() logs a user in through Elgg's own login form, as a browser would, and
returns the Elgg session cookie's value (give it to a victim's tab with
Tab.set_cookie, which skips Elgg's slow login page). sql() reads the site's
database. Elgg 3.3 keeps metadata in elgg_metadata (entity_guid, name, value)
and friendships in elgg_entity_relationships (guid_one, relationship =
'friend', guid_two). SEED's users: admin 49, alice 56, boby 57, charlie 58,
samy 59.
"""
import http.cookiejar
import re
import subprocess
import urllib.parse
import urllib.request


def login(user: str, password: str, host: str = "www.seed-server.com") -> str:
    """Logs `user` in; returns the value of the Elgg session cookie. Raises
    RuntimeError when Elgg does not log the user in."""
    jar = http.cookiejar.CookieJar()
    web = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar), urllib.request.ProxyHandler({}))
    with web.open(f"http://{host}/login", timeout=15) as r:
        form = r.read().decode("utf-8", "replace")
    fields = {}
    for name in ("__elgg_token", "__elgg_ts"):
        m = re.search(r'name="%s" value="([^"]*)"' % name, form)
        if not m:
            raise RuntimeError(f"Elgg's login page at http://{host}/login has no {name}")
        fields[name] = m.group(1)
    fields.update(username=user, password=password)
    data = urllib.parse.urlencode(fields).encode()
    with web.open(f"http://{host}/action/login", data=data, timeout=15) as r:
        page = r.read().decode("utf-8", "replace")
    # Elgg sends a logged-in user to a page with a logout link.
    cookie = next((c.value for c in jar if c.name == "Elgg"), None)
    if cookie is None or "/action/logout" not in page:
        raise RuntimeError(f"Elgg did not log {user} in")
    return cookie


def sql(query: str, db: str = "elgg_seed") -> list[list[str]]:
    """The rows of `query`, run as MariaDB's root, each a list of column values
    (NULL as "NULL"). Raises RuntimeError on an SQL error."""
    r = subprocess.run(["mariadb", "-N", "-B", "-u", "root", "-pdees", db, "-e", query],
                       capture_output=True, text=True, timeout=20)
    if r.returncode != 0:
        raise RuntimeError(f"SQL error: {r.stderr.strip()}")
    return [[_unescape(v) for v in line.split("\t")] for line in r.stdout.splitlines()]


_ESCAPES = {"\\\\": "\\", "\\t": "\t", "\\n": "\n", "\\0": "\0"}


def _unescape(value):
    # mariadb -B writes a backslash, tab, newline or NUL in a value as \\, \t, \n, \0.
    return re.sub(r"\\[\\tn0]", lambda m: _ESCAPES[m.group(0)], value)
