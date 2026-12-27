"""A victim for a web lab's Checks: a short WebDriver BiDi session in the
student's own Firefox (started by seed-browser with --remote-debugging-port).

    import sys; sys.path.insert(0, "/usr/local/lib/seed")
    from victim import Victim, VictimError

    with Victim(deadline=35) as v:
        t = v.tab()                 # a background tab with its own cookie jar, and no proxy
        t.set_cookie("www.seed-server.com", "Elgg", value)
        t.goto("http://www.seed-server.com/profile/samy")
        title = t.eval("document.title")
        v.untouched()               # before a pass: the student left the tab alone

The with block returns within `deadline` seconds of Victim() (the page stops a
Check at 45 s, src/lab/check.ts; a lab's victim Checks give their Victim what
is left of 39.5 s), provided everything slow in it takes timeout=v.left(): every
call stops early enough to leave time for the cleanup, and v.left() is the time
left for calls, so give it to anything else slow in the block
(elgg.login(..., timeout=v.left()), elgg.sql(..., timeout=v.left())). If the
block's own code runs past that, the cleanup takes its reserved time (up to
3 s) from then on.

Firefox allows one BiDi session at a time, and a session that is not ended
blocks every later one until Firefox restarts. So a Victim takes a lock, always
removes what it made and ends its session. If Firefox does not answer the
cleanup in time, a detached helper keeps the connection open until Firefox has
ended the session, for up to 60 s (meanwhile Checks find the browser busy);
after that, or when a Check finds a session left open anyway, it restarts
Firefox ("stuck"). Every error is a VictimError, whose message is a
hint for the student (with a "Details:" line for teachers, when useful).

A Victim's tab is in a user context of its own, with no proxy, whatever
Firefox's own proxy settings say (the student can change those while Firefox
runs): a tab asked for with a proxy of its own (tab(proxy=...)) takes that.

The Victim talks only to Firefox: before it connects, it checks that the
socket listening on the port belongs to Firefox's main process (firefox-esr,
seed's, running Firefox's own program) and to no other process (one that
holds the same socket could answer in Firefox's place), and fails with a hint
if anything else listens there or holds it (NOT_FIREFOX).

Labs' Checks that need more of BiDi than Tab offers use Victim.command(),
commands() and call(), Tab.ctx, Victim.top_of() and Victim.watch() (every
event Firefox sends, after the Victim's own handling).

A Victim's tabs are background tabs in the student's Firefox window (out of
its tab strip: userChrome.css hides every tab of a user context), where the
student could still switch to one, or open another tab as the victim, and act
by hand. Each document in the Victim's user contexts tells it when it is in
front (visible), the Victim also reads that itself while a Check waits, and
it notes every other tab that opens in them (a copy of its tab, or a pop-up of
its page). Developer tools in a tab of their own (about:devtools-toolbox,
which can work in any tab, a hidden one too) count as well: the Victim notes
every such address that a tab opens, has or closes in its time. untouched()
fails once any of that has happened: call it before a Check reports a pass.

`python3 victim.py wait SECONDS` is `seed-browser wait`: it exits 0 once
Firefox can open a BiDi session, and marks it ready (READY) for Checks. A
Victim that finds Firefox running but not marked starts one, unless one runs.
A wait that gives up before Firefox has answered its session.new (a slow
start) hands its connection to the same helper, which ends that session once
Firefox opens it (up to WAIT_LINGER_S). The helper stops as soon as the
Firefox it serves has gone (stopped or restarted).
"""
import atexit
import fcntl
import json
import os
import pwd
import subprocess
import sys
import time
import weakref

PORT = 9222
# Firefox's own program (/usr/bin/firefox-esr links to it), which its main
# process runs, as seed.
FIREFOX = "/usr/lib/firefox-esr/firefox-esr"
FIREFOX_USER = "seed"
LOCK = "/run/seed/victim.lock"
# Firefox's main pid, written by seed-browser wait once Firefox can open a
# session (seed-browser start, stop and restart remove it).
READY = "/run/seed/firefox-ready"
SEED_BROWSER = "/usr/local/bin/seed-browser"
# seed-browser's own output when run detached (root's, so not in seed's home).
SEED_BROWSER_LOG = "/var/log/seed/seed-browser.log"
# Closing the WebSocket (close_timeout 0.2 s), kept free at the end.
CLOSE_S = 0.3
# seed-browser wait: how long it still waits for a session.new that Firefox
# has not answered by the wait's end; and, if that is not long enough (a slow
# start: Firefox answers a session.new only once it has started), how long the
# detached helper (_linger) then waits to end that session once it opens.
LATE_S = 10.0
WAIT_LINGER_S = 600.0

BUSY = "Another Check is using the browser. Try again in a minute."
NOT_RUNNING = "Firefox is not running. Open the Browser tab, wait for Firefox, then run the Check again."
STARTING = "Firefox is still starting. Wait for its window to appear, then run the Check again."
STUCK = "Firefox's remote control was stuck, so Firefox was restarted. Run the Check again in a minute."
TIMEOUT = "The browser did not answer in time. Run the Check again."
ENDED = "The Check's browser session has already ended. Run the Check again."
TOO_MANY = "Maximum number of active sessions"
TOUCHED = ("The Check plays the victim in a tab of its own in your Firefox, and that tab came to the front while the Check ran: "
           "you switched to it, or closed the tab you were on. Leave the Check's tabs alone, then run the Check again.")
