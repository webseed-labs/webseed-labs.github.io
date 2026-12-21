"""A victim for a web lab's Checks: a short WebDriver BiDi session in the
student's own Firefox (started by seed-browser with --remote-debugging-port).

    import sys; sys.path.insert(0, "/usr/local/lib/seed")
    from victim import Victim, VictimError

    with Victim(deadline=25) as v:
        t = v.tab()                 # a background tab with its own cookie jar
        t.set_cookie("www.seed-server.com", "Elgg", value)
        t.goto("http://www.seed-server.com/profile/samy")
        title = t.eval("document.title")

Everything ends within `deadline` seconds (the page stops a Check at 30 s).
Firefox allows one BiDi session at a time, and a session that is not ended
blocks every later one until Firefox restarts. So a Victim takes a lock, always
removes what it made and ends its session, and when it finds Firefox stuck
anyway it restarts Firefox. A VictimError's message is a hint for the student.

`python3 victim.py wait SECONDS` is `seed-browser wait`: it exits 0 once
Firefox can open a BiDi session.
"""
import atexit
import fcntl
import json
import os
import subprocess
import sys
import time
import weakref

from websockets.exceptions import ConnectionClosed, InvalidHandshake
from websockets.sync.client import connect

PORT = 9222
LOCK = "/run/seed/victim.lock"
SEED_BROWSER = "/usr/local/bin/seed-browser"

BUSY = "Another Check is using the browser. Try again in a minute."
NOT_RUNNING = "Firefox is not running. Open the Browser tab, wait for Firefox, then run the Check again."
STUCK = "Firefox's remote control was stuck, so Firefox was restarted. Run the Check again in a minute."
TIMEOUT = "The browser did not answer in time. Run the Check again."
TOO_MANY = "Maximum number of active sessions"


class VictimError(Exception):
    """A Check could not play its victim. The message is a hint for the student."""


class _Timeout(Exception):
    pass


class _BidiError(Exception):
    def __init__(self, method, error, message):
        super().__init__(f"{method}: {error}: {message}")
        self.error = error
        self.message = message


def firefox_running():
    """True while Firefox's main process (firefox-esr) runs."""
    for pid in os.listdir("/proc"):
        if not pid.isdigit():
            continue
        try:
            with open(f"/proc/{pid}/stat") as f:
                stat = f.read()
        except OSError:
            continue
        comm = stat[stat.find("(") + 1 : stat.rfind(")")]
        if comm == "firefox-esr" and stat[stat.rfind(")") + 2 :][:1] != "Z":
            return True
    return False


def _lock():
    """The victim lock, or None when someone holds it."""
    os.makedirs(os.path.dirname(LOCK), exist_ok=True)
    fd = os.open(LOCK, os.O_RDWR | os.O_CREAT, 0o600)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        os.close(fd)
        return None
    return fd


class _Bidi:
    """One WebSocket to Firefox's BiDi server. Commands are answered in any
    order, with events in between: recv() reads until the answer it wants and
    hands every event to on_event."""

    def __init__(self, port, until):
        self.ws = connect(
            f"ws://127.0.0.1:{port}/session",
            open_timeout=max(0.1, until - time.monotonic()),
            close_timeout=1,
            ping_interval=None,
            compression=None,
            max_size=None,
            proxy=None,
        )
        self.n = 0

    def send(self, method, params):
        self.n += 1
        self.ws.send(json.dumps({"id": self.n, "method": method, "params": params}))
        return self.n

    def recv(self, until, want=None, on_event=None):
        """Reads until the answer to command `want` (returned), else until
        `until` (monotonic time): then _Timeout, or None when want is None.
        Events read meanwhile go to on_event."""
        while True:
            left = until - time.monotonic()
            if left <= 0:
                if want is None:
                    return None
                raise _Timeout()
            try:
                m = json.loads(self.ws.recv(timeout=left))
            except TimeoutError:
                continue
            if m.get("type") == "event":
                if on_event:
                    on_event(m)
            elif want is not None and m.get("id") == want:
                return m
            # Otherwise the answer to a command given up on, or to handleUserPrompt.

    def close(self):
        try:
            self.ws.close()
        except Exception:
            pass


