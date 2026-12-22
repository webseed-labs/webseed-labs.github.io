"""Check 03 of the DNS Rebinding lab (as root, in the lab machine), in two
phases: the attack needs a victim on the attacker's page for longer than a
Check may run.

    import sys; sys.path.insert(0, "/opt/seed/lab/lib")
    import rebinding   # first, so that the Check's time counts from here
    sys.exit(rebinding.check())

A first run starts a detached visit (`python3 rebinding.py visit ID`). Once it
holds the victim lock, the visit sets the IoT device's temperature back to
SEED's default (20), marks the IoT server's request log (only entries after
the mark count), and flushes local-dns's cache; then a victim tab in the
student's Firefox (victim.py) opens http://www.attacker32.com/ and stays there
until the attack has worked, or for the rest of VISIT_S seconds. The next run
of the Check reports how the visit went (a result is reported once, within
FRESH_S); the run after that starts a new visit.

The visit passes when all of these hold, so that only a real DNS rebinding of
the victim's own visit passes, not a request made some other way:
- the victim's tab opened the attacker's page: its first document came from
  the attacker's web server (not the IoT server, whose replies carry a log id),
  with status 200, and the tab opened no other page afterwards (the student's
  Firefox window shows the victim's tab: a page opened there by hand does not
  count), and no page of the IoT server was loaded in it (in a frame, say);
- after the page had loaded, the victim's tab (the page or one of its frames)
  read /password through www.attacker32.com from the IoT server, then sent a
  POST /temperature there and got the IoT server's reply to it: the reply
  carries the id of the IoT log entry (webseed_iot.py), which the victim's tab
  gets only for its own request (the times match, and the request took at most
  a few seconds);
- that log entry says the request asked for 88 and was accepted, came with
  Host www.attacker32.com, and came from the Firefox the victim uses (the
  process that owns the client's end of the connection). A web page cannot
  choose the Host header of its requests, though Firefox's devtools and
  privileged code can, hence the conditions above and below;
- and local-dns (10.9.0.53) answered lookups of www.attacker32.com from this
  machine first with the attacker's address (10.9.0.180), then with the IoT
  device's (192.168.60.80), both during the visit and before that request (the
  visit watches DNS replies on seednet): the name's address changed in DNS
  while the victim was on the page, not by a setting of Firefox's.
The victim's tab is a new user context with no proxy, whatever Firefox's own
proxy settings say.
"""
import json
import os
import re
import secrets
import socket
import struct
import subprocess
import sys
import threading
import time

START = time.monotonic()
sys.path.insert(0, "/usr/local/lib/seed")
import victim  # noqa: E402
from victim import Tab, Victim, VictimError  # noqa: E402

# A Check's whole time (spec 10's 25 s, less a margin for Python's start); the page stops a Check at 30 s.
BUDGET = 24.5
# The detached visit's whole time, from its Victim to the end of its cleanup.
VISIT_S = 60.0
# A visit's result is reported by the next run of the Check within this time.
FRESH_S = 600.0
STATE_DIR = "/var/lib/seed/dns-rebinding"
STATE = STATE_DIR + "/visit.json"
LOCK = STATE_DIR + "/check.lock"
VISIT_LOG = "/var/log/seed/dns-rebinding-visit.log"
IOT_LOG = "/var/log/seed/iot-requests.log"
# The IoT log's size from which a visit empties it first (a page left open on the IoT device writes a line a second).
LOG_MAX = 1 << 20
HEADER = "x-webseed-request"
ATTACKER_HOST = "www.attacker32.com"
URL = "http://www.attacker32.com/"
IOT_ADDR = "192.168.60.80"
ATTACKER_ADDR = "10.9.0.180"
DNS_ADDR = "10.9.0.53"
USER_ADDR = "10.9.0.1"
FIREFOX = "/usr/lib/firefox-esr/firefox-esr"
TEMPERATURE = 88
# The victim's request and the IoT server's log entry for it: how far apart their times may be, and
# how long the request may take (the IoT server answers in well under a second).
SLACK_S = 1.0
REQUEST_S = 3.0