OTHER_TAB = ("Another tab opened as the Check's victim while the Check ran (a copy of the Check's tab, say, or one reopened after it "
             "was closed), so the Check cannot tell who acted as the victim. Leave the Check's tabs alone, then run the Check again.")
POPUP = ("A page in the Check's victim tab opened another tab or window (a pop-up) while the Check ran. The Check plays the victim "
         "in its own tab only, and cannot tell who acts in another, so a pop-up fails the Check.")
DEVTOOLS = ("Firefox's developer tools were open in a tab of their own (about:devtools-toolbox) while the Check ran, so the Check "
            "cannot tell who acted as the victim. Close that tab, then run the Check again (the developer tools in your own tab, F12, are fine).")
NOT_FIREFOX = ("Something other than the lab's Firefox listens on Firefox's remote-control port (127.0.0.1:9222), so the Check cannot "
               "use the browser. Stop that program (sudo ss -ltnp names it), then restart Firefox (close its window and start it again "
               "in the Browser tab: a Firefox that started while the port was taken has no remote control) and run the Check again.")

PROMPT_OPENED = "browsingContext.userPromptOpened"
CONTEXT_CREATED = "browsingContext.contextCreated"
CONTEXT_DESTROYED = "browsingContext.contextDestroyed"
NAVIGATION_STARTED = "browsingContext.navigationStarted"
MESSAGE = "script.message"
# The address of developer tools in a tab of their own, which work in the tab
# that the address names (?type=tab&id=N: a browser id), hidden or not. The
# toolbox that F12 opens is part of its tab's window, which BiDi does not list.
TOOLBOX = "about:devtools-toolbox"

# victim.py's own sandbox in the victim's pages: a realm of the Check's,
# where the pages' scripts can neither see nor change what it reads.
SANDBOX = "webseed-victim"
# Each top-level document in a Victim's user contexts says when it is in
# front, at its start and at each visibilitychange, on this BiDi channel: a
# preload script, which Firefox runs in the sandbox before the page's own
# scripts, so that its listener (on the window, capturing) is the first of
# all. The page's document.open() removes every event listener, this one
# too, and empties the document, which adds it again. Background tabs are
# "hidden" and send nothing.
SEEN = "webseed-seen"
# While a Check waits (Tab.wait), the Victim also reads each tab's state
# itself, from the sandbox, this often: a page's own script can silence the
# listener above (document.open(), then a capturing listener of its own that
# stops the event), but not this read.
POLL_S = 0.5
SEEN_JS = """(send) => {
  if (window !== window.top) return;
  const seen = () => { if (document.visibilityState !== 'hidden') send(document.visibilityState); };
  const listen = () => window.addEventListener('visibilitychange', seen, true);
  listen();
  new MutationObserver(listen).observe(document, {childList: true});
  seen();
}"""


class VictimError(Exception):
    """A Check could not play its victim. The message is a hint for the student."""


def _hint(text, details=None):
    """A VictimError: the hint, then a one-line "Details:" of at most 200 characters."""
    if details:
        line = " ".join(str(details).split())
        text += "\nDetails: " + (line if len(line) <= 191 else line[:188] + "...")
    return VictimError(text)


class _Timeout(Exception):
    pass


class _NotLoaded(Exception):
    """Stands for websockets' exceptions until _load() imports websockets."""


# websockets takes most of a second to import here: imported by the first
# Victim, so that the time counts in its deadline.
connect = None
ConnectionClosed = InvalidHandshake = _NotLoaded


def _load():
    global connect, ConnectionClosed, InvalidHandshake
    if connect is None:
        from websockets.exceptions import ConnectionClosed, InvalidHandshake
        from websockets.sync.client import connect


def _proc_comm(pid):
    """(name, state) of process pid, or None."""
    try:
        with open(f"/proc/{pid}/stat") as f:
            stat = f.read()
    except OSError:
        return None
    return stat[stat.find("(") + 1 : stat.rfind(")")], stat[stat.rfind(")") + 2 :][:1]


def _firefox_uid():
    try:
        return pwd.getpwnam(FIREFOX_USER).pw_uid
    except KeyError:
        return None


def _is_firefox(pid):
    """True if pid is Firefox's main process: named firefox-esr, not a zombie,
    seed's, and running Firefox's own program (not something else that took
    the name)."""
    c = _proc_comm(pid)
    if c is None or c[0] != "firefox-esr" or c[1] == "Z":
        return False
    try:
        return os.readlink(f"/proc/{pid}/exe") == FIREFOX and os.stat(f"/proc/{pid}").st_uid == _firefox_uid()
    except OSError:
        return False


def firefox_pids():
    """The pids of Firefox's main process (_is_firefox)."""
    return [int(p) for p in os.listdir("/proc") if p.isdigit() and _is_firefox(p)]


class _NotFirefox(Exception):
    """Something other than Firefox's main process listens on the BiDi port."""


