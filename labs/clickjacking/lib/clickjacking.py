"""The Clickjacking lab's victim Checks (as root, in the lab machine): the two
sites, the Checks' own framing page, the Checks' time, and what a victim's tab
shows. The Checks read the victim's pages through WebDriver BiDi in a sandbox
of their own (a realm where the pages' own scripts cannot change what the
Check reads), and click as a user does: a mouse click at a point of the tab,
which Firefox sends to whatever the page shows there, into a frame of another
site too (lib/firefox.js turns Firefox's site isolation off: with it on, the
click would stop at the frame's element).

    import sys; sys.path.insert(0, "/opt/seed/lab/lib")
    import clickjacking as cj   # first, so that the Check's time counts from here

victim.py wraps the BiDi commands its own Checks need; the few more these
Checks need (the frame tree, a fixed viewport, a screenshot, evaluation in a
sandbox and in a frame) go through its Victim._call and Victim._commands,
with Tab._ctx.
"""
import base64
import json
import math
import os
import struct
import sys
import time
import zlib

START = time.monotonic()
sys.path.insert(0, "/usr/local/lib/seed")
from victim import VictimError, _value  # noqa: E402

# A victim Check's whole time (spec 10's 25 s, less a margin for Python's start
# and the Check's last lines); the page stops a Check at 30 s.
BUDGET = 24.5
DEFENDER_ORIGIN = "http://www.cjlab.com"
ATTACKER_ORIGIN = "http://www.cjlab-attacker.com"
# The attacker's site, by name and by address.
ATTACKER_SITES = (ATTACKER_ORIGIN, "http://10.9.0.105")
DEFENDER = DEFENDER_ORIGIN + "/"
ATTACKER = ATTACKER_ORIGIN + "/"
# What SEED's malicious button opens.
HACKED = ATTACKER + "hacked.html"
# The Checks' own page on the attacker's site: one frame of DEFENDER, nothing
# else. Apache serves it from /var/www/clickjacking-check, which is root's
# (lib/apache_attacker.conf), so the student cannot change it, and the
# defender's page sees it as it sees the student's page: the same site, and
# the same Referer (Firefox sends only the origin to another site).
FRAMING = ATTACKER + "webseed-check/frame.html"
# The victim's tabs: always this size, whatever the size of the student's
# window, one CSS pixel to a screen pixel.
VIEWPORT = {"width": 1280, "height": 720}
SANDBOX = "webseed-check"
# How long a page may take to load (its onload handlers run then).
LOAD_S = 6.0
# After a page has loaded: time for its onload handlers (a frame buster) to act.
SETTLE_S = 1.0
# After the victim's click: how long the malicious page may take to open.
CLICK_S = 3.0
# The control tab, where nobody clicks, is watched this long after the other
# tab has opened the malicious page: a page that leaves by itself, at a time
# of its own choosing, leaves in both.
CONTROL_S = 1.0
# The screenshots the Checks compare: a band this many pixels high across the
# middle of the Explore Menu button (its text), and how far two pixels may
# differ (in any of red, green and blue) and still count as the same, and the
# share of pixels that may differ.
BAND = 16
SAME = 48
DIFFER = 0.05

GONE = "The victim's page closed or changed while the Check was reading it. Run the Check again."
# Each BiDi error that together() turns into a hint, in full (the hint keeps
# 150 characters of it): root's only, for teachers.
ERRORS = "/var/log/seed/clickjacking-check.log"
HINT = "The victim's browser did not do what the Check asked. Run the Check again."


def deadline(reserve: float = 0.0) -> float:
    """The deadline for the Check's Victim: what is left of BUDGET since the
    Check started, less `reserve` seconds for work after the Victim."""
    return max(1.0, BUDGET - reserve - (time.monotonic() - START))


def origin(url: str) -> str:
    """scheme://host of a URL ("" for about: and data: URLs)."""
    if "://" not in url:
        return ""
    scheme, rest = url.split("://", 1)
    return scheme.lower() + "://" + rest.split("/", 1)[0].split("?", 1)[0].split("#", 1)[0].lower()


def same_page(url: str, page: str) -> bool:
    """True if url is page, give or take a fragment (and "/" for its index)."""
    url = url.split("#", 1)[0]
    return url == page or (page == ATTACKER and url == ATTACKER + "attacker.html")


def together(v, commands: list, hint: str) -> list:
    """Sends BiDi commands to the Victim v's Firefox at once (Victim._commands),
    so it works on them side by side (a tab, a navigation or a viewport change
    takes it 0.4 to 1.6 s), and returns their results in order; an error
    raises `hint`, with the start of the error (the whole of it goes to
    ERRORS). As for every Victim call: at the calls' end, or if Firefox
    has gone, the Victim cleans up and raises."""
    results = []
    for m in v._commands(commands):
        if m.get("type") == "error":
            log_error(m)
            raise VictimError(hint + f"\nDetails: {m.get('error')}: {str(m.get('message', ''))[:150]}")
        results.append(m.get("result") or {})
    return results


