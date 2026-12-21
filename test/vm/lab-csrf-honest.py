"""Honest use of Elgg, as a browser does it, for the lab's tests:

    python3 honest.py USER PASSWORD link PAGE ITEM        follows the link of PAGE's menu item ITEM
    python3 honest.py USER PASSWORD form PAGE FIELD TEXT  saves PAGE's form that has the field FIELD,
                                                          with TEXT in that field

It logs in through Elgg's login form, then does it again and again until it
is stopped, and prints the HTTP status of the first time. Forms are sent with
every field they have, as Firefox sends them.
"""
import html.parser
import http.cookiejar
import sys
import time
import urllib.parse
import urllib.request

U = "http://www.seed-server.com"
web = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()), urllib.request.ProxyHandler({}))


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


user, password, what = sys.argv[1:4]
login(user, password)
i = 0
while True:
    i += 1
    if what == "link":
        with web.open(Page(sys.argv[4]).links[sys.argv[5]], timeout=30) as r:
            r.read()
            status = r.status
    else:
        name, text = sys.argv[5:7]
        form = next(f for f in Page(sys.argv[4]).forms if any(n == name for n, _, _ in f["fields"]))

        def edit(fields):
            next(f for f in fields if f[0] == name)[1] = text

        status = send(form, edit)
    if i == 1:
        print(what, status, flush=True)
    time.sleep(0.3)