def _listening(port):
    """The inodes of the sockets that listen on TCP port `port`, at any address."""
    inodes = set()
    for table in ("/proc/net/tcp", "/proc/net/tcp6"):
        try:
            with open(table) as f:
                next(f, None)
                for line in f:
                    p = line.split()
                    if len(p) > 9 and p[3] == "0A" and int(p[1].rpartition(":")[2], 16) == port:
                        inodes.add(p[9])
        except (OSError, ValueError):
            continue
    return inodes


def _sockets_of(pid, inodes):
    """The sockets of `inodes` (socket inode numbers, as text) that process
    pid has open."""
    held = set()
    try:
        fds = os.listdir(f"/proc/{pid}/fd")
    except OSError:
        return held
    for fd in fds:
        try:
            link = os.readlink(f"/proc/{pid}/fd/{fd}")
        except OSError:
            continue
        if link.startswith("socket:[") and link[8:-1] in inodes:
            held.add(link[8:-1])
    return held


def firefox_on(port):
    """The pid of Firefox's main process (_is_firefox) that listens on `port`,
    or None if nothing listens there. Raises _NotFirefox if anything else does:
    every socket listening on the port must be that Firefox's, and no other
    process may have one open (one that does, given it or left it by Firefox's
    process, could take the Check's connection in Firefox's place). Reads every
    process's open files (0.03 s with a lab and Firefox running, 81 processes;
    measured 2026-12-27), but only while the port is listened on."""
    listening = _listening(port)
    if not listening:
        return None
    found = None
    for pid in firefox_pids():
        if _sockets_of(pid, listening) == listening:
            found = pid
            break
    if found is None:
        raise _NotFirefox()
    for pid in os.listdir("/proc"):
        if pid.isdigit() and int(pid) != found and _sockets_of(pid, listening):
            raise _NotFirefox()
    return found


def firefox_running():
    """True while Firefox's main process (firefox-esr) runs."""
    return bool(firefox_pids())


def ready_pid():
    """The Firefox that seed-browser wait marked ready, if it still runs; else None."""
    try:
        with open(READY) as f:
            pid = int(f.read().strip())
    except (OSError, ValueError):
        return None
    return pid if _is_firefox(pid) else None


def _mark_ready(pid):
    with open(READY + ".new", "w") as f:
        f.write(f"{pid}\n")
    os.replace(READY + ".new", READY)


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


def _seed_browser(*args):
    """seed-browser ARGS, detached: in a session of its own, without our files
    (the victim lock is close-on-exec), not waited for."""
    try:
        os.makedirs(os.path.dirname(SEED_BROWSER_LOG), exist_ok=True)
        with open(SEED_BROWSER_LOG, "ab") as log:
            subprocess.Popen([SEED_BROWSER, *args], stdin=subprocess.DEVNULL, stdout=log, stderr=log,
                             start_new_session=True, close_fds=True)
    except OSError:
        pass


def _restart_firefox():
    """seed-browser restart, detached. The marker goes first, so that a Check
    run before the restart has stopped Firefox does not restart it again."""
    try:
        os.unlink(READY)
    except OSError:
        pass
    _seed_browser("restart")


def _waiter_running():
    """True while a seed-browser wait runs (victim.py wait)."""
    for pid in os.listdir("/proc"):
        if not pid.isdigit():
            continue
        try:
            with open(f"/proc/{pid}/cmdline", "rb") as f:
                args = f.read().split(b"\0")
        except OSError:
            continue
        if any(a.endswith(b"/victim.py") and args[i + 1 : i + 2] == [b"wait"] for i, a in enumerate(args)):
            return True
    return False


def _starting():
    """The "starting" hint, once a seed-browser wait runs to mark Firefox ready:
    a Victim never waits for Firefox itself, but the wait seed-browser start
    left may have given up (a slow start) or died."""
    if not _waiter_running():
        _seed_browser("wait", "180")
    return VictimError(STARTING)


class _Bidi:
    """One WebSocket to Firefox's BiDi server. Commands are answered in any
    order, with events in between: recv() reads until the answers it wants and
    hands every event to on_event. It connects only to Firefox (firefox_on):
    ConnectionRefusedError if nothing listens on the port, _NotFirefox if
    something else does. pid is that Firefox's."""

    def __init__(self, port, until):
        _load()
        self.port = port
        self.pid = firefox_on(port)
        if self.pid is None:
            raise ConnectionRefusedError(f"nothing listens on port {port}")
        self.ws = connect(
            f"ws://127.0.0.1:{port}/session",
            open_timeout=max(0.1, until - time.monotonic()),
            close_timeout=0.2,
            ping_interval=None,
            compression=None,
            max_size=None,
            proxy=None,
        )
        self.n = 0
        self.closed = False  # set by Victim._quiet when the connection turns out closed

    def send(self, method, params):
        self.n += 1
        self.ws.send(json.dumps({"id": self.n, "method": method, "params": params}))
        return self.n

    def recv(self, until, want=(), on_event=None):
        """Reads until every command in `want` (ids) is answered and returns
        {id: answer}; at `until` (monotonic time), _Timeout if some are not (with
        nothing wanted, it returns {} then). Events read meanwhile go to on_event."""
        want, got = set(want), {}
        while True:
            if want and want <= got.keys():
                return got
            left = until - time.monotonic()
            if left <= 0:
                if want:
                    raise _Timeout()
                return got
            try:
                m = json.loads(self.ws.recv(timeout=left))
            except TimeoutError:
                continue
            if m.get("type") == "event":
                if on_event:
                    on_event(m)
            elif m.get("id") in want:
                got[m["id"]] = m
            # Otherwise the answer to a command given up on, or to handleUserPrompt.

    def close(self):
        try:
            self.ws.close()
        except Exception:
            pass