VISITING = "The victim is visiting the attacker's page. Run this Check again in about a minute."
NO_IOT = "The IoT server is not running. Run: sudo bash /opt/seed/lab/setup.sh"
NO_IOT_ANSWER = "The IoT server does not answer. Run: sudo bash /opt/seed/lab/setup.sh"
NO_DNS = "The local DNS server (local-dns) does not answer rndc. Run: sudo bash /opt/seed/lab/setup.sh"
BUSY_CHECK = "This Check is already starting a visit. Run it again in a few seconds."
WATCH_DNS = "In the seed@VM tab, dig www.attacker32.com shows what the local DNS server answers at any moment."


def deadline(reserve: float = 0.0) -> float:
    """What is left of BUDGET since the Check started, less `reserve`."""
    return max(0.0, BUDGET - reserve - (time.monotonic() - START))


def boot_id() -> str:
    with open("/proc/sys/kernel/random/boot_id") as f:
        return f.read().strip()


# --- state of the visit ---------------------------------------------------------------------------

def load_state():
    try:
        with open(STATE) as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def save_state(st) -> None:
    os.makedirs(STATE_DIR, mode=0o700, exist_ok=True)
    os.chmod(STATE_DIR, 0o700)
    tmp = STATE + ".new"
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        json.dump(st, f)
    os.replace(tmp, STATE)


def visit_alive(st) -> bool:
    """True while the visit that st describes still runs (this boot, its own process)."""
    if not st or st.get("boot") != boot_id():
        return False
    try:
        with open(f"/proc/{int(st.get('pid', 0))}/cmdline", "rb") as f:
            args = f.read().split(b"\0")
    except (OSError, ValueError):
        return False
    return b"visit" in args and st["id"].encode() in args


# --- the lab's servers ----------------------------------------------------------------------------

def _run(cmd, timeout):
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=max(0.1, timeout))
    except subprocess.TimeoutExpired:
        return None


def iot_reset(mark: str, timeout: float) -> bool:
    """The IoT device's temperature back to SEED's default, with a mark in its log (webseed_iot.py)."""
    r = _run(["ip", "netns", "exec", "iot", "curl", "-s", "-m", "%.1f" % max(0.1, min(3.0, timeout)), "-X", "POST",
              f"http://127.0.0.1/webseed/reset?mark={mark}"], min(4.0, timeout))
    return r is not None and r.returncode == 0 and r.stdout == "reset\n"


def dns_flush(timeout: float) -> bool:
    """local-dns's cache emptied (rndc flush, as the handout does)."""
    r = _run(["ip", "netns", "exec", "local-dns", "rndc", "-k", "/srv/local-dns/rndc.key", "-s", "127.0.0.1", "-p", "953", "flush"],
             min(5.0, timeout))
    return r is not None and r.returncode == 0


def iot_entries(offset: int):
    """The IoT server's log entries from byte offset on (dicts; lines that do not parse are skipped)."""
    out = []
    try:
        with open(IOT_LOG, "rb") as f:
            f.seek(offset)
            for line in f:
                try:
                    out.append(json.loads(line))
                except ValueError:
                    pass
    except OSError:
        pass
    return out


def host_name(host: str) -> str:
    """The name in a Host header, lower case, without a port."""
    h = (host or "").strip().lower()
    if h.count(":") == 1:
        h = h.split(":", 1)[0]
    return h.rstrip(".")


# --- DNS replies on seednet -----------------------------------------------------------------------

def _name(msg: bytes, i: int):
    """A domain name at msg[i:] (with compression): (name, offset after it)."""
    labels, end, jumps = [], None, 0
    while True:
        if i >= len(msg):
            raise ValueError("name runs past the message")
        n = msg[i]
        if n == 0:
            i += 1
            break
        if n & 0xC0 == 0xC0:
            if i + 1 >= len(msg) or jumps > 20:
                raise ValueError("bad pointer")
            if end is None:
                end = i + 2
            i = ((n & 0x3F) << 8) | msg[i + 1]
            jumps += 1
            continue
        if n & 0xC0 or i + 1 + n > len(msg):
            raise ValueError("bad label")
        labels.append(msg[i + 1 : i + 1 + n].decode("latin-1"))
        i += 1 + n
    return ".".join(labels).lower(), (end if end is not None else i)


