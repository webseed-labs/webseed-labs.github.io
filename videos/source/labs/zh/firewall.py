"""Firewall Exploration Lab, in Chinese: the English storyboard's layout (../firewall.py), Chinese words.

Source: labs/firewall/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "防火墙探索实验"
POSTER = 3          # the chain of rules, and the packet that falls through to the DROP policy

LINES = [
    ("在这个实验里，你要用 iptables 搭建防火墙。",
     "在这个实验里，你要用 IP tables 搭建防火墙。"),                   # 0
    "防火墙位于网络之间。",                                            # 1
    "它只让策略允许的流量通过：",                                      # 2
    "外面的机器可以访问少数几个指定的服务。",                          # 3
    "最简单的一种是包过滤器：",                                        # 4
    "它读取每个数据包的地址、协议和端口，",                            # 5
    "然后放行它，或者丢弃它。",                                        # 6
    "Netfilter 在内核的数据包路径上设置了钩子。",                      # 7
    ("进来的数据包先经过 PREROUTING。", "进来的数据包先经过 pre routing。"),     # 8
    "接着，路由决策读取它的目的地址。",                                # 9
    ("发给本机的数据包经过 INPUT，", "发给本机的数据包经过 input，"),           # 10
    "然后交给本地进程。",                                              # 11
    ("发给其他机器的，则改为经过 FORWARD。", "发给其他机器的，则改为经过 forward。"),  # 12
    ("本地进程发出的数据包经过 OUTPUT，", "本地进程发出的数据包经过 output，"),      # 13
    ("所有外出的数据包，最后都经过 POSTROUTING。",
     "所有外出的数据包，最后都经过 post routing。"),                   # 14
    "每个钩子运行一条链：一组按顺序检查的规则。",                      # 15
    "规则有一个匹配条件，比如发往 22 端口的 TCP，",                    # 16
    ("还有一个目标：ACCEPT 放行，DROP 丢弃。", "还有一个目标：accept 放行，drop 丢弃。"),  # 17
    "没有规则做出决定的数据包，按链的策略处理。",                      # 18
    ("策略设为 DROP，遗漏的情况就会被拦下。", "策略设为 drop，遗漏的情况就会被拦下。"),   # 19
    "无状态过滤器单独判断每个数据包。",                                # 20
    ("有状态过滤器用 conntrack 表跟踪连接：", "有状态过滤器用 con track 表跟踪连接："),   # 21
    "记下它们的协议、地址和端口。",                                    # 22
    ("连接的第一个数据包是 NEW。", "连接的第一个数据包是 new。"),       # 23
    ("回复回来之后，就是 ESTABLISHED。", "回复回来之后，就是 established。"),  # 24
    ("关于它的 ICMP 错误是 RELATED。", "关于它的 ICMP 错误是 related。"),   # 25
    "在这个实验里，你先搭建无状态过滤器，再搭建有状态的。",            # 26
    "然后限制流量，并让三台服务器分担负载。",                          # 27
]


def wall(S, x0, y0, w, h, rows=5, color=None):
    """A brick wall (the firewall), top-left at (x0, y0)."""
    c = color or S.INK
    paths = [S.P(S.rect_path(x0, y0, x0 + w, y0 + h, 4), "object", c)]
    rh = h / rows
    for i in range(1, rows):
        paths.append(S.P([(x0 + 2, y0 + i * rh), (x0 + w - 2, y0 + i * rh + 0.6)], "detail", c))
    for i in range(rows):
        for j in ([0.5] if i % 2 == 0 else [0.25, 0.75]):
            jx = x0 + j * w
            paths.append(S.P([(jx, y0 + i * rh + 2), (jx + 0.5, y0 + (i + 1) * rh - 2)], "fine", c))
    return S.Shape(paths)


def diamond(S, cx, cy, hw, hh):
    return S.Shape([S.P([(cx, cy - hh), (cx + hw, cy), (cx, cy + hh), (cx - hw, cy), (cx + 2, cy - hh + 1)], "object")])




def light_laptop(S, x, y, w):
    """A laptop without the inner screen frame: lighter ink."""
    sw, sh = 0.78 * w, 0.52 * w
    top = y - 0.07 * w - sh
    return S.Shape([S.P(S.rect_path(x - sw / 2, top, x + sw / 2, y - 0.07 * w, 5), "object"),
                    S.P([(x - sw / 2 - 0.02 * w, y - 0.07 * w), (x - 0.5 * w, y), (x + 0.5 * w, y),
                         (x + sw / 2 + 0.02 * w, y - 0.07 * w)], "object")])


def light_server(S, x, y, w, h):
    """A server (bottom-centre at x, y) with three slots and no lights."""
    p = [S.P(S.rect_path(x - w / 2, y - h, x + w / 2, y, 6), "object")]
    for i in range(3):
        sy = y - h + (i + 0.62) * h / 3.4
        p.append(S.P([(x - 0.3 * w, sy), (x + 0.3 * w, sy)], "detail"))
    return S.Shape(p)


def gauge(S, cx, cy, r):
    """A speed gauge: a half dial with a needle near the top of its range."""
    return S.Shape([S.P(S.arc(cx, cy, r, r, 180, 360, 24), "object"),
                    S.P([(cx - r - 4, cy), (cx + r + 4, cy)], "object"),
                    S.P([(cx, cy), (cx + 0.55 * r, cy - 0.62 * r)], "detail"),
                    S.P(S.circle_path(cx, cy, 6, 6, start=0, sweep=360), "fine")])


def film(f, S):
    # ---- 1. a firewall between networks; a packet filter reads headers
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    f.draw(wall(S, 584, 130, 80, 190, rows=3), gid="wall")
    f.write("防火墙", 624, 336, 28, gid="wall_label", align="center")
    f.at(2)
    f.draw(S.server(980, 320, 90, 150), gid="srv0")
    f.draw(S.server(1120, 320, 90, 150), gid="srv1")
    f.at(3)
    f.draw(S.laptop(190, 310, 190), gid="out_laptop")
    f.at(3, "访问")
    f.draw(S.arrow((316, 286), (566, 286)), gid="blocked")
    f.draw(S.cross(530, 250, 28), gid="blocked_x")
    f.at(3, "指定")
    f.draw(S.arrow((316, 214), (924, 214)), gid="allowed_in")
    f.draw(S.check(760, 184, 34), gid="allowed_in_ok")
    f.at(4)
    f.write("包过滤器", 60, 394, 30, gid="pf_label")
    fields = [("源地址", 170), ("目的地址", 190), ("协议", 170), ("端口", 150)]
    total = sum(w for _, w in fields)
    f.draw(S.packet(60 + total / 2, 524, total, 84, header=[w / total for _, w in fields]), gid="pkt")
    x = 60
    for i, (name, w) in enumerate(fields):
        if i == 0:
            f.at(5, "每个")
        if i == 2:
            f.at(5, "协议")
        if i == 3:
            f.at(5, "端口")
        f.write(name, x + w / 2, 508, 28, gid=f"field{i}", align="center")
        x += w
    f.draw(S.magnifier(820, 516, 96), gid="magnifier")
    f.at(6, "放行")
    f.draw(S.check(1020, 524, 60), gid="pass_ok")
    f.draw(S.cross(1160, 524, 56), gid="drop_x")

    # ---- 2. the Netfilter hooks on the packet path
    f.scene()
    f.at(7)
    f.write("Netfilter 钩子", 40, 40, 34, gid="nf_title")
    f.at(7, "路径")
    f.draw(S.arrow((320, 584), (320, 498)), gid="in_arrow")
    f.write("进入", 338, 530, 26, gid="in_word", color=S.GRAY)
    f.at(8)
    f.draw(S.envelope(200, 548, 84, 54), gid="env")
    f.draw(S.box(90, 415, 270, 70), gid="pre_box")
    f.at(8, "pre")
    f.write("PREROUTING", 225, 436, 28, gid="pre", align="center")
    f.at(9, "路由")
    f.draw(S.arrow((370, 450), (418, 450)), gid="a_pre_rt")
    f.draw(diamond(S, 480, 450, 58, 48), gid="route")
    f.write("路由", 480, 512, 26, gid="route_label", align="center")
    f.at(9, "目的")
    f.write("?", 480, 437, 28, gid="route_q", align="center")
    f.draw(S.arrow((480, 394), (480, 238)), gid="a_rt_in")
    f.draw(S.box(401, 155, 158, 70), gid="in_box")
    f.draw(S.arrow((544, 450), (598, 450)), gid="a_rt_fw")
    f.draw(S.box(610, 415, 220, 70), gid="fw_box")
    f.at(10, "经过")
    f.write("INPUT", 480, 176, 28, gid="input", align="center")
    f.draw(S.arrow((571, 190), (704, 188)), gid="a_in_lp")
    f.at(11)
    f.draw(S.gear(760, 186, 42), gid="gear")
    f.at(11, "本地")
    f.write("本地进程", 760, 244, 26, gid="lp", align="center")
    f.at(12)
    f.drag("env", to=(720, 548), dur=0.8)
    f.at(12, "forward")
    f.write("FORWARD", 720, 436, 28, gid="forward", align="center")
    f.at(13)
    f.draw(S.arrow((816, 188), (938, 190)), gid="a_lp_out")
    f.draw(S.box(950, 155, 200, 70), gid="out_box")
    f.at(13, "output")
    f.write("OUTPUT", 1050, 176, 28, gid="output", align="center")
    f.draw(S.arrow((1050, 237), (1050, 402)), gid="a_out_post")
    f.at(14)
    f.draw(S.arrow((842, 450), (884, 450)), gid="a_fw_post")
    f.draw(S.box(896, 415, 310, 70), gid="post_box")
    f.write("POSTROUTING", 1051, 436, 28, gid="post", align="center")
    f.draw(S.arrow((1051, 498), (1051, 584)), gid="out_arrow")

    # ---- 3. a chain of rules, checked in order; the policy; default-deny
    rh, tx, ty, tw = 92, 584, 150, 740
    f.scene()
    f.at(15)
    f.draw(S.table(70, ty, cols=(490, 250), row_h=rh, rows=2), gid="rules")
    f.at(15, "规则")
    for r in range(2):
        f.write(str(r + 1), 34, ty + r * rh + 28, 32, gid=f"num{r}", color=S.GRAY)
    f.at(16, "匹配")
    f.write("匹配", 86, 98, 28, gid="h_match", color=S.GRAY)
    f.at(16, "22")
    f.write("TCP 端口 22", 96, ty + 26, 34, gid="match0")
    f.write("TCP 端口 23", 96, ty + rh + 26, 34, gid="match1")
    f.at(17, "目标")
    f.write("目标", tx - 4, 98, 28, gid="h_target", color=S.GRAY)
    f.at(17, "accept")
    f.write("ACCEPT", tx, ty + 28, 34, gid="t0")
    f.at(17, "drop")
    f.write("DROP", tx, ty + rh + 28, 34, gid="t1")
    f.at(18)
    f.card("端口 80", 930, ty + 26, 34, gid="p80")
    f.draw(S.arrow((1010, 240), (1010, 420), color=S.GRAY), gid="fell")
    f.at(18, "数据包")
    f.draw(S.box(70, 420, tw, rh), gid="policy_box")
    f.at(19)
    f.write("策略", 96, 420 + 26, 34, gid="policy", color=S.GRAY)
    f.at(19, "drop")
    f.write("DROP", tx, 420 + 28, 34, gid="policy_drop")
    f.at(19, "遗漏")
    f.draw(S.underline(tx - 6, tx + f.tw("DROP", 34) + 8, 420 + 74), gid="drop_ul")
    f.draw(S.cross(1010, 470, 50), gid="p80_x")
    f.write("拦下", 1062, 448, 34, gid="blocked_w", color=S.RED)

    # ---- 4. stateless vs stateful: conntrack and the states
    ay = (180, 280, 380)
    f.scene()
    f.at(20)
    f.draw(wall(S, 612, 110, 70, 310, rows=2), gid="wall2")
    f.draw(light_laptop(S, 185, 380, 226), gid="c_laptop")
    f.draw(light_server(S, 1150, 410, 120, 290), gid="c_srv")
    f.at(21)
    f.draw(S.table(300, 476, cols=(250, 310, 210), row_h=80, rows=1), gid="ct")
    f.at(21, "表")
    f.write("conntrack", 40, 500, 34, gid="ct_label")
    f.at(22, "协议")
    f.write("协议", 425, 498, 30, gid="ct_p", align="center")
    f.at(22, "地址")
    f.write("地址", 705, 498, 30, gid="ct_a", align="center")
    f.write("端口", 965, 498, 30, gid="ct_port", align="center")
    f.at(23, "第一")
    f.draw(S.arrow((336, ay[0]), (1080, ay[0])), gid="syn")
    f.at(23, "new")
    f.write("NEW", 720, ay[0] - 52, 32, gid="new")
    f.at(24, "回复")
    f.draw(S.arrow((1080, ay[1]), (336, ay[1])), gid="synack")
    f.at(24, "established")
    f.write("ESTABLISHED", 720, ay[1] - 52, 32, gid="est")
    f.at(25, "ICMP")
    f.draw(S.arrow((1080, ay[2]), (336, ay[2]), color=S.GRAY), gid="icmp")
    f.write("RELATED", 720, ay[2] - 52, 32, gid="rel")

    # ---- 5. this lab
    f.scene()
    f.at(26)
    f.draw(wall(S, 110, 100, 90, 180, rows=2), gid="i_wall")
    f.at(26, "无")
    f.write("无状态", 240, 168, 32, gid="l1")
    f.at(26, "再")
    f.draw(S.table(690, 110, cols=(70, 110), row_h=60, rows=2), gid="i_tbl")
    f.write("有状态", 920, 168, 32, gid="l2")
    f.at(27)
    f.draw(gauge(S, 150, 478, 70), gid="i_gauge")
    f.write("限制流量", 244, 428, 32, gid="l3")
    f.at(27, "让")
    for i, y in enumerate((372, 450, 528)):
        f.draw(S.arrow((690, 450), (790, y), head=12), gid=f"i_lb{i}")
        f.draw(S.box(802, y - 30, 70, 60), gid=f"i_srv{i}")
    f.write("分担负载", 920, 428, 32, gid="l4")