class Victim:
    """One BiDi session in the student's Firefox. Use as a context manager:
    with Victim(deadline=25) as v: ...   The block returns within `deadline` seconds."""

    def __init__(self, deadline: float = 25.0, port: int = PORT):
        now = time.monotonic()
        self._end = now + deadline
        # The cleanup's time, at the end: calls stop when it starts (left()).
        self._reserve = min(3.0, max(1.0, deadline / 4))
        self._ops_end = self._end - self._reserve
        self._bidi = None
        self._session = None
        self._session_asked = None
        self._contexts = []  # our user contexts, one per tab
        self._uc_of = {}  # browsing context -> our user context: our tabs, their frames and popups
        self._top_of = {}  # browsing context -> its top-level context
        self._watchers = []  # watch(): called with every event, after _event
        self._tabs = weakref.WeakValueDictionary()  # user context -> Tab (weak: a dropped Victim is freed at once)
        self._own = set()  # the top-level contexts of our tabs
        self._tops = {}  # every top-level context in our user contexts (ours, copies, popups) -> its originalOpener
        self._seen = set()  # top-level contexts in our user contexts that have been in front
        self._devtools = False  # a tab has had a toolbox's address (TOOLBOX) while the Victim ran
        self._next_poll = 0.0
        self._closed = False
        self._lock = _lock()
        if self._lock is None:
            self._closed = True
            # seed-browser wait holds the lock while it opens Firefox's first session.
            raise _starting() if firefox_running() and ready_pid() is None else VictimError(BUSY)
        _open_victims.add(self)
        try:
            if not firefox_running():
                raise VictimError(NOT_RUNNING)
            if ready_pid() is None:
                # Not while something else holds Firefox's port (Firefox, started
                # after it, would never be ready).
                try:
                    firefox_on(port)
                except _NotFirefox:
                    raise VictimError(NOT_FIREFOX) from None
                # A session asked for while Firefox starts is answered only once it
                # has started (about 20 s), maybe after this Check has ended.
                raise _starting()
            self._open(port)
        except BaseException:
            self._cleanup()
            raise

    def _open(self, port):
        while True:
            try:
                self._bidi = _Bidi(port, self._ops_end)
                break
            except _NotFirefox:
                raise VictimError(NOT_FIREFOX) from None
            except (OSError, InvalidHandshake):
                if not firefox_running():
                    raise VictimError(NOT_RUNNING) from None
                if time.monotonic() + 0.25 >= self._ops_end:
                    raise VictimError(TIMEOUT) from None
                time.sleep(0.25)
        caps = {"alwaysMatch": {"unhandledPromptBehavior": {"default": "ignore"}}}
        try:
            self._session_asked = self._bidi.send("session.new", {"capabilities": caps})
            m = self._bidi.recv(self._ops_end, [self._session_asked], self._on_event)[self._session_asked]
        except _Timeout:
            raise VictimError(TIMEOUT) from None
        except (ConnectionClosed, OSError):
            raise VictimError(TIMEOUT if firefox_running() else NOT_RUNNING) from None
        self._session_asked = None
        if m.get("type") == "error":
            if TOO_MANY in m.get("message", ""):
                # A session that was never ended (a Check killed before it could end
                # its session, or another client): only a restart frees Firefox.
                _restart_firefox()
                raise VictimError(STUCK)
            raise _hint("Firefox did not let the Check use it. Run the Check again.", f"{m.get('error')}: {m.get('message')}")
        self._session = m["result"]["sessionId"]
        self.call("session.subscribe", {"events": [PROMPT_OPENED, CONTEXT_CREATED, CONTEXT_DESTROYED, NAVIGATION_STARTED, MESSAGE]},
                   "Firefox did not let the Check use it. Run the Check again.")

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

    def left(self) -> float:
        """Seconds left for calls (and anything else slow in the with block);
        0 once they must stop, so that the cleanup ends by the deadline."""
        return 0.0 if self._closed else max(0.0, self._ops_end - time.monotonic())

    def tab(self, **user_context) -> "Tab":
        """A new background tab in a new user context (its own cookies and
        storage) with no proxy, whatever Firefox's own proxy settings say.
        Keywords go to browser.createUserContext: proxy={...} gives the tab's
        user context that proxy instead."""
        return self.tabs(1, **user_context)[0]

    def tabs(self, n: int, **user_context) -> list:
        """n new tabs as tab() makes one, made side by side: Firefox works on
        their user contexts at once, then on their tabs."""
        hint = "The victim's browser could not open a tab. Run the Check again."
        # The student can change Firefox's proxy settings while it runs, and a
        # user context follows them unless it has a proxy of its own (measured).
        params = {"proxy": {"proxyType": "direct"}, **user_context}
        made = self.commands([("browser.createUserContext", params)] * n)
        ucs = [(m.get("result") or {}).get("userContext") for m in made]
        self._contexts.extend(uc for uc in ucs if uc)
        self._check(made, hint)
        # The pages' reports first: the preload script is in place before the
        # tabs open a page (Firefox answers once every process has it).
        guard = ("script.addPreloadScript", {"functionDeclaration": SEEN_JS, "arguments": [{"type": "channel", "value": {"channel": SEEN}}],
                                             "userContexts": ucs, "sandbox": SANDBOX})
        made = self.commands([guard] + [("browsingContext.create", {"type": "tab", "userContext": uc, "background": True}) for uc in ucs])
        self._check(made, hint)
        tabs = []
        for uc, m in zip(ucs, made[1:]):
            ctx = m["result"]["context"]
            self._uc_of[ctx] = uc
            self._top_of[ctx] = ctx
            self._own.add(ctx)
            t = Tab(self, ctx, uc)
            self._tabs[uc] = t
            tabs.append(t)
        return tabs

    @property
    def touched(self) -> bool:
        """True once untouched() would fail, from what the Victim has seen so far."""
        return self._devtools or bool(self._seen & self._own) or len(self._tops.keys() - self._own) > 0

    def untouched(self) -> None:
        """Raises a VictimError if, while this Victim ran, a tab of Firefox's
        has had developer tools of their own (DEVTOOLS: about:devtools-toolbox),
        or since its tabs were made one of them has been in front in the
        student's Firefox (TOUCHED: the student switched to it, or closed the
        tab before it), or another tab has opened in their user contexts, with
        the victim's cookies (OTHER_TAB: a copy of a tab, or one reopened;
        POPUP: a pop-up that a page opened). The student could have acted there
        as the victim. Call it before a Check reports a pass. In the with block
        it also reads whether each tab is in front now (from its sandbox) and
        every tab's address, within a second; after it, what the Victim saw
        while it ran."""
        if not self._closed:
            try:
                self._poll(self._ops_end)
            except (ConnectionClosed, OSError, ValueError):
                pass  # what the Victim saw decides
        if self._devtools:
            raise VictimError(DEVTOOLS)
        if self._seen & self._own:
            raise VictimError(TOUCHED)
        others = [self._tops[c] for c in self._tops.keys() - self._own]
        if any(opener is None for opener in others):
            raise VictimError(OTHER_TAB)
        if others:
            raise VictimError(POPUP)

    def _poll(self, until):
        """Reads the address of every top-level tab, and whether each of our
        tabs not seen in front yet is in front now (from its sandbox), by
        `until` and within a second (no answer: no news)."""
        self._next_poll = time.monotonic() + POLL_S
        ctxs = sorted(self._own - self._seen)
        tree = self._bidi.send("browsingContext.getTree", {"maxDepth": 0})
        ids = [self._bidi.send("script.evaluate", {"expression": "document.visibilityState", "target": {"context": c, "sandbox": SANDBOX},
                                                   "awaitPromise": False, "resultOwnership": "none"}) for c in ctxs]
        try:
            got = self._bidi.recv(min(until, time.monotonic() + 1.0), [tree] + ids, self._on_event)
        except _Timeout:
            return
        for c in (got[tree].get("result") or {}).get("contexts") or []:
            self._address(c.get("url"))
        for c, i in zip(ctxs, ids):
            r = got[i].get("result") or {}
            if r.get("type") == "success" and value(r.get("result")) not in ("hidden", None):
                self._seen.add(c)

    def _address(self, url):
        """Notes a tab's address: a toolbox's (TOOLBOX) fails untouched()."""
        if isinstance(url, str) and url.strip().lower().startswith(TOOLBOX):
            self._devtools = True

    def watch(self, fn) -> None:
        """Calls fn(event) with every BiDi event that Firefox sends while the
        Victim runs (the event's whole message: method, params), after the
        Victim's own handling, so that top_of() already knows a frame that has
        just been made. Events come while the Victim waits for Firefox (any
        call, Tab.wait()). For a lab's Check that subscribes to more events
        (call("session.subscribe", ...)) than the Victim does."""
        self._watchers.append(fn)

    def top_of(self, ctx):
        """The top-level browsing context of ctx (a tab of this Victim's, or a
        frame or pop-up in one of its user contexts), or None if unknown."""
        return self._top_of.get(ctx)

    def _on_event(self, m):
        self._event(m)
        for fn in list(self._watchers):
            fn(m)

    def _event(self, m):
        p = m.get("params") or {}
        ctx = p.get("context")
        if m.get("method") in (CONTEXT_CREATED, CONTEXT_DESTROYED, NAVIGATION_STARTED):
            # Any tab's address, as it opens, starts to load a page, or closes: the student's tabs too.
            self._address(p.get("url"))
        if m.get("method") == MESSAGE:
            # Only our preload script, in our user contexts, sends on this channel:
            # any top-level document there that has been in front.
            if p.get("channel") == SEEN:
                src = (p.get("source") or {}).get("context")
                if src:
                    self._seen.add(src)
        elif m.get("method") == CONTEXT_CREATED:
            # Our tabs, their frames, and any other tab in our user contexts: a
            # copy of one of our tabs, one reopened, or a pop-up (originalOpener
            # set). Firefox names a prompt by the frame that opened it, not by its tab.
            parent = p.get("parent")
            uc = p.get("userContext") if p.get("userContext") in self._contexts else self._uc_of.get(parent)
            if ctx and uc is not None:
                self._uc_of[ctx] = uc
                self._top_of[ctx] = self._top_of.get(parent, parent) if parent else ctx
                if not parent:
                    self._tops[ctx] = p.get("originalOpener")
        elif m.get("method") == PROMPT_OPENED:
            # Each user prompt in one of our own tabs (or their frames) is recorded,
            # then accepted. Other tabs are left alone: the student's, and any other
            # tab in our user contexts (untouched() fails for those).
            top = self._top_of.get(ctx)
            if top not in self._own:
                return
            t = self._tabs.get(self._uc_of.get(top))
            if t is not None:
                t.prompts.append((p.get("type"), p.get("message")))
            self._bidi.send("browsingContext.handleUserPrompt", {"context": top, "accept": True})

    def command(self, method: str, params: dict) -> dict:
        """Firefox's answer to a BiDi command (its whole message: an error
        too), by the calls' end; else cleans up and raises a VictimError."""
        return self.commands([(method, params)])[0]

    def commands(self, commands: list) -> list:
        """Firefox's answers to BiDi commands, (method, params) pairs sent at
        once (Firefox works on them side by side), in order, by the calls'
        end; else cleans up and raises a VictimError."""
        if self._closed:
            raise VictimError(ENDED)
        try:
            ids = [self._bidi.send(method, params) for method, params in commands]
            got = self._bidi.recv(self._ops_end, ids, self._on_event)
            return [got[i] for i in ids]
        except _Timeout:
            self._fail(TIMEOUT)
        except (ConnectionClosed, OSError):
            self._fail(TIMEOUT if firefox_running() else NOT_RUNNING)

    @staticmethod
    def _check(answers, hint):
        """Raises `hint` (with its details) if one of the answers is a BiDi error."""
        for m in answers:
            if m.get("type") == "error":
                raise _hint(hint, f"{m.get('error')}: {m.get('message')}")

    def call(self, method: str, params: dict, hint: str) -> dict:
        """The result of a BiDi command; a BiDi error raises the VictimError
        `hint` (with its details), as command() does otherwise."""
        m = self.command(method, params)
        if m.get("type") == "error":
            raise _hint(hint, f"{m.get('error')}: {m.get('message')}")
        return m.get("result") or {}

    def _pump(self, until):
        """Handles events (prompts) until `until`, or the calls' end, and reads
        whether our tabs are in front every POLL_S seconds."""
        if self._closed:
            raise VictimError(ENDED)
        end = min(until, self._ops_end)
        try:
            while True:
                if time.monotonic() >= self._next_poll:
                    self._poll(end)
                self._bidi.recv(min(end, self._next_poll), (), self._on_event)
                if time.monotonic() >= end:
                    return
        except (ConnectionClosed, OSError):
            self._fail(TIMEOUT if firefox_running() else NOT_RUNNING)

    def _fail(self, hint):
        self._cleanup()
        raise VictimError(hint) from None

    def _cleanup(self):
        """Removes every user context made, then ends the session: always, by the
        deadline (if the Check's own code ran past the calls' end, the cleanup
        still gets its reserved time)."""
        if self._closed:
            return
        self._closed = True
        _open_victims.discard(self)
        b = self._bidi
        handed = False
        try:
            if b is not None:
                now = time.monotonic()
                stop = max(self._end, now + self._reserve) - CLOSE_S
                half = now + (stop - now) / 2
                pending = False
                if self._session is None and self._session_asked is not None:
                    # session.new not answered in time: it may still be, and a session
                    # left open blocks every later one.
                    m = self._quiet(b, [], half, self._session_asked).get(self._session_asked)
                    if m and m.get("type") == "success":
                        self._session = m["result"]["sessionId"]
                    pending = m is None
                if self._session is not None:
                    if self._contexts:
                        self._quiet(b, [("browser.removeUserContext", {"userContext": uc}) for uc in self._contexts], half)
                    pending = not self._quiet(b, [("session.end", {})], stop)
                if pending and not b.closed:
                    handed = _linger(b, self._lock, self._session is None)
        finally:
            if b is not None and not handed:
                b.close()
            if self._lock is not None:
                os.close(self._lock)
                self._lock = None

    @staticmethod
    def _quiet(b, commands, until, asked=None):
        """Sends commands at once and reads their answers (and `asked`'s) until
        `until`. Returns the answers, or {} if not all came; never raises."""
        try:
            ids = [b.send(method, params) for method, params in commands]
            return b.recv(until, ids + ([asked] if asked is not None else []))
        except (ConnectionClosed, OSError):
            b.closed = True  # nothing to hand to a helper: Firefox has dropped the session's connection
            return {}
        except (_Timeout, ValueError):
            return {}