def dns_answer(msg: bytes):
    """A DNS reply's question name and the addresses of its A records: (name, [addr, ...]), or None."""
    try:
        if len(msg) < 12:
            return None
        flags, qd, an = struct.unpack("!HHH", msg[2:8])
        if not flags & 0x8000 or qd != 1:
            return None
        qname, i = _name(msg, 12)
        i += 4
        addrs = []
        for _ in range(an):
            _, i = _name(msg, i)
            rtype, rclass, _ttl, rdlen = struct.unpack("!HHIH", msg[i : i + 10])
            i += 10
            if rtype == 1 and rclass == 1 and rdlen == 4 and i + 4 <= len(msg):
                addrs.append(socket.inet_ntoa(msg[i : i + 4]))
            i += rdlen
        return qname, addrs
    except (ValueError, struct.error):
        return None


class DnsWatch(threading.Thread):
    """Records each DNS reply that local-dns sends to this machine on seednet:
    answers, a list of (time, question name, [A addresses])."""

    def __init__(self):
        super().__init__(daemon=True)
        self.answers = []
        self._stop = threading.Event()
        self.sock = socket.socket(socket.AF_PACKET, socket.SOCK_DGRAM, socket.htons(0x0800))
        self.sock.bind(("seednet", 0))
        self.sock.settimeout(0.2)
        self._src, self._dst = socket.inet_aton(DNS_ADDR), socket.inet_aton(USER_ADDR)

    def run(self):
        while not self._stop.is_set():
            try:
                pkt = self.sock.recv(65535)
            except socket.timeout:
                continue
            except OSError:
                break
            t = time.time()
            if len(pkt) < 28 or pkt[9] != 17 or pkt[12:16] != self._src or pkt[16:20] != self._dst:
                continue
            ihl = (pkt[0] & 15) * 4
            if len(pkt) < ihl + 8 or struct.unpack("!H", pkt[ihl : ihl + 2])[0] != 53:
                continue
            a = dns_answer(pkt[ihl + 8 :])
            if a:
                self.answers.append((t, a[0], a[1]))

    def stop(self):
        self._stop.set()
        self.join(1)
        self.sock.close()


# --- the visit ------------------------------------------------------------------------------------

class Watch:
    """The victim tab's requests and navigations, from Firefox's events (BiDi), for the tab and its
    frames (top_of: a browsing context's top-level context, victim.Victim._top_of)."""

    def __init__(self, ctx, top_of=None):
        self.ctx = ctx
        self.top_of = top_of or (lambda c: c)
        self.reset()

    def reset(self):
        # request id -> {"method", "url", "sent", "done", "status", "rid", "error", "nav", "top"}
        self.reqs = {}
        self.order = []
        # navigations started in the tab or its frames: {"t", "top", "nav", "url"}
        self.navs = []

    def event(self, m):
        method = m.get("method", "")
        p = m.get("params") or {}
        c = p.get("context")
        if c is None or self.top_of(c) != self.ctx:
            return
        top = c == self.ctx
        t = p.get("timestamp", 0) / 1000.0
        if method == "browsingContext.navigationStarted":
            self.navs.append({"t": t, "top": top, "nav": p.get("navigation"), "url": p.get("url")})
            return
        if not method.startswith("network."):
            return
        r = p.get("request") or {}
        rid = r.get("request")
        if rid is None:
            return
        q = self.reqs.get(rid)
        if q is None:
            q = self.reqs[rid] = {"method": r.get("method"), "url": r.get("url"), "sent": t, "done": None, "status": None,
                                  "rid": None, "error": None, "nav": p.get("navigation"), "top": top}
            self.order.append(rid)
        if method == "network.beforeRequestSent":
            q["sent"] = t  # a redirect is a new beforeRequestSent of the same request
            q["url"] = r.get("url") or q["url"]
        elif method == "network.responseCompleted":
            resp = p.get("response") or {}
            q["done"], q["status"] = t, resp.get("status")
            q["url"] = resp.get("url") or q["url"]
            for h in resp.get("headers") or []:
                if h.get("name", "").lower() == HEADER:
                    q["rid"] = (h.get("value") or {}).get("value")
        elif method == "network.fetchError":
            q["done"], q["error"] = t, p.get("errorText") or "failed"

    def all(self):
        return [self.reqs[r] for r in self.order]


