"""Clickjacking, in Chinese: the English storyboard's layout (../clickjacking.py), Chinese words.

Source: labs/clickjacking/learn.md (concepts) and tasks/ (what the lab asks).
The frame example is learn.md's games.example framing maps.example; the layer picture follows learn.md's figure.
"""
TITLE = "点击劫持攻击实验"
POSTER = 3          # the invisible button over the framed site's Menu button takes the user's click

# One caption cue per entry: "text", or ("caption", "spoken") where the voice needs a different spelling.
LINES = [
    "在这个实验里，你要构造一次点击劫持攻击：",                            # 0
    "诱使用户点下本来不想点的东西。",                                      # 1
    ("iframe 把一个网页画在另一个网页的一块矩形里。",
     "i frame 把一个网页画在另一个网页的一块矩形里。"),                    # 2
    "如果源不同，两个网页的脚本都读不了对方。",                            # 3
    "但外层网页决定框架放在哪里，",                                        # 4
    "以及在它上面画什么。",                                                # 5
    "CSS 可以把方框放在指定的坐标上，让它们重叠。",                        # 6
    "网页中靠后的方框画在上面，",                                          # 7
    ("除非 z-index 设定了别的顺序。", "除非 z index 设定了别的顺序。"),    # 8
    "点击会落到指针下方最上层的方框上，",                                  # 9
    "哪怕它完全透明，用户看不见。",                                        # 10
    "所以，攻击者的网页用框架嵌入一个用户信任的网站，",                    # 11
    "再在它的一个按钮上面盖一个隐形按钮。",                                # 12
    "用户看到网站的按钮，就点了下去，",                                    # 13
    "但隐形按钮接住了这次点击，",                                          # 14
    "运行攻击者的代码。",                                                  # 15
    "这不需要网站有任何漏洞，只要框架就够了。",                            # 16
    "框架破坏：如果网页不在顶层窗口，",                                    # 17
    "脚本就把顶层窗口转到网页自己的地址。",                                # 18
    "但框架是攻击者的网页创建的，",                                        # 19
    "它的设置可以绕过这个脚本。",                                          # 20
    "来自服务器的一个头部，说明哪些网站可以用框架嵌入这个网页。",          # 21
    "浏览器会强制执行它：嵌入它的网页关不掉它。",                          # 22
    "在这个实验里，你要劫持一家面包店网页上的点击，",                      # 23
    "然后做框架破坏，再绕过它，最后加上头部。",                            # 24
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
    f.at(2, "矩形")
    f.write("<iframe>", 600, 222, 28, gid="iframe_label", color=S.GRAY)
    f.at(3, "源")
    f.write("<script>", ox + 16, oy + 30, 32, gid="scr")
    f.at(3, "读")
    f.draw(S.arrow((ox + 196, oy + 72), (590, 330), bend=0.15, both=True), gid="read")
    f.draw(S.cross(468, oy + 122, 32, color=S.INK), gid="no_read")
    f.at(4, "决定")
    f.draw(S.arrow((150, 510), (594, 510), both=True, color=S.GRAY), gid="where")
    f.write("位置", 372, 522, 30, gid="where_label", color=S.GRAY, align="center")
    f.at(5)
    f.draw(S.box(950, 462, 150, 92), gid="ontop")
    f.write("在上面", 1025, 504, 28, gid="ontop_label", align="center")

    # ---- 2. layers and clicks
    f.scene()
    d = 50
    f.at(6)
    # box 1, then box 2 later in the page, over it: box 1's covered part is not drawn
    f.draw(S.Shape([S.P([(640 + d, 210), (640 + d, 100), (100 + d, 100), (100 + d, 400), (400 + d, 400)], "object")]),
           gid="box1")
    f.write("方框 1", 130 + d, 128, 34, gid="box1_label")
    f.at(6, "让")
    f.draw(S.box(400 + d, 210, 500, 310, r=6), gid="box2")
    f.write("方框 2", 430 + d, 238, 34, gid="box2_label")
    f.at(7, "靠")
    f.write("网页中靠后的在上面", 400 + d, 540, 30, gid="later", color=S.GRAY)
    f.at(8, "z")
    f.draw(S.arrow((990 + d, 480), (990 + d, 240), both=True, color=S.GRAY), gid="z_arrow")
    f.write("z-index", 1014 + d, 344, 32, gid="z_label", color=S.GRAY)
    f.at(9)
    f.draw(cursor(S, 720 + d, 380, 1.4), gid="ptr")
    f.at(9, "最")
    f.draw(S.dot(720 + d, 380, 7), gid="click")
    f.at(9, "方框")
    f.draw(dashed(S, [(610 + d, 320), (870 + d, 320), (870 + d, 460), (610 + d, 460)]), gid="clear")
    f.at(10, "透明")
    f.write("透明", 610 + d, 470, 30, gid="clear_label", color=S.GRAY)

    # ---- 3. a hidden button over the framed site
    f.scene()
    f.at(11)
    f.draw(layer(S, 560, 510, 520, 110, 60, color=S.RED), gid="l_att")
    f.write("攻击者的网页", 20, 444, 28, gid="l_att_label", color=S.RED)
    f.at(11, "框架")
    f.draw(layer(S, 560, 360, 520, 110, 60), gid="l_site")
    f.write("网站", 60, 336, 30, gid="l_site_label")
    f.draw(layer(S, 660, 360, 140, 44, 18, role="detail"), gid="menu")
    f.write("菜单", 660, 345, 26, gid="menu_label", align="center")
    f.at(12)
    f.draw(layer(S, 330, 140, 140, 44, 18, color=S.RED, role="detail"), gid="hid")
    f.at(12, "隐形")
    f.drag("hid", to=(660, 220), dur=1.1)
    f.at(13)
    f.draw(S.person(1130, 600, 220, pose="point_l", face="happy", facing=-1), gid="user")
    f.write("用户", 1130, 334, 30, gid="user_label", align="center")
    f.at(13, "按钮")
    f.draw(S.arrow((1070, 460), (750, 372), bend=-0.1, color=S.GRAY), gid="sees")
    f.at(13, "点")
    for gid_, (dx, dy) in (("g1", (-50, -22)), ("g2", (88, -22)), ("g3", (50, 22)), ("g4", (-88, 22))):
        f.draw(S.line((660 + dx, 220 + dy + 4), (660 + dx, 360 + dy - 4), role="fine", color=S.GRAY), gid=gid_)
    f.draw(cursor(S, 668, 90, 1.2), gid="ptr3")
    f.at(14, "隐形")
    f.write("隐形按钮", 60, 202, 30, gid="hid_label", color=S.RED)
    f.at(14, "接住")
    f.draw(S.arrow((660, 140), (660, 210), color=S.RED), gid="click3")
    f.at(15)
    f.write("运行攻击者的代码", 736, 114, 30, gid="runs", color=S.RED)
    f.at(16, "漏洞")
    f.write("不需要漏洞", 870, 238, 28, gid="nobug", color=S.GRAY)

    # ---- 4. frame busting
    f.scene()
    f.at(17)
    ax, ay = page(f, S, 290, 330, 470, 440, "attacker.com", "fb_outer", url_color=S.RED)
    fx, fy = page(f, S, 300, 360, 380, 270, "site.com", "fb_inner")
    f.at(17, "顶层")
    f.write("?", fx + 200, fy + 90, 54, gid="fb_q", color=S.GRAY)
    f.at(18, "脚本")
    f.write("<script>", fx + 12, fy + 24, 30, gid="fb_scr")
    f.at(18, "转到")
    f.draw(S.arrow((537, 330), (788, 330)), gid="bust")
    f.at(18, "地址")
    page(f, S, 1020, 330, 440, 440, "site.com", "fb_full")
    f.at(19)
    f.write("占满标签页", 1020, 316, 32, gid="fb_fill", color=S.GRAY, align="center")
    f.at(19, "创建")
    f.draw(S.underline(ax - 8, ax + f.tw("attacker.com", 20) + 4, ay - 10), gid="fb_att")
    f.at(20, "设置")
    f.draw(S.cross(665, 330, 44), gid="fb_cross")
    f.write("它的设置", 665, 372, 30, gid="fb_set", color=S.RED, align="center")

    # ---- 5. response headers, this lab
    f.scene()
    f.at(21)
    f.write("响应头部", 60, 48, 36, gid="h_title")
    f.draw(S.underline(56, 60 + f.tw("响应头部", 36) + 8, 96, color=S.GRAY), gid="h_line")
    f.at(21, "头部")
    f.write("X-Frame-Options", 60, 150, 34, gid="h1")
    f.at(21, "框架")
    f.write("frame-ancestors", 60, 260, 34, gid="h2")
    f.at(22)
    f.draw(S.lock(110, 430, 80), gid="h_lock")
    f.write("浏览器强制执行", 176, 410, 30, gid="h_enf", color=S.GRAY)
    f.at(23)
    f.write("本实验", 800, 48, 36, gid="l_title")
    f.draw(S.underline(796, 800 + f.tw("本实验", 36) + 8, 96, color=S.GRAY), gid="l_line")
    f.at(23, "劫持")
    f.write("劫持点击", 800, 150, 34, gid="lab1")
    f.at(24)
    f.write("框架破坏", 800, 260, 34, gid="lab2")
    f.at(24, "绕")
    f.write("绕过框架破坏", 800, 370, 34, gid="lab3")
    f.at(24, "头部")
    f.write("加上头部", 800, 480, 34, gid="lab4")