def _linger(b, lock, session_new_pending, limit=60.0):
    """Firefox did not answer in time (it was not answering at all, measured):
    a session that Firefox has not ended yet stays open if the socket closes,
    since Firefox then drops the commands it has not read; and a session.new
    that Firefox has read but not answered yet (it answers once it has started)
    opens a session later, which nobody then ends (measured on a slow start).
    So a detached helper keeps the socket open, and the victim lock held, until
    Firefox has ended the session (for up to `limit` s, and only while that
    Firefox, b.pid, runs), and the Victim, or the wait, returns by its
    deadline. True if handed over."""
    try:
        sock = b.ws.socket.fileno()
        subprocess.Popen([sys.executable, "-I", os.path.abspath(__file__), "linger", str(sock), str(int(session_new_pending)), "%g" % limit,
                          str(b.pid), str(b.port)],
                         pass_fds=(sock, lock), stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                         stderr=subprocess.DEVNULL, start_new_session=True)
        return True
    except (OSError, AttributeError, ValueError):
        return False


def _masked_frame(text):
    """A WebSocket text frame from a client (masked), for a short text."""
    data, mask = text.encode(), os.urandom(4)
    assert len(data) < 126
    return bytes([0x81, 0x80 | len(data)]) + mask + bytes(c ^ mask[i % 4] for i, c in enumerate(data))


