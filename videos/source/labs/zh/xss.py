"""XSS, in Chinese: the English storyboard's layout (../xss.py), Chinese words.

Source: labs/xss/learn.md (concepts) and tasks/ (what the lab asks).
The origin example is learn.md's www.example.com / shop.example.com; the forum is learn.md's own example.
"""
TITLE = "跨站脚本（XSS）攻击实验"
POSTER = 4          # the attacker's script running in the victim's browser: cookie out, forged request, worm

# One caption cue per entry: "text", or ("caption", "spoken") where the voice needs a different spelling.
LINES = [
    "在这个实验里，你要用跨站脚本攻击 Elgg。",                         # 0
    "网页的源，由它地址里的协议、主机和端口组成。",                   # 1
    "同源策略把不同的网站隔开：",                                     # 2
    "脚本以它所在网页的源来运行，",                                   # 3
    "不管它的代码来自哪里。",                                         # 4
    "它能读取这个网页，却读不了别的源。",                             # 5
    "同源策略分不清网站自己的脚本，",                                 # 6
    "和别人偷偷塞进网页的代码。",                                     # 7
    "你登录时，浏览器会拿到一个会话 Cookie：",                        # 8
    "一个随机 ID，服务器把它和你的账户关联起来。",                    # 9
    "发往网站的请求都带着它，都算你发的，",                           # 10
    "不管是网页里的哪个脚本发出的。",                                 # 11
    "如果网站把不可信的输入",                                         # 12
    "不加编码就放进网页，它就有 XSS 漏洞。",                          # 13
    "如果论坛帖子里有一个 script 元素，",                             # 14
    "浏览器分不清它和论坛自己的代码，",                               # 15
    "会为每个读者运行它。",                                           # 16
    "谁查看攻击者的个人资料，谁就运行了这个脚本，",                   # 17
    "在自己已登录的浏览器里，带着网站的源。",                         # 18
    ("它能读取 Cookie，HttpOnly 的除外，", "它能读取 Cookie，HTTP only 的除外，"),  # 19
    "发出网站当作受害者本人发的请求，",                               # 20
    "再把找到的东西发给另一台服务器。",                               # 21
    "复制进每个受害者的资料后，它会不断传播：这就是 XSS 蠕虫。",       # 22
    ("防御：对输出编码、过滤输入、HttpOnly Cookie，", "防御：对输出编码、过滤输入、HTTP only Cookie，"),  # 23
    "还有 CSP，它规定脚本可以从哪里来。",                              # 24
    "在这个实验里，你会窃取 Cookie、伪造请求，",                       # 25
    "编写蠕虫，再用 CSP 来防御。",                                     # 26
]