def _path(url: str) -> str:
    rest = url.split("://", 1)[-1]
    return "/" + rest.split("/", 1)[1].split("?", 1)[0].split("#", 1)[0] if "/" in rest else "/"


def _host(url: str) -> str:
    h = url.split("://", 1)[-1].split("/", 1)[0].split("?", 1)[0].split("#", 1)[0].lower()
    return h[:-3] if h.endswith(":80") else h


def _int(v):
    try:
        return int(v)
    except (TypeError, ValueError):
        return None


def from_firefox(entry, ff_pid) -> bool:
    """True if the IoT log entry's client was the Firefox the victim uses (pid ff_pid) or one of its processes."""
    o = entry.get("owner") or {}
    return o.get("exe") == FIREFOX and any(p == ff_pid for p, _ in o.get("chain") or [])


def set_88(e) -> bool:
    """True if the IoT log entry is a POST /temperature for www.attacker32.com that asked for 88 and was accepted."""
    return (e.get("method") == "POST" and e.get("path") == "/temperature" and e.get("status") == 200
            and _int(e.get("value")) == TEMPERATURE and host_name(e.get("host")) == ATTACKER_HOST)


ATTACKER_DOWN = ("The victim could not open {url} (Firefox: {error}): the attacker's web server (10.9.0.180) does not answer.\n"
                 "Run: sudo bash /opt/seed/lab/setup.sh   (it starts the server again; its output is in /var/log/seed/attacker-www.log)")
THERMOSTAT = (f"When the victim opened {URL}, it got the IoT device's thermostat page, not the attacker's page: "
              "www.attacker32.com already led to the IoT device (192.168.60.80). The victim must first get the attacker's page.")
PASS = "During the victim's visit, its page set the IoT device's temperature to 88 through www.attacker32.com."
STOLEN = "The victim's tab got a reply from the IoT device that was not for its own request."
EARLY = "The victim's tab sent its temperature request before the attacker's page had loaded: only the attacker's page's own requests count."
LEFT = ("The victim's tab left the attacker's page (it opened {url}) before it set the temperature: only the attacker's page that "
        "the victim opened counts. Leave the victim's tab alone while it visits.")
IOT_PAGE = ("A page of the IoT device ({url}) was loaded in the victim's tab before the temperature was set: only the attacker's "
            "page's own requests count. Leave the victim's tab alone while it visits.")
NO_PASSWORD = ("The victim's page set the IoT device's temperature to 88 through www.attacker32.com without first reading the IoT "
               "device's password through www.attacker32.com: the password it sent did not come from the IoT device.")
NO_IOT_DNS = ("The victim's page set the IoT device's temperature to 88, but the local DNS server (10.9.0.53) never answered "
              "www.attacker32.com with the IoT device's address (192.168.60.80) during the visit: Firefox found that address "
              "some other way (a setting of Firefox's, or /etc/hosts).\n" + WATCH_DNS)
NO_ATTACKER_DNS = ("The victim's page set the IoT device's temperature to 88, but during the visit the local DNS server (10.9.0.53) "
                   "did not answer www.attacker32.com with the attacker's address (10.9.0.180) before it answered with the IoT "
                   "device's: Firefox found the attacker's page some other way (a setting of Firefox's, or /etc/hosts).\n" + WATCH_DNS)


def page_problem(reqs, server_up=None):
    """What is wrong with the victim's first page (the hint), or None if it is the attacker's page, or
    "" while it has not loaded yet."""
    page = next((q for q in reqs if q.get("top") and q.get("nav")), None)
    if page is None or (page["status"] is None and page["error"] is None):
        return ""
    if page["error"]:
        if server_up is False:
            return ATTACKER_DOWN.format(url=URL, error=page["error"])
        return f"The victim could not open {URL} (Firefox: {page['error']}). Is www.attacker32.com found by the local DNS server?\n" + WATCH_DNS
    if page["rid"]:
        return THERMOSTAT
    if page["status"] != 200:
        return f"When the victim opened {URL}, the attacker's server answered {page['status']}, not the attacker's page."
    if _host(page["url"] or "") != ATTACKER_HOST or _path(page["url"]) != "/":
        return f"When the victim opened {URL}, it ended up at {page['url']}, not the attacker's page."
    return None