def _linger_main(sock, session_new_pending, pid, port=PORT, limit=60.0):
    """The helper of _linger: polls session.status on connections of its own
    until no session is open (or the Firefox it serves, pid, has gone, or
    `limit` s), with the socket of the Victim (or wait) open. A session.new
    answered after the Victim had gone is ended through that socket, once
    session.status shows its session; until then, no session open means the
    session.new has not been answered yet, not that it is over. A Firefox
    started after that one has gone has no session of its: the helper stops,
    and lets the victim lock go, at once."""
    _load()
    end = time.monotonic() + limit
    sent = not session_new_pending
    while time.monotonic() < end and _is_firefox(pid):
        try:
            b = _Bidi(port, time.monotonic() + 2)
            try:
                if b.pid != pid:
                    return  # another Firefox: the one served has gone
                want = b.send("session.status", {})
                status = b.recv(time.monotonic() + 2, [want])[want].get("result", {})
            finally:
                b.close()
            if sent and status.get("ready"):
                return
            if not sent and "already started" in status.get("message", ""):
                os.write(sock, _masked_frame(json.dumps({"id": 1 << 30, "method": "session.end", "params": {}})))
                sent = True
                end = min(end, time.monotonic() + 60)  # (the session may be another client's, which this does not end)
        except (OSError, InvalidHandshake, _Timeout, ConnectionClosed, _NotFirefox):
            pass
        time.sleep(0.5)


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
        # (type, message) of every user prompt seen in this tab (its frames
        # included); each is accepted after it is recorded.
        self.prompts: list[tuple[str, str]] = []

    def set_cookie(self, domain: str, name: str, value: str, path: str = "/") -> None:
        """A cookie in this tab's cookie jar (as if the site had set it)."""
        cookie = {"name": name, "value": {"type": "string", "value": value}, "domain": domain, "path": path}
        self._v.call("storage.setCookie", {"cookie": cookie, "partition": self._partition()},
                      "The victim's browser did not take the Check's cookie. Run the Check again.")

    def cookies(self, domain: str) -> dict[str, str]:
        """This tab's cookies for `domain`, by name."""
        r = self._v.call("storage.getCookies", {"filter": {"domain": domain}, "partition": self._partition()},
                          "The Check could not read the victim's cookies. Run the Check again.")
        return {c["name"]: c["value"].get("value", "") for c in r.get("cookies", [])}

    def goto(self, url: str, wait: str = "complete") -> None:
        """Opens url and waits for it ("none", "interactive" or "complete")."""
        self._v.call("browsingContext.navigate", {"context": self._ctx, "url": url, "wait": wait},
                      f"The victim's browser could not open {url}. Check that the site is running, then run the Check again.")

    def eval(self, js: str):
        """Runs js in the page (awaiting a promise) and returns its value as
        JSON-like Python. Firefox does not answer while a promise is pending
        and the page navigates away: such a call ends at the deadline."""
        r = self._v.call("script.evaluate", {"expression": js, "target": {"context": self._ctx},
                                               "awaitPromise": True, "resultOwnership": "none"},
                          "The victim's page closed or changed while the Check was reading it. Run the Check again.")
        if r.get("type") == "exception":
            raise _hint("The Check could not read the victim's page. Run the Check again.",
                        r.get("exceptionDetails", {}).get("text"))
        return value(r.get("result"))

    def click(self, x: int, y: int) -> None:
        """A left mouse click at (x, y), in CSS pixels from the page's top left corner."""
        self._v.call("input.performActions", {"context": self._ctx, "actions": [{
            "type": "pointer", "id": "mouse", "parameters": {"pointerType": "mouse"},
            "actions": [{"type": "pointerMove", "x": int(x), "y": int(y)},
                        {"type": "pointerDown", "button": 0}, {"type": "pointerUp", "button": 0}]}]},
                      "The victim's browser could not click on the page. Run the Check again.")

    def wait(self, seconds: float) -> None:
        """Lets the page's scripts run for `seconds` (its prompts are handled),
        or until the calls' time is up."""
        self._v._pump(time.monotonic() + seconds)

    @property
    def ctx(self) -> str:
        """The tab's browsing context, for BiDi commands (Victim.command())."""
        return self._ctx

    def _partition(self):
        return {"type": "storageKey", "userContext": self._uc}