def page(f, S, cx, cy, w, h, url, gid, url_size=20):
    """A browser page: a box with an address bar holding url. Lighter to draw than S.window. Returns the body's top-left."""
    x0, y0 = cx - w / 2, cy - h / 2
    f.draw(S.box(x0, y0, w, h, r=7) + S.line((x0 + 2, y0 + 34), (x0 + w - 2, y0 + 34), role="detail"), gid=gid)
    f.write(url, x0 + 14, y0 + 8 - (url_size - 20) / 2, url_size, gid=gid + "_url")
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
    f.at(1, "协议")
    parts = (("http", "协议"), ("www.example.com", "主机"), ("80", "端口"))
    for i, (part, label) in enumerate(parts):
        p0 = ax + f.tw(addr[:addr.index(part)], z)
        p1 = p0 + f.tw(part, z)
        f.draw(S.brace(p0 - 2, p1 + 2, 184, color=S.GRAY), gid=f"ob{i}")
        f.write(label, (p0 + p1) / 2, 210, 26, gid=f"ol{i}", color=S.GRAY, align="center")
    f.at(2)
    bx, by = page(f, S, 410, 430, 400, 220, "www.example.com", "win_a")
    f.at(2, "隔开")
    wbx, wby = page(f, S, 1010, 430, 330, 200, "shop.example.com", "win_b")
    f.at(3, "所在")
    f.card("<script>", bx + 14, by + 16, 28, gid="own")
    f.at(4)
    f.draw(S.document(90, 560, 60, 76, lines=3, color=S.GRAY), gid="src_doc")
    f.draw(S.arrow((124, 530), (bx + 6, by + 40), bend=-0.2, color=S.GRAY), gid="src_arrow")
    f.at(5, "读取")
    for i in range(3):
        f.draw(S.line((bx + 226, by + 70 + 26 * i), (bx + 350 - 30 * (i % 2), by + 70 + 26 * i), role="fine"),
               gid=f"pa{i}")
    f.draw(S.check(bx + 300, by + 146, 28), gid="ok_a")
    f.at(5, "别的")
    cx1 = bx + 14 + f.tw("<script>", 28) + 0.45 * 28 + 10
    f.draw(S.arrow((cx1, by + 26), (wbx + 30, by + 34), bend=-0.25), gid="to_b")
    f.draw(S.cross(710, by - 4, 30, color=S.INK), gid="no_b")
    f.at(7)
    f.card("<script>", bx + 14, by + 96, 28, gid="slipped", color=S.RED)
    f.at(7, "网页")
    f.write("?", bx + 186, by + 92, 40, gid="which", color=S.GRAY)

    # ---- 2. session cookies
    f.scene()
    f.at(8)
    lap = f.draw(S.laptop(250, 400, 360), gid="lap")
    f.draw(S.server(1040, 440, 180, 300), gid="srv")
    f.at(8, "登录")
    f.draw(S.arrow((450, 190), (930, 190)), gid="login")
    f.write("登录", 690, 136, 30, gid="login_label", align="center")
    f.at(8, "拿到")
    f.draw(S.cookie(790, 300, 40), gid="ck")
    f.write("7f3a9c", 844, 282, 34, gid="ck_id")
    f.at(9)
    f.drag(["ck", "ck_id"], to=lap["screen"], dur=1.1)
    f.at(9, "关联")
    f.write("网站", 1040, 454, 32, gid="srv_label", align="center")
    f.write("7f3a9c = 你", 1040, 504, 30, gid="link", color=S.GRAY, align="center")
    f.at(10)
    f.draw(S.arrow((450, 400), (930, 400)), gid="req")
    f.draw(S.cookie(580, 370, 20), gid="ck_small")
    f.write("请求", 614, 346, 30, gid="req_label")
    f.at(10, "算")
    f.draw(S.check(1176, 380, 36), gid="ok_req")
    f.at(11, "脚本")
    f.write("任何脚本", 690, 424, 28, gid="any", color=S.GRAY, align="center")

    # ---- 3. cross-site scripting
    f.scene()
    f.at(12)
    fx, fy = page(f, S, 620, 280, 560, 340, "论坛", "forum", url_size=22)
    for i in range(2):
        f.draw(S.line((fx + 10, fy + 18 + 30 * i), (fx + 380 - 110 * i, fy + 18 + 30 * i), role="fine"),
               gid=f"post{i}")
    f.draw(S.line((fx, fy + 76), (fx + 528, fy + 76), role="fine", color=S.GRAY), gid="sep1")
    f.at(13)
    f.write("未编码", 620, 464, 30, gid="as_typed", color=S.GRAY, align="center")
    f.at(13, "XSS")
    f.draw(S.person(110, 600, 230, pose="type_r", face="sly", hat="beanie", facing=1), gid="att")
    f.write("攻击者", 110, 326, 30, gid="att_label", color=S.RED, align="center")
    f.at(14, "script")
    evil = f.card("<script>", 40, 240, 36, gid="evil", color=S.RED)
    f.drag(evil, to=(fx + 120, fy + 128), dur=1.1)
    f.at(15, "自己")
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
    f.write("受害者", 1060, 356, 30, gid="victim_label", align="center")
    f.at(18)
    f.card("<script>", vx + 20, vy + 40, 32, gid="s4", color=S.RED)
    f.at(18, "源")
    f.draw(S.brace(vx - 4, vx + f.tw("site", 20) + 2, vy - 54, depth=10, color=S.GRAY, down=False), gid="vurl")
    f.write("源", vx - 1 + f.tw("site", 20) / 2, vy - 100, 28, gid="vurl_label", color=S.GRAY, align="center")
    f.draw(S.server(120, 400, 150, 250), gid="srv4")
    f.write("网站", 120, 414, 30, gid="srv4_label", align="center")
    f.at(19, "Cookie")
    f.draw(S.cookie(vx + 330, vy + 170, 28), gid="ck4")
    f.draw(S.server(1176, 230, 110, 170), gid="evil_srv")
    f.write("攻击者", 1176, 244, 28, gid="evil_srv_label", color=S.RED, align="center")
    f.at(20)
    f.draw(S.arrow((488, 300), (206, 300), color=S.RED), gid="forged")
    f.write("冒充受害者", 347, 314, 28, gid="forged_label", color=S.RED, align="center")
    f.at(21)
    f.draw(S.arrow((vx + 362, vy + 146), (1062, 170), bend=-0.15, color=S.RED), gid="exfil")
    f.at(21, "找到")
    f.draw(S.cookie(1090, 112, 20), gid="ck4_out")
    f.at(22)
    px, py = page(f, S, 260, 534, 320, 124, "site/victim", "vpage")
    f.at(22, "资料")
    copy = f.card("<script>", vx + 20, vy + 40, 30, gid="s4_copy", color=S.RED)
    f.drag(copy, to=(px + 100, py + 24), dur=1.1)
    f.at(22, "蠕虫")
    f.write("XSS 蠕虫", 720, 496, 42, gid="worm", color=S.RED, align="center")

    # ---- 5. defences, this lab
    f.scene()
    f.at(23)
    f.write("防御", 60, 48, 36, gid="d_title")
    f.draw(S.underline(56, 60 + f.tw("防御", 36) + 8, 100, color=S.GRAY), gid="d_line")
    f.write("编码：", 60, 150, 34, gid="d1")
    ex = 60 + f.tw("编码：", 34) + 10
    f.write("<", ex, 150, 34, gid="d1a")
    f.draw(S.arrow((ex + 44, 170), (ex + 110, 170)), gid="d1_arrow")
    f.write("&lt;", ex + 126, 150, 34, gid="d1b")
    f.at(23, "过滤")
    f.write("过滤输入", 60, 260, 34, gid="d2")
    f.write("HttpOnly Cookie", 60, 370, 34, gid="d3")
    f.at(24)
    f.write("CSP 头部", 60, 480, 34, gid="d4")
    f.at(24, "规定")
    f.write("本实验", 800, 48, 36, gid="l_title")
    f.draw(S.underline(796, 800 + f.tw("本实验", 36) + 8, 100, color=S.GRAY), gid="l_line")
    f.at(25, "窃取")
    f.write("窃取 Cookie", 800, 150, 34, gid="l1")
    f.at(25, "伪造")
    f.write("伪造请求", 800, 260, 34, gid="l2")
    f.at(26)
    f.write("编写蠕虫", 800, 370, 34, gid="l3")
    f.at(26, "防御")
    f.write("用 CSP 防御", 800, 480, 34, gid="l4")
