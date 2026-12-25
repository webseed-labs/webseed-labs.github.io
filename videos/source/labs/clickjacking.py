"""Clickjacking: frames, layers and clicks, a hidden button over a framed site, frame busting, response headers.

Source: labs/clickjacking/learn.md (concepts) and tasks/ (what the lab asks).
The frame example is learn.md's games.example framing maps.example; the layer picture follows learn.md's figure.
"""
TITLE = "Clickjacking Attack Lab"
POSTER = 3          # the invisible button over the framed site's Menu button takes the user's click

# Captions use the caption font, which has no < > = ( ) (those appear only on the board).
LINES = [
    "In this lab you build a clickjacking attack:",                              # 0
    "tricking a user into clicking what they did not mean to.",                  # 1
    ("An iframe draws one web page inside a rectangle of another.",
     "An i-frame draws one web page inside a rectangle of another."),            # 2
    "If origins differ, neither page's scripts can read the other.",             # 3
    "But the outer page decides where the frame sits,",                          # 4
    "and what is drawn on top of it.",                                           # 5
    "CSS can place boxes at chosen coordinates, so they overlap.",               # 6
    "The box later in the page is drawn on top,",                                # 7
    ("unless z-index sets another order.", "unless z index sets another order."),  # 8
    "A click goes to the topmost box under the pointer,",                        # 9
    "even a fully transparent one the user cannot see.",                         # 10
    "So the attacker's page frames a site the user trusts.",                     # 11
    "It lays an invisible button over one of its buttons.",                      # 12
    "The user sees the site's button and clicks,",                               # 13
    "but the invisible button takes the click,",                                 # 14
    "and runs the attacker's code.",                                             # 15
    "It needs no bug in the site, only the frame.",                              # 16
    "Frame busting: if the page is not the top window,",                         # 17
    "a script moves the top window to the page's own address.",                  # 18
    "But the attacker's page creates the frame,",                                # 19
    "and its settings can get around the script.",                               # 20
    "A header from the server says which sites may frame the page.",            # 21
    "The browser enforces it: the framing page cannot turn it off.",            # 22
    "In this lab you hijack clicks on a bakery's page,",                         # 23
    "then bust the frame, bust the buster, and add headers.",                    # 24
]


def page(f, S, cx, cy, w, h, url, gid, color=None, url_color=None):
    """A browser page: a box with an address bar holding url. Returns the body's top-left."""
    color = color or S.INK
    x0, y0 = cx - w / 2, cy - h / 2
    f.draw(S.box(x0, y0, w, h, r=7, color=color) + S.line((x0 + 2, y0 + 34), (x0 + w - 2, y0 + 34), role="detail",
                                                          color=color), gid=gid)
    f.write(url, x0 + 14, y0 + 8, 20, gid=gid + "_url", color=url_color or color)
    return x0 + 16, y0 + 48


def layer(S, cx, cy, w, h, skew, color=None, role="object"):
    """A flat layer seen from above at an angle: a parallelogram centred on (cx, cy)."""
    color = color or S.INK
    pts = [(cx - w / 2 + skew, cy - h / 2), (cx + w / 2 + skew, cy - h / 2), (cx + w / 2 - skew, cy + h / 2),
           (cx - w / 2 - skew, cy + h / 2)]
    return S.Shape([S.P(pts + [pts[0]], role, color)])