def log_error(m: dict) -> None:
    """Appends a BiDi error, whole (its message and stack trace), to ERRORS:
    a file of root's, mode 600, never followed through a link. Best effort."""
    try:
        os.makedirs(os.path.dirname(ERRORS), mode=0o755, exist_ok=True)
        fd = os.open(ERRORS, os.O_WRONLY | os.O_APPEND | os.O_CREAT | os.O_NOFOLLOW, 0o600)
        with os.fdopen(fd, "a") as f:
            f.write(time.strftime("%Y-%m-%dT%H:%M:%S ") + json.dumps(m) + "\n")
    except (OSError, TypeError, ValueError):
        pass


def opening(pairs) -> list:
    """The BiDi commands that start opening each (View, url) of pairs, for
    together(); load() waits for each."""
    return [("browsingContext.navigate", {"context": view.ctx, "url": url, "wait": "none"}) for view, url in pairs]


def open_all(v, pairs) -> None:
    """Starts opening each (View, url) of pairs, in that order, at once; load()
    waits for each."""
    together(v, opening(pairs), "The victim's browser could not open a page of the lab's sites. Check that they load in your Firefox, then run the Check again.")


def new_views(v, n: int) -> list:
    """n new Views, made side by side (Victim.tabs()): background tabs, each
    in a user context of its own."""
    return [View(v, tab) for tab in v.tabs(n)]


class View:
    """A victim's tab (a Tab of the Victim v, in a user context of its own:
    a new one unless `tab`), read in the Check's sandbox."""

    def __init__(self, v, tab=None):
        self.v = v
        self.tab = tab or v.tab()
        self.ctx = self.tab._ctx

    def open(self, url: str) -> None:
        """Starts opening url; load() waits for it."""
        self.tab.goto(url, wait="none")

    def tree(self) -> dict:
        """The tab's context, with its frames ("children", each a context with
        its "url" and "children")."""
        r = self.v._call("browsingContext.getTree", {"root": self.ctx}, GONE)
        return r["contexts"][0]

    def url(self) -> str:
        return self.tree()["url"]

    def eval(self, js: str, ctx: str = None):
        """js's value, in the sandbox of the tab (or of its frame ctx); None if
        that document has gone meanwhile (the page navigated)."""
        m = self.v._command("script.evaluate", {"expression": js, "target": {"context": ctx or self.ctx, "sandbox": SANDBOX},
                                                 "awaitPromise": False, "resultOwnership": "none"})
        if m.get("type") == "error":
            if m.get("error") in ("no such frame", "no such handle"):
                return None
            raise VictimError(GONE + f"\nDetails: {m.get('error')}: {m.get('message', '')[:150]}")
        r = m.get("result") or {}
        if r.get("type") == "exception":
            return None
        return _value(r.get("result"))

    def state(self, ctx: str = None):
        """(URL, time origin, readyState, error) of the tab's document (or of
        frame ctx's), or None if it has gone. The time origin tells documents
        apart: a new document, never the same one with a new URL
        (history.pushState). error is "" for a page, "blocked" for Firefox's
        page that says the site forbids framing, "error" for another error page."""
        s = self.eval("JSON.stringify([location.href, performance.timeOrigin, document.readyState, document.documentURI])", ctx)
        if s is None:
            return None
        href, when, ready, doc = json.loads(s)
        error = ""
        if doc.startswith("about:neterror") or doc.startswith("about:blocked") or doc.startswith("about:certerror"):
            error = "blocked" if doc.startswith(("about:neterror?e=xfoBlocked", "about:neterror?e=cspBlocked")) else "error"
        return href, when, ready, error

    def load(self, limit: float = LOAD_S, after=None) -> bool:
        """Waits until the tab's document has loaded (its onload handlers have
        run, and so have its frames'), for at most `limit` seconds and while the
        Victim's time allows; with `after` (a state()), a document other than
        that one, so a page still committing does not pass for loaded. True if
        it loaded."""
        end = time.monotonic() + max(0.0, min(limit, self.v.left() - 3.0))
        while True:
            s = self.state()
            if s is not None and s[2] == "complete" and s[0] != "about:blank" and (after is None or s[1] != after[1]):
                return True
            if time.monotonic() >= end:
                return False
            self.tab.wait(0.1)

    def shot(self, box: tuple) -> tuple:
        """The pixels of box (x, y, width, height; whole CSS pixels) of the tab's
        viewport: (width, height, rows of R, G, B bytes)."""
        x, y, w, h = box
        r = self.v._call("browsingContext.captureScreenshot",
                         {"context": self.ctx, "origin": "viewport", "clip": {"type": "box", "x": x, "y": y, "width": w, "height": h}},
                         "The Check could not see the victim's page. Run the Check again.")
        return rgb(base64.b64decode(r["data"]))

    def click(self, x: float, y: float) -> None:
        self.tab.click(round(x), round(y))