def left_at(reqs, navs):
    """When the victim's tab started to leave its first page (a later top-level navigation), and where to; or (None, None)."""
    page = next((q for q in reqs if q.get("top") and q.get("nav")), None)
    if page is None:
        return None, None
    later = sorted((n["t"], n["url"]) for n in navs if n["top"] and n["nav"] != page["nav"] and n["t"] >= page["sent"])
    return later[0] if later else (None, None)


def evaluate(reqs, entries, answers, ff_pid, started, *, navs=(), server_up=None):
    """(passed, hint) for a visit: the victim tab's requests (Watch.all()), the IoT log entries since the
    visit's mark, the DNS replies seen, the victim's Firefox, the visit's start (time.time()), the tab's
    navigations (Watch.navs), and whether the attacker's web server answers (None: not asked)."""
    problem = page_problem(reqs, server_up)
    if problem == "":
        return False, f"The victim's browser did not load {URL}. Run the Check again."
    if problem:
        return False, problem
    page = next(q for q in reqs if q.get("top") and q.get("nav"))
    by_id = {e.get("id"): e for e in entries if e.get("id")}
    gone, gone_to = left_at(reqs, navs)
    iot_pages = [q for q in reqs if q.get("nav") and q["rid"] and q is not page]
    reached = [q for q in reqs if q["rid"] and _host(q["url"] or "") == ATTACKER_HOST]
    reads = [q for q in reached if q["method"] == "GET" and _path(q["url"]) == "/password" and q["status"] == 200 and q["done"] is not None]
    posts = [q for q in reached if q["method"] == "POST" and _path(q["url"]) == "/temperature"]
    att = sorted(t for t, name, addrs in answers if name == ATTACKER_HOST and ATTACKER_ADDR in addrs and IOT_ADDR not in addrs and t >= started)
    iot = sorted(t for t, name, addrs in answers if name == ATTACKER_HOST and IOT_ADDR in addrs and t >= started)
    best = (-1, None)
    for q in posts:
        e = by_id.get(q["rid"])
        if not e or not set_88(e):
            continue
        # The furthest any request got decides the hint: the steps below are in that order.
        if q["done"] is None or not (q["sent"] - SLACK_S <= e["t"] <= q["done"] + SLACK_S) or q["done"] - q["sent"] > REQUEST_S \
                or not from_firefox(e, ff_pid):
            why = (0, STOLEN)
        elif page["done"] is None or q["sent"] < page["done"]:
            why = (1, EARLY)
        elif gone is not None and gone <= q["sent"]:
            why = (2, LEFT.format(url=gone_to))
        elif any(d["sent"] <= q["sent"] for d in iot_pages):
            why = (3, IOT_PAGE.format(url=next(d["url"] for d in iot_pages if d["sent"] <= q["sent"])))
        elif not any(r["done"] <= q["sent"] for r in reads):
            why = (4, NO_PASSWORD)
        elif not any(t <= e["t"] + 0.5 for t in iot):
            why = (5, NO_IOT_DNS)
        elif not att or not any(att[0] < t <= e["t"] + 0.5 for t in iot):
            why = (6, NO_ATTACKER_DNS)
        else:
            return True, PASS
        best = max(best, why, key=lambda w: w[0])
    if best[1]:
        return False, best[1]
    # No request set 88 as it must: say what went wrong, most useful first.
    lines = []
    if gone is not None:
        lines.append(LEFT.format(url=gone_to))
    elif posts:
        st = sorted({str(by_id.get(q["rid"], {}).get("status", q["status"])) for q in posts})
        lines.append("The victim's page reached the IoT device through www.attacker32.com, but did not set its temperature to 88 "
                     f"(the IoT device answered {', '.join(st)} to its POST /temperature).")
    elif reached:
        lines.append("The victim's page reached the IoT device through www.attacker32.com, but never sent it a POST /temperature.")
    else:
        lines.append(f"The victim stayed on the attacker's page for the whole visit ({VISIT_S:g} s), but none of its requests to "
                     "www.attacker32.com reached the IoT device: they all went to the attacker's server (10.9.0.180).")
        lines.append(WATCH_DNS)
    for e in entries:
        if set_88(e) and not from_firefox(e, ff_pid):
            o = e.get("owner") or {}
            who = (f"from {os.path.basename(o.get('exe', '')) or 'a program'} (pid {o.get('pid')}), not from the victim's browser"
                   if o.get("pid") else "not from the victim's browser (the Check could not tell which program sent it)")
            lines.append(f"The IoT device's temperature was set to 88 through a request for www.attacker32.com, but {who}.")
            break
    return False, "\n".join(lines)


