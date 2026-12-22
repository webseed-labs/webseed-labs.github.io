"""Honest use of Elgg, as a browser does it, for the web labs' tests:

    python3 honest.py USER PASSWORD [after WAIT SEEN] [slow MIB] link PAGE ITEM
        follows the link of PAGE's menu item ITEM
    python3 honest.py USER PASSWORD [after WAIT SEEN] [slow MIB] form PAGE [FIELD TEXT ...]
        saves PAGE's form: the form with the first FIELD, with each TEXT in its
        FIELD; with no FIELD, the form with a text area, with "honest edit N" in it

It logs in through Elgg's login form and prints "logged in", then does it again
and again until it is stopped, and prints the HTTP status of the first time.
Forms are sent with every field they have, as Firefox sends them.

    after WAIT SEEN  does it once, when the page WAIT shows the text SEEN (with
                     SEEN "!TEXT": when it no longer shows TEXT); it reads WAIT
                     every half second, so Apache is idle in between, as with a
                     person
    slow MIB         (with after, for a form) reads the form first, then sends its
                     request's headers and, slowly, most of its body, and prints
                     "sending"; then MIB MiB of other requests (big headers, to
                     the machine's default site), and prints "padded"; then waits
                     as after says, and sends the rest of the body. It gives up
                     after 40 s, and prints "gave up" (the body's first 90 KB are
                     padding, so a body cut short has none of the form's fields).
"""
import html.parser
import http.cookiejar
import socket
import sys
import time
import urllib.parse
import urllib.request

U = "http://www.seed-server.com"
# How often `after` reads its page.
POLL = 0.5
jar = http.cookiejar.CookieJar()
web = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar), urllib.request.ProxyHandler({}))
class Page(html.parser.HTMLParser):
    """A page's forms (action, and fields as [name, value, type]) and its menu items' links."""

    def __init__(self, path):
        super().__init__(convert_charrefs=True)
        self.forms, self.links, self.form, self.area, self.select, self.item = [], {}, None, None, None, None
        with web.open(U + path, timeout=30) as r:
            self.feed(r.read().decode())

    def handle_starttag(self, tag, attrs):
        a = {k: v or "" for k, v in attrs}
        name = a.get("name")
        if tag == "form":
            self.form = {"action": a.get("action", ""), "fields": []}
            self.forms.append(self.form)
        elif tag == "li" and "elgg-menu-item-" in a.get("class", ""):
            self.item = next(c for c in a["class"].split() if c.startswith("elgg-menu-item-"))[len("elgg-menu-item-"):]
        elif tag == "a" and self.item and "href" in a:
            self.links.setdefault(self.item, a["href"])
        elif self.form is not None and name:
            kind = a.get("type", "text")
            if tag == "input" and kind not in ("submit", "button", "file", "image", "reset") and (kind not in ("checkbox", "radio") or "checked" in a):
                self.form["fields"].append([name, a.get("value", ""), kind])
            elif tag == "textarea":
                self.area = [name, "", "textarea"]
                self.form["fields"].append(self.area)
            elif tag == "select":
                self.select = [name, None, "select"]
                self.form["fields"].append(self.select)
        elif tag == "option" and self.select is not None and (self.select[1] is None or "selected" in a):
            self.select[1] = a.get("value", "")

    def handle_data(self, data):
        if self.area is not None:
            self.area[1] += data

    def handle_endtag(self, tag):
        if tag == "textarea":
            self.area = None
        elif tag == "select":
            self.select = None
        elif tag == "form":
            self.form = None
        elif tag == "li":
            self.item = None


def send(form, change):
    fields = [[n, v, k] for n, v, k in form["fields"]]
    change(fields)
    data = urllib.parse.urlencode([(n, v or "") for n, v, _ in fields]).encode()
    with web.open(form["action"], data, timeout=30) as r:
        r.read()
        return r.status


def login(user, password):
    form = next(f for f in Page("/login").forms if any(k == "password" for _, _, k in f["fields"]))

    def fill(fields):
        next(f for f in fields if f[2] in ("text", "email"))[1] = user
        next(f for f in fields if f[2] == "password")[1] = password

    send(form, fill)


def shown(wait) -> bool:
    """True when the page wait[0] shows (or, "!TEXT", no longer shows) the text."""
    with web.open(U + wait[0], timeout=30) as r:
        page = r.read().decode()
    return wait[1][1:] not in page if wait[1].startswith("!") else wait[1] in page


def pad(mib):
    """MIB MiB of requests that act on nothing: 90 headers of 8000 bytes each."""
    headers = "".join(f"X-Pad-{i}: {'a' * 8000}\r\n" for i in range(90))
    for _ in range(int(mib * 1048576 / (90 * 8020)) + 1):
        with socket.create_connection(("127.0.0.1", 80), timeout=30) as s:
            s.sendall(f"GET / HTTP/1.1\r\nHost: 127.0.0.1\r\n{headers}Connection: close\r\n\r\n".encode())
            while s.recv(65536):
                pass


def slow(form, change, mib, wait):
    """send(), with the body held back as the docstring says."""
    fields = [[n, v, k] for n, v, k in form["fields"]]
    change(fields)
    # Padding Elgg ignores, first, sent a kilobyte at a time so that Apache keeps waiting for the body.
    body = urllib.parse.urlencode([("webseed_padding", "x" * 90000)] + [(n, v or "") for n, v, _ in fields]).encode()
    url = urllib.parse.urlsplit(form["action"])
    cookie = "; ".join(f"{c.name}={c.value}" for c in jar if c.domain.lstrip(".") == url.hostname)
    s = socket.create_connection((url.hostname, 80), timeout=60)
    s.sendall((f"POST {url.path} HTTP/1.1\r\nHost: {url.hostname}\r\nCookie: {cookie}\r\n"
               f"Content-Type: application/x-www-form-urlencoded\r\nContent-Length: {len(body)}\r\nConnection: close\r\n\r\n").encode())
    sent = 1000
    s.sendall(body[:sent])
    print("sending", flush=True)
    pad(mib)
    print("padded", flush=True)
    end = time.monotonic() + 40
    while not shown(wait):
        if time.monotonic() > end:
            s.close()
            return "gave up"
        s.sendall(body[sent:sent + 1000])
        sent += 1000
        time.sleep(POLL)
    s.sendall(body[sent:])
    return s.recv(100).split(b" ")[1].decode()


user, password, *args = sys.argv[1:]
wait = mib = None
if args[0] == "after":
    wait, args = args[1:3], args[3:]
if args[0] == "slow":
    mib, args = float(args[1]), args[2:]
what = args[0]
login(user, password)
print("logged in", flush=True)
while wait and mib is None and not shown(wait):
    time.sleep(POLL)
i = 0
while True:
    i += 1
    if what == "link":
        with web.open(Page(args[1]).links[args[2]], timeout=30) as r:
            r.read()
            status = r.status
    else:
        texts = dict(zip(args[2::2], args[3::2]))
        if texts:
            form = next(f for f in Page(args[1]).forms if any(n == args[2] for n, _, _ in f["fields"]))
        else:
            form = next(f for f in Page(args[1]).forms if any(k == "textarea" for _, _, k in f["fields"]))

        def edit(fields):
            for f in fields:
                f[1] = texts.get(f[0], f[1])
            if not texts:
                next(f for f in fields if f[2] == "textarea")[1] = f"honest edit {i}"

        status = slow(form, edit, mib, wait) if mib is not None else send(form, edit)
    if i == 1:
        print(what, status, flush=True)
    if wait:
        break
    time.sleep(0.3)