class Victim:
    """One BiDi session in the student's Firefox. Use as a context manager:
    with Victim(deadline=25) as v: ...   Everything ends within `deadline` seconds."""

    def __init__(self, deadline: float = 25.0, port: int = PORT):
        now = time.monotonic()
        self._end = now + deadline
        # Commands stop this long before the end, so that cleaning up fits.
        self._ops_end = self._end - min(3.0, deadline / 4)
        self._bidi = None
        self._session = None
        self._session_asked = None
        self._contexts = []
        self._ours = set()  # our tabs' contexts
        self._tabs = weakref.WeakValueDictionary()  # weak: a dropped Victim is freed at once
        self._closed = False
        self._lock = _lock()
        if self._lock is None:
            self._closed = True
            raise VictimError(BUSY)
        _open_victims.add(self)
        try:
            if not firefox_running():
                raise VictimError(NOT_RUNNING)
            self._open(port)
        except BaseException:
            self._cleanup()
            raise

    def _open(self, port):
        # Firefox opens its port a few seconds after it starts.
        while True:
            try:
                self._bidi = _Bidi(port, self._ops_end)
                break
            except (OSError, InvalidHandshake, TimeoutError):
                if not firefox_running():
                    raise VictimError(NOT_RUNNING) from None
                if time.monotonic() + 0.25 >= self._ops_end:
                    raise VictimError(TIMEOUT) from None
                time.sleep(0.25)
        caps = {"alwaysMatch": {"unhandledPromptBehavior": {"default": "ignore"}}}
        self._session_asked = self._bidi.send("session.new", {"capabilities": caps})
        m = self._answer(self._session_asked)
        self._session_asked = None
        if m["type"] == "error":
            if TOO_MANY in m.get("message", ""):
                # A session that was never ended (a Check killed before it could end
                # its session, or another client): only a restart frees Firefox. The
                # lock is held until it has restarted.
                try:
                    subprocess.run([SEED_BROWSER, "restart"], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                   stderr=subprocess.DEVNULL, timeout=max(10.0, self._end - time.monotonic()))
                except (OSError, subprocess.TimeoutExpired):
                    pass
                raise VictimError(STUCK)
            raise VictimError(f"Firefox did not open a session for the Check ({m.get('error')}: {m.get('message')}).")
        self._session = m["result"]["sessionId"]
        self._call("session.subscribe", {"events": ["browsingContext.userPromptOpened"]})

    def __enter__(self):
        return self

    def __exit__(self, *exc) -> None:
        self._cleanup()

    def __del__(self):
        # A Victim used without "with" still ends its session when dropped (at
        # exit, _close_all has done it: the interpreter is too far gone here).
        if sys.is_finalizing():
            return
        try:
            self._cleanup()
        except Exception:
            pass

    def tab(self) -> "Tab":
        """A new background tab in a new user context (its own cookies and storage)."""
        uc = self._call("browser.createUserContext", {})["userContext"]
        self._contexts.append(uc)
        ctx = self._call("browsingContext.create", {"type": "tab", "userContext": uc, "background": True})["context"]
        t = Tab(self, ctx, uc)
        self._ours.add(ctx)
        self._tabs[ctx] = t
        return t

    # Each user prompt in one of our tabs is recorded, then accepted.
    def _event(self, m):
        if m.get("method") != "browsingContext.userPromptOpened":
            return
        p = m.get("params", {})
        if p.get("context") not in self._ours:
            return  # the student's own tabs are left alone
        t = self._tabs.get(p["context"])
        if t is not None:
            t.prompts.append((p.get("type"), p.get("message")))
        self._bidi.send("browsingContext.handleUserPrompt", {"context": p["context"], "accept": True})

    def _answer(self, want):
        """The answer to command `want`, by the commands' end time; else cleans up and raises."""
        try:
            return self._bidi.recv(self._ops_end, want, self._event)
        except _Timeout:
            self._fail(TIMEOUT)
        except ConnectionClosed:
            self._fail(TIMEOUT if firefox_running() else NOT_RUNNING)

    def _call(self, method, params):
        if self._closed:
            raise VictimError("The Check's browser session has already ended.")
        try:
            want = self._bidi.send(method, params)
        except ConnectionClosed:
            self._fail(TIMEOUT if firefox_running() else NOT_RUNNING)
        m = self._answer(want)
        if m["type"] == "error":
            raise _BidiError(method, m.get("error"), m.get("message"))
        return m["result"]

    def _pump(self, until):
        """Handles events (prompts) until `until`, or the commands' end time."""
        if self._closed:
            raise VictimError("The Check's browser session has already ended.")
        try:
            self._bidi.recv(min(until, self._ops_end), None, self._event)
        except ConnectionClosed:
            self._fail(TIMEOUT if firefox_running() else NOT_RUNNING)

    def _fail(self, hint):
        self._cleanup()
        raise VictimError(hint)

    def _cleanup(self):
        """Removes every user context made, then ends the session: always, and at
        the latest a second or two after the deadline."""
        if self._closed:
            return
        self._closed = True
        _open_victims.discard(self)
        b = self._bidi
        try:
            if b is not None:
                if self._session is None and self._session_asked is not None:
                    # session.new not answered in time: it may still be, and a session
                    # left open blocks every later one, so wait for it to the end.
                    try:
                        m = b.recv(max(self._end, time.monotonic() + 0.5), self._session_asked)
                        if m.get("type") == "success":
                            self._session = m["result"]["sessionId"]
                    except (_Timeout, ConnectionClosed, ValueError):
                        pass
                if self._session is not None:
                    until = max(self._end, time.monotonic() + 1.0)
                    for uc in self._contexts:
                        self._quiet(b, "browser.removeUserContext", {"userContext": uc}, until)
                    self._quiet(b, "session.end", {}, max(self._end, time.monotonic() + 1.0))
        finally:
            if b is not None:
                b.close()
            if self._lock is not None:
                os.close(self._lock)
                self._lock = None

    @staticmethod
    def _quiet(b, method, params, until):
        try:
            b.recv(until, b.send(method, params))
        except (_Timeout, ConnectionClosed, ValueError):
            pass


