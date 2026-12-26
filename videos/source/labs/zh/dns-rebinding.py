"""DNS Rebinding, in Chinese: the English storyboard's layout (../dns-rebinding.py), Chinese words.

Source: labs/dns-rebinding/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "DNS 重绑定攻击实验"
POSTER = 3          # the rebinding page

LINES = [
    "在这个实验里，你要攻击家庭网络里的一台恒温器。",                  # 0
    "它有一个小型 Web 服务器，用来控制它。",                           # 1
    "防火墙把外部的机器挡在门外，",                                    # 2
    "所以，和许多同类设备一样，它没有强认证。",                        # 3
    "但家庭网络里的浏览器就是一个入口：",                              # 4
    "它打开的网页会在防火墙内运行 JavaScript。",                       # 5
    "浏览器的同源策略会限制这些脚本。",                                # 6
    "网页的源，就是它 URL 里的协议、主机名和端口。",                   # 7
    "脚本可以读取自己这个源返回的响应。",                              # 8
    "但不能读取别的源返回的响应。",                                    # 9
    "而且浏览器比较的是主机名，不是 IP 地址。",                        # 10
    "要连接时，它会到 DNS 里查这个名字。",                             # 11
    ("假设攻击者拥有 evil.example 和它的域名服务器。",
     "假设攻击者拥有 evil 点 example 和它的域名服务器。"),             # 12
    ("受害者打开了 evil.example。", "受害者打开了 evil 点 example。"),  # 13
    "得到的回复是攻击者的 Web 服务器，",                               # 14
    "所以网页和其中的脚本都从那里加载。",                              # 15
    "这个回复的生存时间很短，也就是 TTL：",                            # 16
    "它可以被缓存的秒数。",                                            # 17
    "没有什么能阻止域名服务器给出私有地址，",                          # 18
    "于是攻击者把回复改成恒温器的地址。",                              # 19
    "缓存的回复一过期，脚本的下一个请求",                              # 20
    ("发往 evil.example，就到了恒温器那里。", "发往 evil 点 example，就到了恒温器那里。"),  # 21
    "名字相同，源也相同：脚本就能读取它的响应。",                      # 22
    "这就是 DNS 重绑定。",                                             # 23
    "检查 Host 头部，或者设一个真正的密码，都能保护设备。",            # 24
    ("在这个实验里，你要把 attacker32.com 重绑定到恒温器，",
     "在这个实验里，你要把 attacker 32 点 com 重绑定到恒温器，"),      # 25
    "并把它调到危险的高温。",                                          # 26
]


def thermostat(S, cx, cy, w=130, h=150):
    """A wall thermostat: a rounded box, a dial and a slider. Anchors: dial (centre), dial_r."""
    x0, y0 = cx - w / 2, cy - h / 2
    r = 0.30 * w
    dy = cy - 0.12 * h
    sy = cy + 0.33 * h
    return S.Shape([S.P(S.rect_path(x0, y0, x0 + w, y0 + h, 16), "object"),
                    S.P(S.circle_path(cx, dy, r, r, start=-90, sweep=362), "detail"),
                    S.P([(cx - 0.32 * w, sy), (cx + 0.32 * w, sy)], "fine"),
                    S.P(S.circle_path(cx - 0.08 * w, sy, 6, 6, start=0, sweep=360), "fine")],
                   {"dial": (cx, dy), "dial_r": r})


def wall(S, x0, y0, x1, y1, rows=5):
    """A brick wall (the firewall)."""
    p = [S.P(S.rect_path(x0, y0, x1, y1, 3), "object")]
    rh = (y1 - y0) / rows
    for i in range(1, rows):
        p.append(S.P([(x0 + 2, y0 + i * rh), (x1 - 2, y0 + i * rh + 0.5)], "fine"))
    for i in range(rows):
        xs = [(x0 + x1) / 2] if i % 2 == 0 else [x0 + (x1 - x0) * 0.25, x0 + (x1 - x0) * 0.75]
        for x in xs:
            p.append(S.P([(x, y0 + i * rh + 2), (x + 0.4, y0 + (i + 1) * rh - 2)], "fine"))
    return S.Shape(p)


def browser(S, x0, y0, w, h, bar=56):
    """A browser window with an address bar for 24 px text. Anchors: url (text top-left), body."""
    p = [S.P(S.rect_path(x0, y0, x0 + w, y0 + h, 8), "object"),
         S.P([(x0 + 2, y0 + bar), (x0 + w - 2, y0 + bar)], "detail")]
    for i in range(3):
        p.append(S.P(S.circle_path(x0 + 16 + i * 15, y0 + bar / 2, 4.2, 4.2, start=0, sweep=360), "fine"))
    return S.Shape(p, {"url": (x0 + 72, y0 + bar / 2 - 15), "body": (x0 + 20, y0 + bar + 16)})


def film(f, S):
    # ---- 1. the thermostat at home, the firewall, the browser as a way in
    f.scene()
    f.at(0)
    f.title()
    f.at(0, "家庭")
    f.draw(S.Shape([S.P([(50, 272), (380, 122), (710, 272)], "scenery"),
                    S.P([(80, 258), (80, 600), (680, 600), (680, 258)], "scenery")]), gid="house", speed=2.0)
    f.at(1)
    th1 = f.draw(thermostat(S, 210, 380, 160, 180), gid="th1")
    f.write("20", 210, th1["dial"][1] - 16, 32, gid="th1_t", align="center")
    f.at(1, "用来")
    f.write("Web 服务器", 210, 486, 30, gid="th1_web", align="center")
    f.at(2)
    f.draw(wall(S, 770, 164, 830, 600, 5), gid="wall1", speed=2.4)
    f.at(2, "机器")
    f.write("防火墙", 800, 108, 30, gid="wall1_label", align="center")
    f.draw(S.server(1130, 490, 140, 200), gid="out_srv")
    f.draw(S.arrow((1046, 400), (848, 400)), gid="blocked")
    f.draw(S.cross(905, 400, 40), gid="blocked_x")
    f.at(3, "没有")
    f.write("没有", 318, 292, 30, gid="noauth1", color=S.RED)
    f.write("强认证", 318, 336, 30, gid="noauth2", color=S.RED)
    f.at(4, "浏览器")
    f.draw(S.laptop(540, 534, 236), gid="laptop")
    f.write("浏览器", 540, 550, 30, gid="laptop_label", align="center")
    f.at(5)
    js = f.card("<script>", 980, 190, 30, gid="js")
    f.at(5, "运行")
    f.drag(js, to=(540, 452), dur=1.1)

    # ---- 2. the same-origin policy
    f.scene()
    f.at(6)
    parts = ["http", "://", "news.example", ":", "8080", "/"]
    widths = [f.tw(p, 32) + 0.015 * 32 for p in parts]
    x = 640 - sum(widths) / 2
    xs = []
    for i, p in enumerate(parts):
        f.write(p, x, 60, 32, gid=f"url{i}")
        xs.append((x, x + widths[i] - 0.015 * 32))
        x += widths[i]
    f.at(7)
    for i, name in ((0, "scheme"), (2, "host"), (4, "port")):
        f.draw(S.brace(xs[i][0], xs[i][1], 120), gid=f"b_{name}")
    f.at(7, "协议")
    f.write("协议", (xs[0][0] + xs[0][1]) / 2, 150, 30, gid="l_scheme", align="center")
    f.at(7, "主机")
    f.write("主机名", (xs[2][0] + xs[2][1]) / 2, 150, 30, gid="l_host", align="center")
    f.at(7, "端口")
    f.write("端口", (xs[4][0] + xs[4][1]) / 2, 150, 30, gid="l_port", align="center")
    f.at(8)
    f.draw(S.document(230, 430, 250, 290, lines=0), gid="page2")
    f.write("<script>", 230, 420, 34, gid="script2", align="center")
    f.write("news.example", 890, 314, 32, gid="srv_news")
    f.at(8, "自己")
    f.draw(S.arrow((870, 334), (372, 396), bend=0.05), gid="read_ok")
    f.draw(S.check(640, 340, 40), gid="read_ok_v")
    f.at(9)
    f.write("shop.example", 890, 500, 32, gid="srv_shop")
    f.draw(S.arrow((870, 518), (372, 484), bend=-0.05, color=S.RED), gid="read_no")
    f.draw(S.cross(640, 500, 38), gid="read_no_x")
    hx = (xs[2][0] + xs[2][1]) / 2
    f.at(10, "比较")
    f.draw(S.underline(hx - f.tw("主机名", 30) / 2 - 4, hx + f.tw("主机名", 30) / 2 + 6, 190), gid="host_ul")
    f.write("不是 IP 地址", hx, 208, 26, gid="not_ip", color=S.GRAY, align="center")

    # ---- 3. DNS rebinding
    f.scene()
    f.at(11)
    win = f.draw(browser(S, 50, 90, 420, 240, bar=60), gid="win3")
    f.at(11, "DNS")
    f.draw(S.server(740, 300, 130, 180), gid="ns")
    f.at(12)
    f.draw(S.arrow((482, 190), (664, 200), bend=0.04), gid="query")
    f.draw(S.person(1170, 350, 210, pose="point_l", face="sly", hat="beanie", facing=-1), gid="att")
    f.write("攻击者", 1170, 80, 32, gid="att_l", color=S.RED, align="center")
    f.at(12, "域名")
    f.write("域名服务器", 728, 316, 28, gid="ns_l", align="center")
    f.at(13, "evil")
    f.write("evil.example", win["url"][0], win["url"][1] + 2, 28, gid="ok_url3")
    f.at(14)
    f.card("Web 服务器", 836, 140, 30, gid="ans1")
    f.draw(S.server(960, 600, 130, 180), gid="www")
    f.write("Web 服务器", 1040, 508, 30, gid="www_l")
    f.at(15, "脚本")
    f.draw(S.arrow((886, 496), (482, 300), bend=-0.05), gid="load")
    f.write("<script>", 90, 170, 32, gid="script3")
    f.at(16, "生存")
    f.draw(S.clock(892, 304, 26), gid="ttl_clock")
    f.at(16, "短")
    f.write("TTL 很短", 926, 290, 28, gid="ttl_l", color=S.GRAY)
    f.at(17)
    f.draw(wall(S, 560, 420, 604, 600, 3), gid="wall3")
    f.at(18)
    th = f.draw(thermostat(S, 330, 505, 150, 170), gid="th3")
    f.write("20", 330, th["dial"][1] - 16, 32, gid="th3_t", align="center")
    f.at(18, "私有")
    new = f.card("192.168.1.20", 30, 470, 30, gid="ans2", box_color=S.RED)
    f.at(19, "改")
    f.drag(new, to=(940, 230), dur=1.2)
    f.at(20, "过期")
    w1 = f.tw("Web 服务器", 30)
    f.draw(S.line((828, 160), (836 + w1 + 12, 158), role="detail", color=S.RED), gid="strike_ans1")
    f.draw(S.cross(892, 304, 40), gid="ttl_x")
    f.at(20, "请求")
    f.draw(S.arrow((290, 342), (304, 408), color=S.RED), gid="rebound")
    f.at(21, "恒温器")
    f.write("evil.example", 272, 356, 28, gid="rebound_l", color=S.RED, align="right")
    f.at(22, "源")
    f.write("同源", 90, 236, 32, gid="same")
    f.draw(S.check(90 + f.tw("同源", 32) + 34, 252, 36), gid="same_v")
    f.at(22, "读取")
    f.draw(S.arrow((372, 408), (362, 342), color=S.RED), gid="reply")
    f.at(23)
    f.write("DNS 重绑定", 660, 24, 34, gid="dnsrb", color=S.RED, align="center")

    # ---- 4. defences, and this lab
    f.scene()
    f.at(24)
    f.write("防御", 60, 40, 34, gid="def_title")
    f.card("Host: evil.example", 72, 140, 32, gid="hosthdr")
    f.at(24, "真正")
    f.draw(S.cross(72 + f.tw("Host: evil.example", 32) + 70, 156, 52), gid="host_x")
    f.draw(S.lock(124, 316, 116), gid="lock")
    f.write("真正的密码", 222, 300, 34, gid="pw")
    f.at(25)
    f.write("本实验", 60, 432, 34, gid="lab_title")
    f.write("attacker32.com", 72, 520, 34, gid="a32")
    th4 = f.draw(thermostat(S, 1060, 330, 250, 300), gid="th4")
    f.at(26)
    f.draw(S.arrow((72 + f.tw("attacker32.com", 34) + 24, 536), (920, 440), bend=0.1), gid="a32_arrow")
    f.at(26, "危险")
    f.write("88", 1050, th4["dial"][1] - 28, 56, gid="t88", color=S.RED, align="center")