_NUMBERS = {"NaN": float("nan"), "-0": -0.0, "Infinity": float("inf"), "-Infinity": float("-inf")}


def value(rv):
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
        return [value(x) for x in v]
    if t in ("object", "map"):
        return {(k if isinstance(k, str) else str(value(k))): value(x) for k, x in v}
    return v


def _probe(port, end, lock=None):
    """One look at Firefox, under the victim lock (`lock`, its fd): "ready"
    once it has opened and ended a session, "later" if it cannot yet,
    "failed", or "not firefox" if something else listens on the port (said on
    stderr). A session.new not answered in time, or a session not ended in
    time, goes to a detached helper with the connection and the lock (_linger),
    which ends the session once Firefox has opened it."""
    try:
        b = _Bidi(port, min(end, time.monotonic() + 10))
    except _NotFirefox:
        print(f"seed-browser: something other than Firefox listens on 127.0.0.1:{port}", file=sys.stderr)
        return "not firefox"
    except (OSError, InvalidHandshake):
        return "later"
    handed = False
    try:
        want = b.send("session.status", {})
        status = b.recv(min(end, time.monotonic() + 10), [want])[want].get("result", {})
        if not status.get("ready"):
            # "already started": someone has a session, though we hold the lock, so
            # it is no Check's and no other wait's: one left open, or another
            # client's. Firefox has started; the next Check finds the session and
            # restarts Firefox.
            return "ready" if "already started" in status.get("message", "") else "later"
        # session.status says ready as soon as the port is open, but Firefox opens
        # a session only once it has finished starting (about 20 s later, measured).
        caps = {"alwaysMatch": {"unhandledPromptBehavior": {"default": "ignore"}}}
        want = b.send("session.new", {"capabilities": caps})
        try:
            m = b.recv(end, [want])[want]
        except _Timeout:
            # Not ready in time: wait a little longer for the session, then end it (late, but Firefox has just
            # opened a session). Firefox may still open it after that: the helper ends it then.
            try:
                m = b.recv(time.monotonic() + LATE_S, [want])[want]
            except _Timeout:
                handed = lock is not None and _linger(b, lock, True, WAIT_LINGER_S)
                return "failed"
        if m.get("type") == "error":
            if TOO_MANY in m.get("message", ""):
                return "ready"  # as for "already started"
            print(f"seed-browser: {m.get('error')}: {m.get('message')}", file=sys.stderr)
            return "failed"
        try:
            b.recv(time.monotonic() + 10, [b.send("session.end", {})])
        except _Timeout:
            handed = lock is not None and _linger(b, lock, False)
        return "ready"
    except (_Timeout, ConnectionClosed, OSError):
        return "later"
    finally:
        if not handed:
            b.close()


