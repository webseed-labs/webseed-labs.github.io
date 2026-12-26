"""ICMP Redirect, in Chinese: the English storyboard's layout (../icmp-redirect.py), Chinese words.

Source: labs/icmp-redirect/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "ICMP 重定向攻击实验"
POSTER = 3          # the forged redirect

LINES = [
    "在这个实验里，你要伪造 ICMP 重定向消息。",                         # 0
    "每台 IP 主机都有一张路由表。",                                     # 1
    "每个表项写着一个网络，以及怎样到达它：",                           # 2
    "直接到达，或经过网关，即离目标更近一步的路由器。",                 # 3
    "发往别的网络的数据包交给这个路由器，即第一跳。",                   # 4
    ("假设局域网里有两个路由器：R1 和 R2。", "假设局域网里有两个路由器：R 1 和 R 2。"),  # 5
    ("一台 PC 把发往测试服务器的数据包交给它的网关 R1。",
     "一台 PC 把发往测试服务器的数据包交给它的网关 R 1。"),             # 6
    ("R1 把它转给更好的下一跳 R2，", "R 1 把它转给更好的下一跳 R 2，"),  # 7
    "并给 PC 发一条重定向，也就是一条 ICMP 消息，",                     # 8
    ("指明 R2 是新的网关。", "指明 R 2 是新的网关。"),                  # 9
    ("之后发往那台服务器的数据包就直接交给 R2。",
     "之后发往那台服务器的数据包就直接交给 R 2。"),                     # 10
    "Linux 会把它在路由缓存里保留大约五分钟。",                         # 11
    "受害者通过一个路由器发送数据包。",                                 # 12
    "ICMP 没有认证：",                                                  # 13
    "重定向的源地址，只是发送方自己填的一个字段。",                     # 14
    "所以局域网上的攻击者可以给受害者",                                 # 15
    "发一条指向自己的重定向。",                                         # 16
    "现在，受害者发往某台服务器的数据包会交给攻击者，",                 # 17
    "攻击者再把它们转给真正的路由器。",                                 # 18
    "连接照样能用，",                                                   # 19
    "但中间人可以读取、篡改或丢弃它。",                                 # 20
    "要防御，主机可以忽略重定向，",                                     # 21
    "或者由防火墙丢弃它们。",                                           # 22
    "有了 TLS 或 SSH，中间人",                                          # 23
    "就无法不被察觉地读取或篡改数据。",                         # 24
    ("在这个实验里，你用 Scapy 伪造重定向。", "在这个实验里，你用 Scay-pee 伪造重定向。"),  # 25
    "然后在途中篡改它的消息。",                                         # 26
]


def labelled_box(f, S, text, cx, cy, w, h, size=26, gid="b", color=None):
    """A box centred on (cx, cy) with its label centred inside."""
    color = color or S.INK
    f.draw(S.cbox(cx, cy, w, h, color=color), gid=gid)
    f.write(text, cx, cy - size / 2 - 1, size, gid=gid + "_t", align="center", color=color)


def wall(S, x0, y0, x1, y1, rows=3):
    """A small brick wall (a firewall)."""
    p = [S.P(S.rect_path(x0, y0, x1, y1, 3), "object")]
    rh = (y1 - y0) / rows
    for i in range(1, rows):
        p.append(S.P([(x0 + 2, y0 + i * rh), (x1 - 2, y0 + i * rh + 0.5)], "fine"))
    for i in range(rows):
        xs = [(x0 + x1) / 2] if i % 2 == 0 else [x0 + (x1 - x0) * 0.25, x0 + (x1 - x0) * 0.75]
        for x in xs:
            p.append(S.P([(x, y0 + i * rh + 2), (x + 0.4, y0 + (i + 1) * rh - 2)], "fine"))
    return S.Shape(p)


def film(f, S):
    # ---- 1. routing tables and gateways
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    f.draw(S.laptop(190, 560, 220), gid="host")
    f.write("主机", 190, 564, 28, gid="host_l", align="center")
    f.write("路由表", 70, 98, 30, gid="rt_t")
    f.at(2)
    rt = f.draw(S.table(70, 148, cols=(310, 340), row_h=66, rows=2), gid="rt", speed=2.5)
    f.write("172.16.4.0/24", rt["c0_0"][0], rt["c0_0"][1] + 2, 32, gid="rt_n1")
    f.write("默认", rt["c1_0"][0], rt["c1_0"][1], 32, gid="rt_n2")
    f.at(3)
    f.draw(S.line((50, 560), (900, 560), role="scenery"), gid="lan1", speed=3.0)
    f.write("直接", rt["c0_1"][0], rt["c0_1"][1], 32, gid="rt_h1")
    f.at(3, "经过")
    f.write("经 172.16.4.1", rt["c1_1"][0], rt["c1_1"][1] + 2, 32, gid="rt_h2")
    f.draw(S.router(830, 560, 200), gid="gw")
    f.write("172.16.4.1", 830, 572, 28, gid="gw_l", color=S.GRAY, align="center")
    f.at(4)
    f.draw(S.arrow((326, 470), (720, 470), bend=-0.15), gid="hop")
    f.write("第一跳", 523, 358, 32, gid="hop_l", align="center")
    f.draw(S.arrow((944, 516), (1090, 340), bend=-0.1), gid="out")
    f.write("其他网络", 1090, 282, 30, gid="out_l", color=S.GRAY, align="center")

    # ---- 2. a real redirect, and the routing cache
    f.scene()
    f.at(5)
    f.draw(S.line((40, 420), (1010, 420), role="scenery"), gid="lan2", speed=2.0)
    labelled_box(f, S, "R1", 520, 386, 120, 64, 32, gid="r1")
    labelled_box(f, S, "R2", 860, 386, 120, 64, 32, gid="r2")
    f.at(6)
    f.draw(S.laptop(160, 420, 210), gid="pc")
    f.write("PC", 160, 432, 32, gid="pc_l", align="center")
    f.at(6, "测试")
    f.draw(S.arrow((278, 330), (480, 340), bend=-0.25), gid="to_r1")
    f.draw(S.line((924, 386), (1080, 350), role="detail"), gid="link2")
    f.draw(S.server(1150, 400, 130, 180), gid="srv2")
    f.write("测试服务器", 1140, 170, 30, gid="srv2_l", align="center")
    f.at(7)
    f.draw(S.arrow((560, 340), (820, 340), bend=-0.25), gid="to_r2")
    f.write("更好的下一跳", 690, 434, 28, gid="better", color=S.GRAY, align="center")
    f.at(8, "重")
    f.draw(S.arrow((500, 452), (250, 460), bend=-0.3), gid="redir")
    f.card("ICMP 重定向：改用 R2", 380, 536, 30, gid="redir_c", align="center")
    f.at(10)
    f.draw(S.arrow((220, 292), (860, 340), bend=-0.3), gid="later")
    f.card("服务器经 R2", 60, 100, 30, gid="cache")
    f.at(11)
    f.write("缓存", 60, 42, 30, gid="cache_t", color=S.GRAY)
    f.draw(S.clock(60 + f.tw("服务器经 R2", 30) + 76, 122, 32), gid="clk")
    f.write("5 分钟", 60 + f.tw("服务器经 R2", 30) + 124, 106, 30, gid="clk_l", color=S.GRAY)

    # ---- 3. a forged redirect
    f.scene()
    f.at(12)
    f.draw(S.line((40, 330), (920, 330), role="scenery"), gid="lan3", speed=3.0)
    f.draw(S.laptop(170, 330, 210), gid="vic")
    labelled_box(f, S, "路由器", 740, 298, 160, 64, 30, gid="rtr")
    f.at(13)
    f.write("受害者", 170, 344, 32, gid="vic_l", align="center")
    f.write("没有认证", 640, 40, 32, gid="noauth", color=S.RED, align="center")
    f.at(14)
    pk = f.draw(S.packet(950, 530, 600, 72, header=[0.5, 0.5], color=S.RED), gid="forged")
    f.write("src：路由器", pk["f0"][0], 514, 30, gid="forged_src", color=S.RED, align="center")
    f.write("网关：攻击者", pk["f1"][0], 514, 30, gid="forged_gw", align="center")
    f.at(15)
    f.draw(S.person(570, 604, 210, pose="point_r", face="sly", hat="beanie", facing=1), gid="att")
    f.at(15, "受害者")
    f.drag(["forged", "forged_src", "forged_gw"], to=(520, 156), dur=1.2)
    f.write("攻击者", 474, 450, 32, gid="att_l", color=S.RED, align="right")
    f.at(17)
    f.card("服务器经攻击者", 30, 528, 30, gid="cache3", color=S.RED, box_color=S.RED)
    f.draw(S.arrow((300, 356), (512, 430), bend=0.15), gid="v_to_m")
    f.at(18)
    f.draw(S.arrow((626, 420), (720, 340), bend=-0.1), gid="m_to_r")
    f.draw(S.line((822, 298), (1064, 292), role="detail"), gid="link3")
    f.draw(S.server(1130, 380, 130, 180), gid="srv3")
    f.write("服务器", 1130, 394, 30, gid="srv3_l", align="center")
    f.at(19)
    f.draw(S.check(1130, 150, 48), gid="ok_works")
    f.write("中间人", 670, 472, 32, gid="mitm", color=S.RED)
    f.at(20, "中间人")
    f.write("读取、篡改、丢弃", 670, 524, 32, gid="rcd", color=S.RED)

    # ---- 4. defences, and this lab
    f.scene()
    f.at(21)
    f.write("防御", 60, 46, 34, gid="def_t")
    f.draw(S.envelope(124, 206, 140, 90), gid="env")
    f.draw(S.cross(124, 206, 104), gid="env_x")
    f.write("忽略重定向", 230, 186, 34, gid="ign")
    f.at(22, "防火墙")
    f.draw(wall(S, 60, 318, 188, 382, rows=2), gid="fw_w")
    f.write("防火墙", 230, 332, 34, gid="fw")
    f.at(23)
    f.draw(S.lock(124, 524, 120), gid="lock")
    f.write("TLS 或 SSH", 230, 508, 34, gid="tls")
    f.at(24)
    f.card("x7#Qz!", 230 + f.tw("TLS 或 SSH", 34) + 30, 504, 32, gid="garbled", color=S.GRAY)
    f.at(25)
    f.write("本实验", 720, 46, 34, gid="lab_t")
    f.at(25, "用")
    f.card("重定向", 720, 200, 34, gid="lab_r", color=S.RED, box_color=S.RED)
    f.write("用 Scapy", 720 + f.tw("重定向", 34) + 48, 204, 32, gid="lab_s", color=S.GRAY)
    f.at(26)
    f.write("你好，我是 Sam", 720, 420, 38, gid="msg")
    f.at(26, "篡改")
    f.draw(S.strike(S.Shape([S.P([(720 + f.tw("你好，我是 ", 38), 422), (720 + f.tw("你好，我是 Sam", 38), 460)], "fine")]), pad=4), gid="msg_x")
    f.write("AAA", 720 + f.tw("你好，我是 Sam", 38) + 32, 420, 38, gid="msg_a", color=S.RED)