def dashed(S, pts, color=None, dash=14, gap=9):
    """A dashed closed outline through pts."""
    color = color or S.GRAY
    paths = []
    pts = pts + [pts[0]]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = max(1, int(((x1 - x0) ** 2 + (y1 - y0) ** 2) ** 0.5 // (dash + gap)))
        for i in range(n):
            a, b = i / n, (i + dash / (dash + gap)) / n
            paths.append(S.P([(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a), (x0 + (x1 - x0) * b, y0 + (y1 - y0) * b)],
                             "detail", color))
    return S.Shape(paths)


def cursor(S, x, y, s=1.0, color=None):
    """A mouse pointer with its tip at (x, y)."""
    color = color or S.INK
    rel = [(0, 0), (0, 34), (9, 26), (16, 40), (22, 37), (15, 24), (27, 24), (0, 0)]
    return S.Shape([S.P([(x + s * a, y + s * b) for a, b in rel], "object", color)])


def film(f, S):
    # ---- 1. frames
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    ox, oy = page(f, S, 640, 365, 1000, 450, "games.example", "outer")
    f.at(2)
    ix, iy = page(f, S, 820, 380, 440, 230, "maps.example", "inner")
    f.at(2, "rectangle")
    f.write("<iframe>", 600, 222, 28, gid="iframe_label", color=S.GRAY)
    f.at(3)
    f.write("<script>", ox + 16, oy + 30, 32, gid="scr")
    f.at(3, "read")
    f.draw(S.arrow((ox + 196, oy + 72), (590, 330), bend=0.15, both=True), gid="read")
    f.draw(S.cross(468, oy + 122, 32, color=S.INK), gid="no_read")
    f.at(4, "where")
    f.draw(S.arrow((150, 510), (594, 510), both=True, color=S.GRAY), gid="where")
    f.write("where", 372, 524, 30, gid="where_label", color=S.GRAY, align="center")
    f.at(5, "top")
    f.draw(S.box(950, 462, 150, 92), gid="ontop")
    f.write("on top", 1025, 494, 30, gid="ontop_label", align="center")

    # ---- 2. layers and clicks
    f.scene()
    d = 50
    f.at(6)
    # box 1, then box 2 later in the page, over it: box 1's covered part is not drawn
    f.draw(S.Shape([S.P([(640 + d, 210), (640 + d, 100), (100 + d, 100), (100 + d, 400), (400 + d, 400)], "object")]),
           gid="box1")
    f.write("box 1", 130 + d, 130, 34, gid="box1_label")
    f.at(6, "overlap")
    f.draw(S.box(400 + d, 210, 500, 310, r=6), gid="box2")
    f.write("box 2", 430 + d, 240, 34, gid="box2_label")
    f.at(7, "later")
    f.write("later in the page: on top", 400 + d, 542, 30, gid="later", color=S.GRAY)
    f.at(8, "z")
    f.draw(S.arrow((990 + d, 480), (990 + d, 240), both=True, color=S.GRAY), gid="z_arrow")
    f.write("z-index", 1014 + d, 344, 32, gid="z_label", color=S.GRAY)
    f.at(9)
    f.draw(cursor(S, 720 + d, 380, 1.4), gid="ptr")
    f.at(9, "topmost")
    f.draw(S.dot(720 + d, 380, 7), gid="click")
    f.at(10, "transparent")
    f.draw(dashed(S, [(610 + d, 320), (870 + d, 320), (870 + d, 460), (610 + d, 460)]), gid="clear")
    f.at(10, "see")
    f.write("transparent", 610 + d, 472, 30, gid="clear_label", color=S.GRAY)

    # ---- 3. a hidden button over the framed site
    f.scene()
    f.at(11)
    f.draw(layer(S, 560, 510, 520, 110, 60, color=S.RED), gid="l_att")
    f.write("attacker's page", 20, 446, 28, gid="l_att_label", color=S.RED)
    f.at(11, "frames")
    f.draw(layer(S, 560, 360, 520, 110, 60), gid="l_site")
    f.write("site", 60, 340, 30, gid="l_site_label")
    f.draw(layer(S, 660, 360, 140, 44, 18, role="detail"), gid="menu")
    f.write("Menu", 660, 347, 26, gid="menu_label", align="center")
    f.at(12)
    f.draw(layer(S, 330, 140, 140, 44, 18, color=S.RED, role="detail"), gid="hid")
    f.at(12, "invisible")
    f.drag("hid", to=(660, 220), dur=1.1)
    f.at(13)
    f.draw(S.person(1130, 600, 220, pose="point_l", face="happy", facing=-1), gid="user")
    f.write("user", 1130, 340, 30, gid="user_label", align="center")
    f.at(13, "button")
    f.draw(S.arrow((1070, 460), (750, 372), bend=-0.1, color=S.GRAY), gid="sees")
    f.at(13, "clicks")
    for gid_, (dx, dy) in (("g1", (-50, -22)), ("g2", (88, -22)), ("g3", (50, 22)), ("g4", (-88, 22))):
        f.draw(S.line((660 + dx, 220 + dy + 4), (660 + dx, 360 + dy - 4), role="fine", color=S.GRAY), gid=gid_)
    f.draw(cursor(S, 668, 90, 1.2), gid="ptr3")
    f.at(14, "invisible")
    f.write("invisible button", 60, 204, 30, gid="hid_label", color=S.RED)
    f.at(14, "takes")
    f.draw(S.arrow((660, 140), (660, 210), color=S.RED), gid="click3")
    f.at(15)
    f.write("runs the attacker's code", 736, 116, 30, gid="runs", color=S.RED)
    f.at(16, "bug")
    f.write("no bug needed", 870, 240, 28, gid="nobug", color=S.GRAY)

    # ---- 4. frame busting
    f.scene()
    f.at(17)
    ax, ay = page(f, S, 290, 330, 470, 440, "attacker.com", "fb_outer", url_color=S.RED)
    fx, fy = page(f, S, 300, 360, 380, 270, "site.com", "fb_inner")
    f.at(17, "top")
    f.write("?", fx + 200, fy + 90, 54, gid="fb_q", color=S.GRAY)
    f.at(18, "script")
    f.write("<script>", fx + 12, fy + 24, 30, gid="fb_scr")
    f.at(18, "moves")
    f.draw(S.arrow((537, 330), (788, 330)), gid="bust")
    f.at(18, "address")
    page(f, S, 1020, 330, 440, 440, "site.com", "fb_full")
    f.at(19)
    f.write("fills the tab", 1020, 320, 32, gid="fb_fill", color=S.GRAY, align="center")
    f.at(19, "creates")
    f.draw(S.underline(ax - 8, ax + f.tw("attacker.com", 20) + 4, ay - 10), gid="fb_att")
    f.at(20, "settings")
    f.draw(S.cross(665, 330, 44), gid="fb_cross")
    f.write("its settings", 665, 374, 30, gid="fb_set", color=S.RED, align="center")

    # ---- 5. response headers, this lab
    f.scene()
    f.at(21)
    f.write("Response header", 60, 50, 36, gid="h_title")
    f.draw(S.underline(56, 60 + f.tw("Response header", 36) + 8, 96, color=S.GRAY), gid="h_line")
    f.at(21, "server")
    f.write("X-Frame-Options", 60, 150, 34, gid="h1")
    f.at(21, "frame")
    f.write("frame-ancestors", 60, 260, 34, gid="h2")
    f.at(22)
    f.draw(S.lock(110, 430, 80), gid="h_lock")
    f.write("browser enforces", 176, 410, 30, gid="h_enf", color=S.GRAY)
    f.at(23)
    f.write("This lab", 800, 50, 36, gid="l_title")
    f.draw(S.underline(796, 800 + f.tw("This lab", 36) + 8, 96, color=S.GRAY), gid="l_line")
    f.at(23, "hijack")
    f.write("hijack clicks", 800, 150, 34, gid="lab1")
    f.at(24)
    f.write("bust the frame", 800, 260, 34, gid="lab2")
    f.at(24, "buster")
    f.write("bust the buster", 800, 370, 34, gid="lab3")
    f.at(24, "headers")
    f.write("add headers", 800, 480, 34, gid="lab4")