def attacker_up() -> bool:
    """True if the attacker's web server accepts a connection (asked by address, from this machine)."""
    try:
        socket.create_connection((ATTACKER_ADDR, 80), timeout=1).close()
        return True
    except OSError:
        return False


def direct_tab(v: Victim) -> Tab:
    """victim.Victim.tab(), with no proxy for the tab's user context, whatever Firefox's own settings say."""
    hint = "The victim's browser could not open a tab. Run the Check again."
    uc = v._call("browser.createUserContext", {"proxy": {"proxyType": "direct"}}, hint)["userContext"]
    v._contexts.append(uc)
    ctx = v._call("browsingContext.create", {"type": "tab", "userContext": uc, "background": True}, hint)["context"]
    v._uc_of[ctx] = uc
    v._top_of[ctx] = ctx
    t = Tab(v, ctx, uc)
    v._tabs[uc] = t
    return t


def open_page(v: Victim, tab: Tab, w: Watch) -> None:
    """Opens URL in the victim's tab. A page that fails (the server down, the name unknown) is no error here:
    Firefox answers such a navigation with an error at once, which is recorded as the page's own, unless
    the tab's network events already have it."""
    m = v._command("browsingContext.navigate", {"context": tab._ctx, "url": URL, "wait": "none"})
    if m.get("type") != "error":
        return
    tab.wait(0.3)
    if not any(q["top"] and q["nav"] for q in w.all()):
        text = f"{m.get('error')}: {m.get('message')}"
        found = re.search(r"NS_ERROR_[A-Z_]+", text)
        now = time.time()
        w.reqs["navigate"] = {"method": "GET", "url": URL, "sent": now, "done": now, "status": None, "rid": None,
                              "error": found.group(0) if found else text, "nav": "navigate", "top": True}
        w.order.append("navigate")


def visit(vid: str) -> None:
    """The detached visit: python3 rebinding.py visit ID, started by check()."""
    st = load_state()
    if not st or st.get("id") != vid or st.get("state") != "starting":
        return
    # The visit alone writes the state from now on, until it is done (check() only reads it meanwhile).
    st.update(pid=os.getpid())
    save_state(st)
    passed, hint, dns = False, None, None
    try:
        dns = DnsWatch()
        dns.start()
    except OSError as e:
        st.update(state="done", passed=False, ended=time.time(), hint=f"The Check could not watch the local DNS server's replies. Run the Check again.\nDetails: {e}")
        save_state(st)
        return
    try:
        with Victim(deadline=VISIT_S) as v:
            ff = victim.ready_pid()
            # What the visit reads is reset now, under the victim lock: the IoT device's temperature (with a
            # mark in its log: only what comes after counts) and local-dns's cache.
            # The log is the Check's alone: emptied once it has grown large (the IoT server appends to it).
            if os.path.exists(IOT_LOG) and os.path.getsize(IOT_LOG) > LOG_MAX:
                os.truncate(IOT_LOG, 0)
            offset = os.path.getsize(IOT_LOG) if os.path.exists(IOT_LOG) else 0
            if not iot_reset(vid, v.left()):
                raise VictimError(NO_IOT_ANSWER)
            if not dns_flush(v.left()):
                raise VictimError(NO_DNS)
            started = time.time()
            tab = direct_tab(v)
            # The tab's frames too: victim.py maps each frame to its tab (its contextCreated comes first).
            w = Watch(tab._ctx, top_of=v._top_of.get)
            seen = v._event

            def on_event(m):
                seen(m)
                w.event(m)

            v._event = on_event
            v._call("session.subscribe", {"events": ["network.beforeRequestSent", "network.responseCompleted", "network.fetchError",
                                                     "browsingContext.navigationStarted"],
                                          "contexts": [tab._ctx]}, "The victim's browser did not let the Check watch its tab. Run the Check again.")
            open_page(v, tab, w)
            st.update(state="visiting", ends=time.time() + v.left() + 3)
            save_state(st)
            retried, server_up = False, None
            while v.left() > 0:
                tab.wait(0.5)
                reqs = w.all()
                page = next((q for q in reqs if q["top"] and q["nav"]), None)
                if page and page["error"]:
                    if not retried and time.time() - started < 10:
                        # A first lookup can fail at once (local-dns's fixed source port): open the page again.
                        retried = True
                        w.reset()
                        tab.wait(1)
                        open_page(v, tab, w)
                        continue
                    if server_up is None:
                        server_up = attacker_up()
                passed, hint = evaluate(reqs, iot_entries(offset), list(dns.answers), ff, started, navs=list(w.navs), server_up=server_up)
                # Done once it has passed, or once it cannot pass any more: the victim's first page is not
                # the attacker's, or the tab has left it.
                if passed or page_problem(reqs, server_up) or left_at(reqs, w.navs)[0] is not None:
                    break
    except VictimError as e:
        passed, hint = False, str(e)
    except Exception as e:  # the result must be written whatever happens
        passed, hint = False, f"The Check's visit failed. Run the Check again.\nDetails: {type(e).__name__}: {e}"
    finally:
        dns.stop()
    st.update(state="done", passed=passed, hint=hint or "The visit ended without a result. Run the Check again.", ended=time.time())
    save_state(st)


