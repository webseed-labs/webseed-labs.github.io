"""XSS: origins and the same-origin policy, session cookies, cross-site scripting, what an injected script can do, defences.

Source: labs/xss/learn.md (concepts) and tasks/ (what the lab asks).
The origin example is learn.md's www.example.com / shop.example.com; the forum is learn.md's own example.
"""
TITLE = "Cross-Site Scripting (XSS) Attack Lab"
POSTER = 4          # the attacker's script running in the victim's browser: cookie out, forged request, worm

# Captions use the caption font, which has no < > = ; & (those appear only on the board).
LINES = [
    "In this lab you attack Elgg with cross-site scripting.",                       # 0
    "A page's origin is the scheme, host and port of its address.",                 # 1
    "The same-origin policy keeps sites apart:",                                    # 2
    "a script runs with the origin of the page that holds it,",                     # 3
    "wherever its code came from.",                                                 # 4
    "It can read that page, but not another origin's.",                             # 5
    "The policy cannot tell the site's own scripts",                                # 6
    "from code that someone slipped into its pages.",                               # 7
    "When you log in, your browser gets a session cookie:",                         # 8
    "a random ID the server links to your account.",                                # 9
    "Requests to the site carry it, and count as yours,",                           # 10
    "whichever script in the site's page sent it.",                                 # 11
    ("A site is open to XSS when it puts untrusted input",
     "A site is open to X S S when it puts untrusted input"),                       # 12
    "into its pages without encoding it.",                                          # 13
    "If a forum post holds a script element,",                                      # 14
    "the browser cannot tell it from the forum's own code,",                        # 15
    "and runs it for every reader.",                                                # 16
    "Whoever views the attacker's profile runs the script",                         # 17
    "in their logged-in browser, with the site's origin.",                          # 18
    ("It can read cookies, except HttpOnly ones,",
     "It can read cookies, except HTTP-only ones,"),                                # 19
    "send requests the site takes as the victim's own,",                            # 20
    "and send what it finds to another server.",                                    # 21
    ("Copied into each victim's profile, it spreads: an XSS worm.",
     "Copied into each victim's profile, it spreads: an X S S worm."),              # 22
    ("Defences: encode output, filter input, HttpOnly cookies,",
     "Defences: encode output, filter input, HTTP-only cookies,"),                  # 23
    ("and CSP, which says where scripts may come from.",
     "and C S P, which says where scripts may come from."),                         # 24
    "In this lab you steal cookies, forge requests,",                               # 25
    ("write a worm, and defend with CSP.",
     "write a worm, and defend with C S P."),                                       # 26
]


def page(f, S, cx, cy, w, h, url, gid):
    """A browser page: a box with an address bar holding url. Lighter to draw than S.window. Returns the body's top-left."""
    x0, y0 = cx - w / 2, cy - h / 2
    f.draw(S.box(x0, y0, w, h, r=7) + S.line((x0 + 2, y0 + 34), (x0 + w - 2, y0 + 34), role="detail"), gid=gid)
    f.write(url, x0 + 14, y0 + 8, 20, gid=gid + "_url")
    return x0 + 16, y0 + 48