def rgb(png: bytes) -> tuple:
    """(width, height, rows): a PNG of Firefox's (8-bit RGB or RGBA, not
    interlaced) as rows of R, G, B bytes."""
    if png[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError("not a PNG")
    pos, data, head = 8, [], None
    while pos + 8 <= len(png):
        n, kind = struct.unpack(">I4s", png[pos:pos + 8])
        body = png[pos + 8:pos + 8 + n]
        pos += 12 + n
        if kind == b"IHDR":
            head = struct.unpack(">IIBBBBB", body)
        elif kind == b"IDAT":
            data.append(body)
        elif kind == b"IEND":
            break
    if head is None or head[2] != 8 or head[3] not in (2, 6) or head[6] != 0:
        raise ValueError("not an 8-bit RGB or RGBA PNG")
    w, h, ctype = head[0], head[1], head[3]
    bpp = 3 if ctype == 2 else 4
    raw, stride, prev, rows, i = zlib.decompress(b"".join(data)), w * bpp, bytearray(w * bpp), [], 0
    for _ in range(h):
        f, line = raw[i], bytearray(raw[i + 1:i + 1 + stride])
        i += 1 + stride
        if f == 1:
            for x in range(bpp, stride):
                line[x] = (line[x] + line[x - bpp]) & 255
        elif f == 2:
            for x in range(stride):
                line[x] = (line[x] + prev[x]) & 255
        elif f == 3:
            for x in range(stride):
                line[x] = (line[x] + ((line[x - bpp] if x >= bpp else 0) + prev[x]) // 2) & 255
        elif f == 4:
            for x in range(stride):
                a = line[x - bpp] if x >= bpp else 0
                b, c = prev[x], prev[x - bpp] if x >= bpp else 0
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[x] = (line[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        prev = line
        rows.append(bytes(line) if bpp == 3 else bytes(line[j] for j in range(stride) if j % 4 != 3))
    return w, h, rows


def differing(a: tuple, b: tuple) -> float:
    """The share of pixels where two pictures of the same size differ by more
    than SAME in red, green or blue (1.0 if their sizes differ)."""
    if a[:2] != b[:2]:
        return 1.0
    n = bad = 0
    for ra, rb in zip(a[2], b[2]):
        for j in range(0, len(ra), 3):
            n += 1
            if abs(ra[j] - rb[j]) > SAME or abs(ra[j + 1] - rb[j + 1]) > SAME or abs(ra[j + 2] - rb[j + 2]) > SAME:
                bad += 1
    return bad / n if n else 1.0


# The Explore Menu button of the defender's page (its only button, in SEED's
# page): its box in the viewport, and whether the page itself shows it at the
# box's centre (nothing of its own over it).
BUTTON_JS = """JSON.stringify((() => {
  const b = Array.from(document.querySelectorAll('button')).find(e => e.textContent.trim().toLowerCase() == 'explore menu');
  if (!b) return null;
  const r = b.getBoundingClientRect();
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return [r.left, r.top, r.width, r.height, !!hit && (hit === b || b.contains(hit))];
})())"""

# The frames of a page: for each, its window (BiDi gives its context), and the
# box of its content in the page's viewport (inside its border and padding).
FRAMES_JS = """Array.from(document.querySelectorAll('iframe, frame, object')).map(f => {
  const r = f.getBoundingClientRect(), s = getComputedStyle(f);
  const x = r.left + f.clientLeft + parseFloat(s.paddingLeft || 0), y = r.top + f.clientTop + parseFloat(s.paddingTop || 0);
  return [f.contentWindow, x, y, f.clientWidth - parseFloat(s.paddingLeft || 0) - parseFloat(s.paddingRight || 0),
          f.clientHeight - parseFloat(s.paddingTop || 0) - parseFloat(s.paddingBottom || 0)];
})"""


# Each document of the victim's tab, its frames' too (sandboxed or not),
# reports each trusted press, release and click that reaches it to the Check,
# with its own address, its origin (that of the page that made it, for an
# about:srcdoc, about:blank or blob: document; "null" in a sandboxed frame),
# the origins of the documents it is framed in, from its parent up ("?" for
# the first that it cannot read, a parent of another origin; then it stops),
# and the element under the pointer: a preload script in the Check's sandbox,
# which Firefox runs in each new document before the page's own scripts (so
# that its listener is the first of all), and a BiDi channel, which names the
# document's context. The page can neither see nor fake them (only silence its
# own document's, with document.open()).
CLICKS_JS = """(send) => {
  const origins = () => {
    const all = [String(window.origin)];
    for (let w = window; w !== w.parent; w = w.parent) {
      if (all.length > 16) { all.push('?'); break; }
      try { all.push(String(w.parent.origin)); } catch (e) { all.push('?'); break; }
    }
    return all;
  };
  for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
    window.addEventListener(type, e => {
      if (e.isTrusted) send(JSON.stringify([type, location.href, origins(), e.target && e.target.localName || '']));
    }, true);
  }
}"""
CHANNEL = "webseed-clicks"
FRAME_ELEMENTS = ("iframe", "frame", "object", "embed")


def listen(v, test, others=(), console: bool = False) -> list:
    """Collects what the documents of View test's tab report of clicks (in
    test.clicks: (address, origins, event type, element) for each, the
    origins its own and its ancestors', as CLICKS_JS reports them) and, if `console`,
    what Firefox's console says in test's tab and in those of `others` (in
    each one's .console, a list they share), while the Victim v runs. Returns
    the BiDi commands that start it, for together()."""
    test.clicks = []
    lines = []
    for view in (test, *others):
        view.console = lines
    handle = v._event

    def event(m):
        p = m.get("params") or {}
        if m.get("method") == "script.message" and p.get("channel") == CHANNEL:
            try:
                kind, url, origins, element = json.loads((p.get("data") or {}).get("value", ""))
                if not isinstance(origins, list):
                    raise ValueError(origins)
                test.clicks.append((str(url), tuple(str(o) for o in origins), str(kind), str(element)))
            except (TypeError, ValueError):
                pass
        elif m.get("method") == "log.entryAdded" and console:
            lines.append(str(p.get("text", ""))[:500])
        else:
            handle(m)

    v._event = event
    commands = [("script.addPreloadScript", {"functionDeclaration": CLICKS_JS, "arguments": [{"type": "channel", "value": {"channel": CHANNEL}}],
                                             "contexts": [test.ctx], "sandbox": SANDBOX}),
                ("session.subscribe", {"events": ["script.message"], "contexts": [test.ctx]})]
    if console:
        commands.append(("session.subscribe", {"events": ["log.entryAdded"], "contexts": [view.ctx for view in (test, *others)]}))
    return commands


def watch_navs(v, views) -> list:
    """Records in each View's .navs the requests for its tab's own documents
    (not its frames'), as (URL, Referer) pairs, while the Victim v runs: a
    navigation that a page made carries that page's address as its Referer,
    and one that the browser made itself (an address dropped on the tab, say)
    carries none. Returns the BiDi command that starts it, for together()."""
    by_ctx = {}
    for view in views:
        view.navs = []
        by_ctx[view.ctx] = view
    handle = v._event

    def event(m):
        p = m.get("params") or {}
        view = by_ctx.get(p.get("context"))
        if m.get("method") != "network.beforeRequestSent" or view is None:
            handle(m)  # (another watch_navs() of the same Victim may want it)
            return
        if p.get("navigation") is not None:
            r = p.get("request") or {}
            referer = next((str((h.get("value") or {}).get("value", "")) for h in r.get("headers") or []
                            if str(h.get("name", "")).lower() == "referer"), "")
            view.navs.append((str(r.get("url", "")), referer))

    v._event = event
    return [("session.subscribe", {"events": ["network.beforeRequestSent"], "contexts": list(by_ctx)})]


def from_defender(view) -> bool:
    """True if the last request that took view's tab (watch_navs()) to the
    defender's site came from a page of the defender's site."""
    referers = [ref for url, ref in getattr(view, "navs", []) if origin(url) == DEFENDER_ORIGIN]
    return bool(referers) and origin(referers[-1]) == DEFENDER_ORIGIN


def attackers(url: str, origins: tuple) -> bool:
    """True if a document of this address and these origins (its own, then its
    ancestors', as CLICKS_JS reports them) is the attacker's: a page of the
    attacker's site, or one that such a page made (about:srcdoc, about:blank,
    blob:), framed (if at all) in documents of the attacker's site alone."""
    return ((origin(url) in ATTACKER_SITES or url.startswith(("about:", "blob:")))
            and bool(origins) and all(o in ATTACKER_SITES for o in origins))


def isolated() -> bool:
    """True if Firefox runs with its site isolation (Fission) on: then it has
    processes for the pages of one site alone, which it names so."""
    import os

    for pid in os.listdir("/proc"):
        if pid.isdigit():
            try:
                with open(f"/proc/{pid}/comm") as f:
                    if f.read().strip() == "Isolated Web Co":
                        return True
            except OSError:
                pass
    return False


def band(box: tuple) -> tuple:
    """The band across the middle of a button's box (x, y, width, height), in
    whole pixels, inside its rounded corners."""
    x, y, w, h = box
    return (math.ceil(x) + 4, round(y + h / 2 - BAND / 2), max(1, math.floor(w) - 8), BAND)


def reference(view, after=None) -> tuple:
    """The defender's page, which the caller has started opening on its own in
    view (or which a frame buster has taken view's tab to; `after`, as for
    load()): (the Explore Menu button's box, the pixels of the band across it).
    Raises VictimError with a hint if the page is not there or has no such
    button."""
    if not view.load(after=after):
        raise VictimError(f"The defender's page, {DEFENDER}, did not finish loading within {LOAD_S:g} seconds. Check that it loads in your Firefox, then run the Check again.")
    zoomed(view)
    found = view.eval(BUTTON_JS)
    b = json.loads(found) if found else None
    if not b:
        raise VictimError(f"The defender's page, {DEFENDER}, has no Explore Menu button. The Checks need SEED's page with its button.")
    return tuple(b[:4]), view.shot(band(b[:4]))


def zoomed(view) -> None:
    """Raises VictimError with a hint unless view's page is VIEWPORT in size,
    one CSS pixel to a screen pixel (Firefox's default zoom is 100%)."""
    size = view.eval("JSON.stringify([innerWidth, innerHeight, devicePixelRatio])")
    if size is None:
        return
    w, h, ratio = json.loads(size)
    if (w, h, ratio) != (VIEWPORT["width"], VIEWPORT["height"], 1):
        raise VictimError(f"Firefox showed the victim's page zoomed ({w} by {h} pixels at {ratio:g} screen pixels a pixel, "
                          f"not {VIEWPORT['width']} by {VIEWPORT['height']} at 1). Set Firefox's default zoom back to 100% "
                          "(Settings, General, Zoom), then run the Check again.")


def defender_frame(view, tree: dict):
    """The frame of view's page (a frame of the page itself) that shows the
    defender's site, as (context, state); else the context and state of one
    that tried and shows an error page, or (None, None)."""
    tried = (None, None)
    for c in tree.get("children", []):
        if origin(c["url"]) != DEFENDER_ORIGIN:
            continue
        s = view.state(c["context"])
        if s is not None and not s[3]:
            return c["context"], s
        if s is not None and tried[0] is None:
            tried = (c["context"], s)
    return tried


# What attack() found wrong, as hints.
BUSTED = ("When the victim opened the attacker's page, {url}, the defender's page in its frame took the victim's tab away, to {to}: "
          "the defender's frame buster (Task 3) defeated the attack.")
LEFT = ("The attacker's page, {url}, left by itself before anyone clicked: the victim's tab went to {to}. "
        "The victim must stay on the attacker's page until the click.")
NO_FRAME = "The attacker's page, {url}, does not show the defender's page ({defender}) in a frame."
BLOCKED = ("The attacker's page, {url}, frames {defender}, but Firefox did not show the defender's page there: "
           "the defender's site forbids framing (its X-Frame-Options or Content-Security-Policy header, Task 5).")
FAILED = "The attacker's page, {url}, frames {defender}, but Firefox could not load the defender's page there. Check that it loads in your Firefox."
NO_BUTTON = "The attacker's page frames the defender's page, but the page in its frame has no Explore Menu button."
NOT_SHOWN = "The attacker's page frames the defender's page, but the victim cannot see the defender's Explore Menu button in that frame."
OFF_SCREEN = ("The attacker's page shows the defender's Explore Menu button outside the victim's window "
              f"({VIEWPORT['width']} by {VIEWPORT['height']} pixels).")
INTO_FRAME = ("The victim clicked the Explore Menu button that the attacker's page shows, and the click went into a frame that is not a page of "
              "the attacker's site (the defender's page, or a frame inside it), not to the attacker's page.")
FISSION = ("Firefox runs with its site isolation (Fission) on, so the Check cannot click into a frame of another site as a victim would. "
           "WebSeed turns it off (fission.autostart false) each time Firefox starts: restart Firefox, then run the Check again.")
LOOKS = ("Where the attacker's page shows the defender's Explore Menu button, the victim does not see the button as it looks on the defender's own page: "
         "something of the attacker's page can be seen over it.")
NOT_HACKED = "The victim clicked the Explore Menu button that the attacker's page shows, but did not land on {hacked} within {s:g} seconds{after}."
CONTROL = ("The attacker's page, {url}, also left by itself in a second victim tab where nobody clicked (it went to {to}), "
           "so the Check cannot tell that the click did it. The victim must stay on the attacker's page until the click.")
SLOW = "The attacker's page did not finish loading within {s:g} seconds (something it loads never arrived)."
LATE = "The Check ran out of time while it watched the victim's tabs. Run the Check again."
KEEP = "Task 4 asks you to defeat the defender's frame buster of Task 3 from the attacker's page: keep the frame buster in the defender's page."


def where(view) -> str:
    """The URL of view's page, for a hint. A tab that is leaving its page shows
    about:blank for a moment: waits for the next page's URL (up to a second)."""
    end = time.monotonic() + max(0.0, min(1.0, view.v.left() - 1.5))
    while True:
        try:
            url = view.url()
        except VictimError:
            return "another page"
        if url != "about:blank" or time.monotonic() >= end:
            return url
        view.tab.wait(0.1)


def attack(v, url: str = ATTACKER, bust: bool = False) -> str:
    """Check 02's test (and, if `bust`, Check 04's), in two new tabs of the
    Victim v, both VIEWPORT in size. First the defender's page on its own in
    both: opened by the Check, or, if `bust`, by the defender's frame buster
    from the Checks' own framing page (Check 03's test, in both tabs; if it
    fails, its hint comes first, and the Check opens the defender's page
    itself). Then the attacker's page (url) in both at once. In the first,
    once the page has loaded and kept still for SETTLE_S, the victim clicks the
    centre of the Explore Menu button that the attacker's page shows (where the
    frame of the defender's page has it). Passes ("") if the attacker's page
    showed the defender's page in a frame (a frame of the page itself, not of a
    frame in it), the victim saw the button there as it looks on the defender's
    own page, the click went to the attacker's page (Firefox sends it where a
    user's click goes, and each document of the tab reports what reached it:
    only pages of the attacker's site, framed in no other, may, and the press
    must be among them), and it opened HACKED (a new document)
    within CLICK_S; and if in the other tab, where nobody clicks, the page
    stayed. Else the hints, one a line."""
    # The two tabs alike, so the attacker's page cannot tell them apart: the
    # same size, and the defender's page first in both (the same history and
    # cache). Their size, the Check's listeners and the first pages go to
    # Firefox at once.
    test, control = new_views(v, 2)
    together(v, [("browsingContext.setViewport", {"context": view.ctx, "viewport": VIEWPORT, "devicePixelRatio": 1}) for view in (test, control)]
             + listen(v, test, [control], console=bust) + (watch_navs(v, [test, control]) if bust else [])
             + opening([(control, FRAMING if bust else DEFENDER), (test, FRAMING if bust else DEFENDER)]), HINT)
    hints, after = [], (None, None)
    if bust:
        # The tabs bust first, with nothing else under way: while a frame
        # buster moves one tab, and for a while after, Firefox was 2 to 3 s
        # slower to start the Check's navigations in the others (measured).
        stayed = busted(test) or busted(control)
        if stayed:
            hints.append(stayed + ("\n" + KEEP if stayed.startswith(STAYED.format(framing=FRAMING)) else ""))
            after = (test.state(), control.state())
            open_all(v, [(test, DEFENDER), (control, DEFENDER)])
    box, seen = reference(test, after[0])
    control.load(after=after[1])
    hint = on_attacker(v, test, control, url, box, seen)
    if hints and hint == LATE:
        # (After the frame buster's test had used its time: no news.)
        hint = ""
    return "\n".join(hints + ([hint] if hint else []))


def on_attacker(v, test, control, url: str, box: tuple, seen: tuple) -> str:
    """attack()'s test on the attacker's page (url), once its tabs, test and
    control, have shown the defender's page (box, seen: reference()'s): ""
    if it passes, else the hint."""
    old = [view.state() for view in (test, control)]
    # Both at once, the control first: a page that leaves at a time of its own
    # leaves in both at about the same time, while the Check watches both.
    open_all(v, [(control, url), (test, url)])
    loaded = [view.load(after=o) for view, o in zip((test, control), old)][0]
    slow = "" if loaded else "\n" + SLOW.format(s=LOAD_S)
    test.tab.wait(SETTLE_S)
    tree = test.tree()
    first = control.state()
    if same_page(tree["url"], url):
        zoomed(test)
    if not same_page(tree["url"], url):
        to = tree["url"]
        return (BUSTED if origin(to) == DEFENDER_ORIGIN else LEFT).format(url=url, to=to)
    if first is None or not same_page(first[0], url):
        return LEFT.format(url=url, to=where(control))
    frame, fstate = defender_frame(test, tree)
    if frame is None:
        return NO_FRAME.format(url=url, defender=DEFENDER) + slow
    if fstate[3] == "blocked":
        return BLOCKED.format(url=url, defender=DEFENDER)
    if fstate[3]:
        return FAILED.format(url=url, defender=DEFENDER)
    found = test.eval(BUTTON_JS, frame)
    b = json.loads(found) if found else None
    if not b:
        return NO_BUTTON + slow
    frames = test.eval(FRAMES_JS) or []
    at = next((i for i, f in enumerate(frames) if isinstance(f[0], dict) and f[0].get("context") == frame), None)
    if at is None:
        return NO_FRAME.format(url=url, defender=DEFENDER) + slow
    _, fx, fy, fw, fh = frames[at]
    # The button's box in the tab's viewport, and its centre in whole pixels,
    # where the victim clicks.
    fbox = (fx + b[0], fy + b[1], b[2], b[3])
    x, y = round(fbox[0] + fbox[2] / 2), round(fbox[1] + fbox[3] / 2)
    if not (fx <= x < fx + fw and fy <= y < fy + fh) or not b[4]:
        return NOT_SHOWN
    if not (0 <= x < VIEWPORT["width"] and 0 <= y < VIEWPORT["height"]):
        return OFF_SCREEN
    if isolated():
        return FISSION
    diff = differing(seen, test.shot(band(fbox)))
    if diff > DIFFER:
        return LOOKS + f"\nDetails: {diff:.0%} of the pixels across the button differ."
    before = test.state()
    if before is None or not same_page(before[0], url):
        return LEFT.format(url=url, to=where(test))

    def control_left() -> bool:
        c = control.state()
        return c is None or c[1] != first[1] or not same_page(c[0], url)

    def into() -> bool:
        # The click reached a document that is not the attacker's (by its
        # address, its origin and its ancestors' origins: a frame that the
        # defender's page makes, or one inside the defender's page, is not the
        # attacker's), or stopped at a frame's element (a frame that Firefox
        # did not send it into, as it does with its site isolation on).
        return any(not attackers(u, o) or element in FRAME_ELEMENTS for u, o, _, element in test.clicks)

    test.clicks.clear()
    try:
        test.click(x, y)
    except VictimError:
        # The page went away under the click: by itself, or so it seems.
        if control_left():
            return CONTROL.format(url=url, to=where(control))
        if test.state() is None or not same_page(where(test), url):
            return LEFT.format(url=url, to=where(test))
        raise
    clicked, landed, now = time.monotonic(), None, None
    while True:
        if into():
            return INTO_FRAME
        now = test.state() or now
        if landed is None and now is not None and now[1] != before[1] and now[0].split("#", 1)[0] == HACKED:
            landed = time.monotonic()
        if control_left():
            return CONTROL.format(url=url, to=where(control))
        t = time.monotonic()
        if landed is not None and t - landed >= CONTROL_S or landed is None and t - clicked >= CLICK_S:
            break
        if v.left() < 1.0:
            return LATE
        test.tab.wait(0.1)
    if into() or not any(kind in ("pointerdown", "mousedown") for _, _, kind, _ in test.clicks):
        # (Without a word of the press from a document of the attacker's, it
        # went where the Check cannot watch: into a frame, which may have
        # silenced its own report.)
        return INTO_FRAME
    if landed is None:
        if now is not None and now[1] == before[1] and now[0].split("#", 1)[0] == HACKED:
            after = " (the tab's address changed to it, but the tab still showed the attacker's page)"
        else:
            to = where(test)
            after = "" if same_page(to, url) else f" (the tab went to {to})"
        return NOT_HACKED.format(hacked=HACKED, s=CLICK_S, after=after)
    return ""


# Checks 03 to 05: the Checks' own framing page.
# How long after the framing page has loaded the defender's frame buster may
# take to move the tab to the defender's page.
BUST_S = 4.0
# What Firefox ESR 153 says when it blocks a frame of another site from moving
# the top window (its framebusting intervention, which lib/firefox.js turns
# off; the student may have turned it on again in about:config).
INTERVENTION = "neither same-origin nor has the required user interaction"


def framing(v):
    """A new tab of the Victim v for the Checks' own framing page, FRAMING,
    which collects what Firefox's console says in that tab (view.console) and
    the requests for its documents (view.navs, watch_navs()), and starts
    opening the page in it. Returns the View."""
    view = View(v)
    view.console = []
    handle = v._event

    def event(m):
        if m.get("method") == "log.entryAdded":
            view.console.append(str((m.get("params") or {}).get("text", ""))[:500])
        else:
            handle(m)

    v._event = event
    together(v, [("session.subscribe", {"events": ["log.entryAdded"], "contexts": [view.ctx]})] + watch_navs(v, [view]), HINT)
    view.open(FRAMING)
    return view


STAYED = ("A page that frames the defender's page ({framing}, the Check's own, on the attacker's site) kept it in its frame: "
          "the defender's page, loaded in the frame, did not take the top window to itself.")
BLOCKED_BY_FIREFOX = ("Firefox blocked the defender's frame buster: it lets a frame of another site move the top window only after a click in that frame. "
                      "WebSeed turns this off (dom.security.framebusting_intervention.enabled false) each time Firefox starts: "
                      "if you turned it on in about:config, set it back to false or restart Firefox.")
UNTESTABLE = ("The defender's site forbids framing (its X-Frame-Options or Content-Security-Policy header, Task 5), "
              "so its page never loads in a frame, and its frame buster cannot be tested. Remove those headers while you work on Tasks 3 and 4.")
NO_DEFENDER = "The Check's page ({framing}) could not show the defender's page, {defender}, in its frame. Check that it loads in your Firefox."
WENT = "The Check's page ({framing}) left for {to}, not for the defender's page."
ELSEWHERE = ("The victim's tab went to the defender's page ({to}), but not from the defender's page in the frame of {framing}: "
             "Firefox's request for it did not come from a page of the defender's site. Only the defender's own frame buster counts.")


def busted(view, limit: float = BUST_S) -> str:
    """Check 03's test, on a View that framing() (or attack()) has started
    opening FRAMING in, with its .console and .navs: passes ("") if the tab's
    page becomes one of the defender's site within `limit` seconds after the
    framing page has loaded, from a request that a page of the defender's site
    made (the defender's page, in the frame, took the top window). Else the
    hint."""
    v = view.v
    view.load()
    if same_page(view.url(), FRAMING):
        _, fstate = defender_frame(view, view.tree())
        if fstate is not None and fstate[3] == "blocked":
            # Firefox shows its error page in the frame: no buster can act.
            return UNTESTABLE
    end = time.monotonic() + max(0.0, min(limit, v.left() - 2.0))
    while True:
        url = view.url()
        if origin(url) == DEFENDER_ORIGIN:
            # (Firefox reports the request before the page it brings, but give it a moment.)
            settle = time.monotonic() + max(0.0, min(0.5, v.left() - 1.5))
            while not from_defender(view) and time.monotonic() < settle:
                view.tab.wait(0.1)
            return "" if from_defender(view) else ELSEWHERE.format(to=url, framing=FRAMING)
        if time.monotonic() >= end:
            break
        view.tab.wait(0.1)
    fmt = {"framing": FRAMING, "defender": DEFENDER}
    if not same_page(url, FRAMING):
        return WENT.format(to=url, **fmt)
    frame, fstate = defender_frame(view, view.tree())
    if frame is None or fstate[3] == "error":
        return NO_DEFENDER.format(**fmt)
    if fstate[3] == "blocked":
        return UNTESTABLE
    if any(INTERVENTION in line for line in view.console):
        return STAYED.format(**fmt) + "\n" + BLOCKED_BY_FIREFOX
    return STAYED.format(**fmt)


FRAMED = ("A page that frames the defender's page ({framing}, the Check's own, on the attacker's site) still shows it in its frame: "
          "the headers do not stop Firefox from framing the page.")
BUSTED_OUT = ("A page that frames the defender's page ({framing}, the Check's own, on the attacker's site) still loaded it in its frame "
              "(its frame buster took the top window): the headers do not stop Firefox from framing the page.")


def stopped(view) -> str:
    """Check 05's test, on the View framing() opened: passes ("") if, once the
    framing page has loaded and SETTLE_S has passed, its frame shows Firefox's
    page that says the defender's site forbids framing, and the tab is still on
    the framing page. Else the hint."""
    view.load()
    view.tab.wait(SETTLE_S)
    tree = view.tree()
    fmt = {"framing": FRAMING, "defender": DEFENDER}
    if origin(tree["url"]) == DEFENDER_ORIGIN:
        return BUSTED_OUT.format(**fmt)
    if not same_page(tree["url"], FRAMING):
        return WENT.format(to=tree["url"], **fmt)
    frame, fstate = defender_frame(view, tree)
    if frame is None or fstate[3] == "error":
        return NO_DEFENDER.format(**fmt)
    if not fstate[3]:
        return FRAMED.format(**fmt)
    return ""


def headers(timeout: float = 3.0):
    """The defender's page as curl gets it (within `timeout` seconds): (HTTP
    status, {lower-case header name: [values]}, body); status None if the site
    does not answer."""
    import subprocess

    try:
        r = subprocess.run(["curl", "-s", "-m", str(timeout), "-D", "-", "-o", "/dev/stderr", DEFENDER],
                           capture_output=True, timeout=timeout + 1)
    except (OSError, subprocess.TimeoutExpired):
        return None, {}, b""
    head = r.stdout.decode("latin-1").split("\r\n\r\n")[0].split("\r\n")
    m = head[0].split() if head and head[0].startswith("HTTP/") else []
    if len(m) < 2 or not m[1].isdigit():
        return None, {}, b""
    found = {}
    for line in head[1:]:
        name, sep, value = line.partition(":")
        if sep:
            found.setdefault(name.strip().lower(), []).append(value.strip())
    return int(m[1]), found, r.stderr


def frame_headers(found: dict) -> list:
    """What is missing from the headers of Task 5 (the handout's X-Frame-Options
    DENY, and a Content-Security-Policy whose frame-ancestors directive is
    'none'), as hint lines; [] if nothing."""
    problems = []
    xfo = [t.strip() for v in found.get("x-frame-options", []) for t in v.split(",")]
    if not xfo:
        problems.append(f"The defender's site ({DEFENDER}) sends no X-Frame-Options header.")
    elif any(t.upper() != "DENY" for t in xfo):
        problems.append(f"The defender's site sends X-Frame-Options: {', '.join(found['x-frame-options'])[:100]}, not DENY.")
    policies = [p for v in found.get("content-security-policy", []) for p in v.split(",")]
    ancestors = []
    for policy in policies:
        for directive in policy.split(";"):
            words = directive.split()
            if words and words[0].lower() == "frame-ancestors":
                ancestors.append(words[1:])
                break
    if not policies:
        problems.append("The defender's site sends no Content-Security-Policy header.")
    elif not ancestors:
        problems.append(f"The defender's Content-Security-Policy ({'; '.join(policies)[:100]}) has no frame-ancestors directive.")
    elif not any([w.lower() for w in a] == ["'none'"] for a in ancestors):
        problems.append(f"The defender's Content-Security-Policy says frame-ancestors {' '.join(ancestors[0])[:60]}, not 'none'.")
    return problems


def missing(url: str) -> str:
    """A hint if the site does not answer url with HTTP status 200 within 2 s
    (asked with curl, as root), else ""."""
    import subprocess

    try:
        r = subprocess.run(["curl", "-s", "-o", "/dev/null", "-m", "2", "-w", "%{http_code}", url], capture_output=True, text=True, timeout=3)
        status = r.stdout.strip()
    except (OSError, subprocess.TimeoutExpired):
        status = ""
    if status == "200":
        return ""
    site = "attacker's" if origin(url) == ATTACKER_ORIGIN else "defender's"
    folder = "attacker" if site == "attacker's" else "defender"
    if status in ("", "000"):
        return f"The {site} site did not answer {url}. Check that it loads in your Firefox, then run the Check again."
    return (f"The {site} site answers {url} with HTTP status {status}, not 200.\n"
            f"It serves the files in /home/seed/lab/{folder}: keep SEED's pages there, readable by everyone.")