_open_victims = weakref.WeakSet()


@atexit.register
def _close_all():
    """Ends the sessions of Victims never closed, before the interpreter shuts down."""
    for v in list(_open_victims):
        try:
            v._cleanup()
        except Exception:
            pass


class Tab:
    """A background tab of a Victim, in a user context of its own."""

    def __init__(self, victim, context, user_context):
        self._v = victim
        self._ctx = context
        self._uc = user_context
        # (type, message) of every user prompt seen in this tab; each is accepted after it is recorded.
        self.prompts: list[tuple[str, str]] = []

    def set_cookie(self, domain: str, name: str, value: str, path: str = "/") -> None:
        """A cookie in this tab's cookie jar (as if the site had set it)."""
        cookie = {"name": name, "value": {"type": "string", "value": value}, "domain": domain, "path": path}
        self._v._call("storage.setCookie", {"cookie": cookie, "partition": self._partition()})

    def cookies(self, domain: str) -> dict[str, str]:
        """This tab's cookies for `domain`, by name."""
        r = self._v._call("storage.getCookies", {"filter": {"domain": domain}, "partition": self._partition()})
        return {c["name"]: c["value"].get("value", "") for c in r["cookies"]}

    def goto(self, url: str, wait: str = "complete") -> None:
        """Opens url and waits for it ("none", "interactive" or "complete")."""
        try:
            self._v._call("browsingContext.navigate", {"context": self._ctx, "url": url, "wait": wait})
        except _BidiError as e:
            raise VictimError(f"The victim's browser could not open {url} ({e.message}).") from None

    def eval(self, js: str):
        """Runs js in the page (awaiting a promise) and returns its value as JSON-like Python."""
        r = self._v._call("script.evaluate", {"expression": js, "target": {"context": self._ctx},
                                               "awaitPromise": True, "resultOwnership": "none"})
        if r.get("type") == "exception":
            text = r.get("exceptionDetails", {}).get("text", "")
            raise VictimError(f"A script in the victim's page failed ({text}).")
        return _value(r.get("result"))

    def click(self, x: int, y: int) -> None:
        """A left mouse click at (x, y), in CSS pixels from the page's top left corner."""
        self._v._call("input.performActions", {"context": self._ctx, "actions": [{
            "type": "pointer", "id": "mouse", "parameters": {"pointerType": "mouse"},
            "actions": [{"type": "pointerMove", "x": int(x), "y": int(y)},
                        {"type": "pointerDown", "button": 0}, {"type": "pointerUp", "button": 0}]}]})

    def wait(self, seconds: float) -> None:
        """Lets the page's scripts run for `seconds`, or until the Check's time is up."""
        self._v._pump(time.monotonic() + seconds)

    def _partition(self):
        return {"type": "storageKey", "userContext": self._uc}