def film(f, S):
    # ---- 1. origins and the same-origin policy
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    z = 40
    addr = "http://www.example.com:80/a"
    ax = 640 - f.tw(addr, z) / 2
    f.write(addr, ax, 130, z, gid="addr")
    f.at(1, "scheme")
    parts = (("http", "scheme"), ("www.example.com", "host"), ("80", "port"))
    for i, (part, label) in enumerate(parts):
        p0 = ax + f.tw(addr[:addr.index(part)], z)
        p1 = p0 + f.tw(part, z)
        f.draw(S.brace(p0 - 2, p1 + 2, 184, color=S.GRAY), gid=f"ob{i}")
        f.write(label, (p0 + p1) / 2, 206, 26, gid=f"ol{i}", color=S.GRAY, align="center")
    f.at(2)
    bx, by = page(f, S, 410, 430, 400, 220, "www.example.com", "win_a")
    f.at(2, "apart")
    wbx, wby = page(f, S, 1010, 430, 330, 200, "shop.example.com", "win_b")
    f.at(3, "holds")
    f.card("<script>", bx + 14, by + 16, 28, gid="own")
    f.at(4)
    f.draw(S.document(90, 560, 60, 76, lines=3, color=S.GRAY), gid="src_doc")
    f.draw(S.arrow((124, 530), (bx + 6, by + 40), bend=-0.2, color=S.GRAY), gid="src_arrow")
    f.at(5, "read")
    for i in range(3):
        f.draw(S.line((bx + 226, by + 70 + 26 * i), (bx + 350 - 30 * (i % 2), by + 70 + 26 * i), role="fine"),
               gid=f"pa{i}")
    f.draw(S.check(bx + 300, by + 146, 28), gid="ok_a")
    f.at(5, "another")
    cx1 = bx + 14 + f.tw("<script>", 28) + 0.45 * 28 + 10
    f.draw(S.arrow((cx1, by + 26), (wbx + 30, by + 34), bend=-0.25), gid="to_b")
    f.draw(S.cross(710, by - 4, 30, color=S.INK), gid="no_b")
    f.at(7)
    f.card("<script>", bx + 14, by + 96, 28, gid="slipped", color=S.RED)
    f.at(7, "pages")
    f.write("?", bx + 186, by + 92, 40, gid="which", color=S.GRAY)

    # ---- 2. session cookies
    f.scene()
    f.at(8)
    lap = f.draw(S.laptop(250, 400, 360), gid="lap")
    f.draw(S.server(1040, 440, 180, 300), gid="srv")
    f.at(8, "log")
    f.draw(S.arrow((450, 190), (930, 190)), gid="login")
    f.write("log in", 690, 140, 30, gid="login_label", align="center")
    f.at(8, "gets")
    f.draw(S.cookie(790, 300, 40), gid="ck")
    f.write("7f3a9c", 844, 282, 34, gid="ck_id")
    f.at(9)
    f.drag(["ck", "ck_id"], to=lap["screen"], dur=1.1)
    f.at(9, "links")
    f.write("site", 1040, 456, 32, gid="srv_label", align="center")
    f.write("7f3a9c = you", 1040, 502, 30, gid="link", color=S.GRAY, align="center")
    f.at(10)
    f.draw(S.arrow((450, 400), (930, 400)), gid="req")
    f.draw(S.cookie(580, 370, 20), gid="ck_small")
    f.write("request", 614, 350, 30, gid="req_label")
    f.at(10, "yours")
    f.draw(S.check(1176, 380, 36), gid="ok_req")
    f.at(11, "script")
    f.write("any script", 690, 426, 28, gid="any", color=S.GRAY, align="center")

    # ---- 3. cross-site scripting
    f.scene()
    f.at(12)
    fx, fy = page(f, S, 620, 280, 560, 340, "forum", "forum")
    for i in range(2):
        f.draw(S.line((fx + 10, fy + 18 + 30 * i), (fx + 380 - 110 * i, fy + 18 + 30 * i), role="fine"),
               gid=f"post{i}")
    f.draw(S.line((fx, fy + 76), (fx + 528, fy + 76), role="fine", color=S.GRAY), gid="sep1")
    f.at(13)
    f.write("as typed", 620, 466, 30, gid="as_typed", color=S.GRAY, align="center")
    f.at(13, "encoding")
    f.draw(S.person(110, 600, 230, pose="type_r", face="sly", hat="beanie", facing=1), gid="att")
    f.write("attacker", 110, 330, 30, gid="att_label", color=S.RED, align="center")
    f.at(14, "script")
    evil = f.card("<script>", 40, 240, 36, gid="evil", color=S.RED)
    f.drag(evil, to=(fx + 120, fy + 128), dur=1.1)
    f.at(15, "own")
    f.write("?", fx + 266, fy + 100, 50, gid="like", color=S.GRAY)
    f.at(16)
    f.draw(S.arrow((910, 350), (980, 350), color=S.RED), gid="to_readers")
    for i, rx in enumerate((1025, 1115, 1205)):
        f.draw(S.person(rx, 460, 160, face="dots", seed=i), gid=f"reader{i}")

    # ---- 4. what an injected script can do
    f.scene()
    f.at(17)
    vx, vy = page(f, S, 720, 320, 440, 280, "site/attacker", "vwin")
    f.draw(S.person(1060, 600, 200, pose="point_l", face="happy", facing=-1), gid="victim")
    f.write("victim", 1060, 362, 30, gid="victim_label", align="center")
    f.at(18)
    f.card("<script>", vx + 20, vy + 40, 32, gid="s4", color=S.RED)
    f.at(18, "origin")
    f.draw(S.brace(vx - 4, vx + f.tw("site", 20) + 2, vy - 54, depth=10, color=S.GRAY, down=False), gid="vurl")
    f.write("origin", vx - 1 + f.tw("site", 20) / 2, vy - 98, 28, gid="vurl_label", color=S.GRAY, align="center")
    f.at(19, "cookies")
    f.draw(S.cookie(vx + 330, vy + 170, 28), gid="ck4")
    f.at(19, "except")
    f.draw(S.server(1176, 230, 110, 170), gid="evil_srv")
    f.write("attacker", 1176, 246, 28, gid="evil_srv_label", color=S.RED, align="center")
    f.at(20)
    f.draw(S.server(120, 400, 150, 250), gid="srv4")
    f.write("site", 120, 416, 30, gid="srv4_label", align="center")
    f.draw(S.arrow((488, 300), (206, 300), color=S.RED), gid="forged")
    f.write("as the victim", 347, 316, 28, gid="forged_label", color=S.RED, align="center")
    f.at(21)
    f.draw(S.arrow((vx + 362, vy + 146), (1062, 170), bend=-0.15, color=S.RED), gid="exfil")
    f.at(21, "finds")
    f.draw(S.cookie(1090, 112, 20), gid="ck4_out")
    f.at(22)
    px, py = page(f, S, 260, 534, 320, 124, "site/victim", "vpage")
    f.at(22, "profile")
    copy = f.card("<script>", vx + 20, vy + 40, 30, gid="s4_copy", color=S.RED)
    f.drag(copy, to=(px + 100, py + 24), dur=1.1)
    f.at(22, "worm")
    f.write("XSS worm", 720, 500, 42, gid="worm", color=S.RED, align="center")

    # ---- 5. defences, this lab
    f.scene()
    f.at(23)
    f.write("Defences", 60, 50, 36, gid="d_title")
    f.draw(S.underline(56, 60 + f.tw("Defences", 36) + 8, 96, color=S.GRAY), gid="d_line")
    f.at(23, "encode")
    f.write("encode:", 60, 150, 34, gid="d1")
    ex = 60 + f.tw("encode:", 34) + 26
    f.write("<", ex, 150, 34, gid="d1a")
    f.draw(S.arrow((ex + 44, 170), (ex + 110, 170)), gid="d1_arrow")
    f.write("&lt;", ex + 126, 150, 34, gid="d1b")
    f.at(23, "filter")
    f.write("filter input", 60, 260, 34, gid="d2")
    f.at(23, "HTTP")
    f.write("HttpOnly cookies", 60, 370, 34, gid="d3")
    f.at(24)
    f.write("CSP header", 60, 480, 34, gid="d4")
    f.at(24, "come")
    f.write("This lab", 800, 50, 36, gid="l_title")
    f.draw(S.underline(796, 800 + f.tw("This lab", 36) + 8, 96, color=S.GRAY), gid="l_line")
    f.at(25, "steal")
    f.write("steal cookies", 800, 150, 34, gid="l1")
    f.at(25, "forge")
    f.write("forge requests", 800, 260, 34, gid="l2")
    f.at(26)
    f.write("write a worm", 800, 370, 34, gid="l3")
    f.at(26, "defend")
    f.write("defend with CSP", 800, 480, 34, gid="l4")