# --- the Check ------------------------------------------------------------------------------------

def _start(st_old) -> int:
    """Phase 1: starts the visit (which resets what it reads), and says so."""
    if not victim.firefox_running():
        print(victim.NOT_RUNNING)
        return 1
    if victim.ready_pid() is None:
        print(victim._starting())
        return 1
    try:
        with open("/run/seed/iot.pid") as f:
            os.kill(int(f.read()), 0)
    except (OSError, ValueError):
        print(NO_IOT)
        return 1
    vid = secrets.token_hex(8)
    st = {"id": vid, "boot": boot_id(), "state": "starting", "created": time.time(), "reported": False}
    save_state(st)
    # From here the visit writes the state (its pid first); this run only reads it, until it is done.
    with open(VISIT_LOG, "ab") as log:
        os.chmod(VISIT_LOG, 0o600)
        p = subprocess.Popen([sys.executable, "-I", os.path.abspath(__file__), "visit", vid], stdin=subprocess.DEVNULL, stdout=log,
                             stderr=log, start_new_session=True, close_fds=True)
    # Wait until the visit has opened the page (or could not), within the Check's time.
    while deadline(0.5) > 0:
        exited = p.poll() is not None
        now = load_state() or {}
        if now.get("id") != vid:
            break
        if now.get("state") == "visiting":
            break
        if now.get("state") == "done":
            now["reported"] = True
            save_state(now)
            print(now.get("hint"))
            return 1
        if exited:
            print("The Check's visit did not start. Run the Check again.")
            return 1
        time.sleep(0.2)
    print(VISITING)
    return 1


def check() -> int:
    import fcntl

    os.makedirs(STATE_DIR, mode=0o700, exist_ok=True)
    fd = os.open(LOCK, os.O_RDWR | os.O_CREAT, 0o600)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        print(BUSY_CHECK)
        return 1
    st = load_state()
    if st and st.get("state") in ("starting", "visiting") and visit_alive(st):
        left = max(1, round(st.get("ends", time.time() + VISIT_S) - time.time()))
        print(f"The victim is still visiting the attacker's page (about {left} s more). Run this Check again after that.")
        return 1
    if st and st.get("state") == "done" and not st.get("reported") and st.get("boot") == boot_id() \
            and time.time() - st.get("ended", 0) < FRESH_S:
        st["reported"] = True
        save_state(st)
        print(st.get("hint"))
        return 0 if st.get("passed") else 1
    return _start(st)


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "visit":
        visit(sys.argv[2])
        sys.exit(0)
    print("usage: rebinding.py visit ID", file=sys.stderr)
    sys.exit(2)