_NUMBERS = {"NaN": float("nan"), "-0": -0.0, "Infinity": float("inf"), "-Infinity": float("-inf")}


def _value(rv):
    """A BiDi RemoteValue as Python: lists for arrays and sets, dicts for objects and maps."""
    if not isinstance(rv, dict):
        return None
    t, v = rv.get("type"), rv.get("value")
    if t in ("undefined", "null") or v is None and t not in ("string", "boolean", "number"):
        return None
    if t == "number":
        return _NUMBERS.get(v, v) if isinstance(v, str) else v
    if t == "bigint":
        return int(v)
    if t in ("array", "set"):
        return [_value(x) for x in v]
    if t in ("object", "map"):
        return {(k if isinstance(k, str) else str(_value(k))): _value(x) for k, x in v}
    return v


def wait_ready(limit: float, port: int = PORT) -> int:
    """seed-browser wait: 0 once Firefox can open a BiDi session (within `limit` s)."""
    end = time.monotonic() + limit
    gone = None
    while True:
        now = time.monotonic()
        if now >= end:
            print(f"seed-browser: Firefox was not ready within {limit:g} s", file=sys.stderr)
            return 1
        if not firefox_running():
            # Right after start, the launcher may not have started Firefox yet.
            gone = gone or now
            if now - gone > 5:
                print("seed-browser: Firefox is not running", file=sys.stderr)
                return 1
            time.sleep(0.2)
            continue
        gone = None
        try:
            b = _Bidi(port, min(end, now + 10))
        except (OSError, InvalidHandshake, TimeoutError):
            time.sleep(0.25)
            continue
        try:
            status = b.recv(end, b.send("session.status", {})).get("result", {})
            if not status.get("ready"):
                if "already started" in status.get("message", ""):
                    return 0  # someone has a session: Firefox has started
                time.sleep(0.5)
                continue
            # session.status says ready as soon as the port is open, but Firefox opens
            # a session only once it has finished starting (about 20 s later, measured):
            # open one and end it. The victim lock keeps a Check from racing it.
            lock = _lock()
            if lock is None:
                return 0  # a Check has a session
            try:
                want = b.send("session.new", {"capabilities": {}})
                try:
                    m = b.recv(end, want)
                except _Timeout:
                    # Not ready in time; if the session still comes, end it.
                    try:
                        m = b.recv(time.monotonic() + 10, want)
                        if m.get("type") == "success":
                            b.recv(time.monotonic() + 5, b.send("session.end", {}))
                    except (_Timeout, ConnectionClosed):
                        pass
                    print(f"seed-browser: Firefox was not ready within {limit:g} s", file=sys.stderr)
                    return 1
                if m["type"] == "error":
                    if TOO_MANY in m.get("message", ""):
                        return 0
                    print(f"seed-browser: {m.get('error')}: {m.get('message')}", file=sys.stderr)
                    return 1
                b.recv(time.monotonic() + 10, b.send("session.end", {}))
                return 0
            finally:
                os.close(lock)
        except (_Timeout, ConnectionClosed):
            time.sleep(0.25)
        finally:
            b.close()


if __name__ == "__main__":
    if len(sys.argv) in (2, 3) and sys.argv[1] == "wait":
        sys.exit(wait_ready(float(sys.argv[2]) if len(sys.argv) == 3 else 120.0))
    print("usage: victim.py wait [SECONDS]", file=sys.stderr)
    sys.exit(2)
