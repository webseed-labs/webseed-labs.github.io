"""SEED's Elgg site, for web labs' Checks (as root, in the lab machine).

    import sys; sys.path.insert(0, "/usr/local/lib/seed")
    from elgg import login, sql

login() logs a user in through Elgg's own login form, as a browser would, and
returns the Elgg session cookie's value (give it to a victim's tab with
Tab.set_cookie, which skips Elgg's slow login page). sql() reads the site's
database. Both end within their `timeout` and raise RuntimeError, whose
message is a hint for the student, on any failure. Elgg 3.3 keeps metadata in
elgg_metadata (entity_guid, name, value) and friendships in
elgg_entity_relationships (guid_one, relationship = 'friend', guid_two).
SEED's users: admin 49, alice 56, boby 57, charlie 58, samy 59.
"""
import re
import subprocess
import threading
import time


def _details(text, error):
    """text, then a one-line "Details:" of at most 200 characters."""
    line = " ".join(str(error).split())
    return f"{text}\nDetails: {line if len(line) <= 191 else line[:188] + '...'}"


def login(user: str, password: str, host: str = "www.seed-server.com", timeout: float = 10.0) -> str:
    """Logs `user` in; returns the value of the Elgg session cookie. All its
    requests end within `timeout` seconds. Raises RuntimeError when Elgg does
    not answer in time, cannot be reached, or does not log the user in."""
    end = time.monotonic() + max(0.0, timeout)
    import http.client  # here, within the bound, not at the top: it takes a while to import

    out = {}

    def run():
        try:
            out["cookie"] = _login(user, password, host, end)
        except BaseException as e:
            out["error"] = e

    # A thread, so that the bound holds however the server answers (urllib's
    # timeout is per socket operation, not per request).
    t = threading.Thread(target=run, name="elgg-login", daemon=True)
    t.start()
    t.join(max(0.0, end - time.monotonic()))
    slow = f"The site http://{host}/ did not answer in time. Check that it is running, then run the Check again."
    if t.is_alive():
        raise RuntimeError(slow)
    e = out.get("error")
    if e is None:
        return out["cookie"]
    if isinstance(e, RuntimeError):
        raise e
    if isinstance(e, TimeoutError) or isinstance(getattr(e, "reason", None), TimeoutError):
        raise RuntimeError(slow) from None
    if isinstance(e, (OSError, http.client.HTTPException)):  # URLError and HTTPError are OSErrors
        raise RuntimeError(_details(f"The Check could not log {user} in to http://{host}/. Check that the site is running.", e)) from None
    raise e


def _login(user, password, host, end):
    import http.cookiejar
    import urllib.parse
    import urllib.request

    def left():
        s = end - time.monotonic()
        if s <= 0:
            raise TimeoutError()
        return s

    jar = http.cookiejar.CookieJar()
    web = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar), urllib.request.ProxyHandler({}))
    with web.open(f"http://{host}/login", timeout=left()) as r:
        form = r.read().decode("utf-8", "replace")
    fields = {}
    for name in ("__elgg_token", "__elgg_ts"):
        m = re.search(r'name="%s" value="([^"]*)"' % name, form)
        if not m:
            raise RuntimeError(_details(f"The page http://{host}/login is not Elgg's login page. Check that the site is running.", f"no {name}"))
        fields[name] = m.group(1)
    fields.update(username=user, password=password)
    data = urllib.parse.urlencode(fields).encode()
    with web.open(f"http://{host}/action/login", data=data, timeout=left()) as r:
        page = r.read().decode("utf-8", "replace")
    # Elgg sends a logged-in user to a page with a logout link.
    cookie = next((c.value for c in jar if c.name == "Elgg"), None)
    if cookie is None or "/action/logout" not in page:
        raise RuntimeError(f"Elgg did not log {user} in. Check that {user} can still log in to the site with the lab's password, then run the Check again.")
    return cookie


def sql(query: str, db: str = "elgg_seed", timeout: float = 20.0) -> list[list[str]]:
    """The rows of `query`, run as MariaDB's root, each a list of column values
    (NULL as "NULL"), within `timeout` seconds. Raises RuntimeError on an SQL
    error, or when the database does not answer in time."""
    try:
        r = subprocess.run(["mariadb", "-N", "-B", "-u", "root", "-pdees", db, "-e", query],
                           capture_output=True, timeout=max(0.01, timeout))
    except subprocess.TimeoutExpired:
        raise RuntimeError("The site's database did not answer in time. Run the Check again.") from None
    except OSError as e:
        raise RuntimeError(_details("The Check could not reach the site's database. Run the Check again.", e)) from None
    if r.returncode != 0:
        error = (r.stderr.decode("utf-8", "replace").strip().splitlines() or [f"exit {r.returncode}"])[-1]
        raise RuntimeError(_details("The site's database did not answer the Check's question. Check that the site is running, then run the Check again.", error))
    # A newline, and nothing else, ends a row: text mode and splitlines() would
    # also cut a value at a carriage return, which a browser puts before each
    # newline of a form's text and mariadb prints as it is.
    rows = r.stdout.decode("utf-8", "replace").split("\n")[:-1]
    return [[_unescape(v) for v in line.split("\t")] for line in rows]


_ESCAPES = {"\\\\": "\\", "\\t": "\t", "\\n": "\n", "\\0": "\0"}


def _unescape(value):
    # mariadb -B writes a backslash, tab, newline or NUL in a value as \\, \t, \n, \0.
    return re.sub(r"\\[\\tn0]", lambda m: _ESCAPES[m.group(0)], value)