def wait_ready(limit: float, port: int = PORT) -> int:
    """seed-browser wait: 0 once Firefox can open a BiDi session (within
    `limit` s), and READY written. Another wait that holds the victim lock
    (seed-browser start runs one) writes READY for both."""
    end = time.monotonic() + limit
    gone = None
    while True:
        now = time.monotonic()
        if now >= end:
            print(f"seed-browser: Firefox was not ready within {limit:g} s", file=sys.stderr)
            return 1
        pids = firefox_pids()
        if not pids:
            # Right after start, the launcher may not have started Firefox yet.
            gone = gone or now
            if now - gone > 5:
                print("seed-browser: Firefox is not running", file=sys.stderr)
                return 1
            time.sleep(0.2)
            continue
        gone = None
        if ready_pid() is not None:
            return 0
        lock = _lock()
        if lock is None:
            time.sleep(0.2)  # another wait has a session: it writes READY
            continue
        try:
            result = _probe(port, end, lock)
            if result == "ready":
                # The Firefox that listens on the port, if it was seen before the
                # probe and still runs.
                try:
                    pid = firefox_on(port)
                except _NotFirefox:
                    pid = None
                if pid in pids:
                    _mark_ready(pid)
                    return 0
        finally:
            os.close(lock)
        if result == "failed":
            print(f"seed-browser: Firefox was not ready within {limit:g} s", file=sys.stderr)
            return 1
        if result == "not firefox":
            return 1
        # Firefox opens its BiDi port late in its start, and a session only once the
        # start is over: until the port opens, a look a second instead of four
        # costs no readiness, and leaves Firefox the CPU it starts with (each look
        # took about 50 ms of CPU; measured 2026-12-27).
        time.sleep(0.25 if _listening(port) else 1.0)


if __name__ == "__main__":
    if len(sys.argv) in (2, 3) and sys.argv[1] == "wait":
        sys.exit(wait_ready(float(sys.argv[2]) if len(sys.argv) == 3 else 120.0))
    if len(sys.argv) == 7 and sys.argv[1] == "linger":
        # linger SOCKET SESSION_NEW_PENDING LIMIT FIREFOX_PID PORT, from _linger().
        _linger_main(int(sys.argv[2]), sys.argv[3] == "1", int(sys.argv[5]), port=int(sys.argv[6]), limit=float(sys.argv[4]))
        sys.exit(0)
    print("usage: victim.py wait [SECONDS]", file=sys.stderr)
    sys.exit(2)
