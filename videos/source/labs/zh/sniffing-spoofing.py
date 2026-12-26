"""Packet Sniffing and Spoofing, in Chinese: the English storyboard's layout (../sniffing-spoofing.py), Chinese words.

Source: labs/sniffing-spoofing/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "数据包嗅探与伪造实验"
POSTER = 4          # sniff, then spoof

LINES = [
    "在这个实验里，你要嗅探并伪造数据包。",                            # 0
    "数据装在以太网帧里，穿过局域网。",                                # 1
    "帧里装着 IP 数据包，里面再装着 ICMP、UDP 或 TCP，",              # 2
    "每一层都把自己的头部放在前面。",                                  # 3
    "以太网头部里是 MAC 地址。",                                       # 4
    "IP 头部里是源 IP 地址和目的 IP 地址。",                           # 5
    "通常，网卡只保留那些",                                            # 6
    "发给它自己 MAC 地址的帧。",                                       # 7
    "在混杂模式下，它会把收到的每一帧都交上去。",                      # 8
    "内核会把每一帧复制一份给嗅探器。",                                # 9
    "内核里的捕获过滤器决定它能拿到哪些帧。",                          # 10
    "通过普通套接字，头部由内核来写，",                                # 11
    "源地址就是你这台机器自己的地址。",                                # 12
    "原始套接字让你的程序自己来写头部。",                              # 13
    "它可以随意使用任何源地址。",                                      # 14
    "IP 无法检查这个字段。",                                           # 15
    "回复会发往它声称的源地址。",                                      # 16
    "假设主机 A ping 了 1.2.3.4，而这个地址并不存在。",                # 17
    "你的程序嗅探到它的回显请求，",                                    # 18
    "再发出一个回显应答，看起来来自 1.2.3.4。",                        # 19
    "主机 A 收到了一台并不存在的机器的回复。",                         # 20
    "主要的防御是加密：",                                              # 21
    "TLS 和 SSH 能对嗅探器隐藏数据，",                                 # 22
    "还能让通信双方发现伪造。",                                        # 23
    ("在这个实验里，你先用 Scapy 嗅探和伪造，再用 C，",
     "在这个实验里，你先用 Scay-pee 嗅探和伪造，再用 C，"),            # 24
    "并顺便截获一个 telnet 密码。",                                    # 25
]


def labelled_box(f, S, text, cx, cy, w, h, size=28, gid="b", color=None):
    """A box centred on (cx, cy) with its label centred inside."""
    color = color or S.INK
    f.draw(S.cbox(cx, cy, w, h, color=color), gid=gid)
    f.write(text, cx, cy - size / 2 - 1, size, gid=gid + "_t", align="center")


def funnel(S, cx, top, bottom, w):
    """A filter funnel, wide end down (it collects from below), spout up."""
    mid = top + 0.45 * (bottom - top)
    return S.Shape([S.P([(cx - w / 2, bottom), (cx - 0.1 * w, mid), (cx - 0.1 * w, top)], "object"),
                    S.P([(cx + w / 2, bottom), (cx + 0.1 * w, mid), (cx + 0.1 * w, top)], "object"),
                    S.P(S.arc(cx, bottom, w / 2, 7, 180, 360, 10) + S.arc(cx, bottom, w / 2, 7, 0, 180, 10)[1:], "detail")])


def dashed_box(S, x0, y0, x1, y1, dash=22, gap=12, color=None):
    color = color or S.GRAY
    pts = [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)]
    paths = []
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        import math
        L = math.hypot(bx - ax, by - ay)
        n = int(L // (dash + gap))
        for i in range(n + 1):
            s0 = i * (dash + gap)
            s1 = min(L, s0 + dash)
            if s1 - s0 < 4:
                continue
            paths.append(S.P([(ax + (bx - ax) * s0 / L, ay + (by - ay) * s0 / L),
                              (ax + (bx - ax) * s1 / L, ay + (by - ay) * s1 / L)], "fine", color))
    return S.Shape(paths)


def film(f, S):
    # ---- 1. frames, packets and headers
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    f.draw(S.laptop(150, 600, 206), gid="lapA")
    f.draw(S.laptop(1130, 600, 206), gid="lapB")
    f.draw(S.arrow((268, 585), (1012, 585)), gid="wire1", speed=3.0)
    f.write("局域网", 640, 536, 30, gid="lan1", color=S.GRAY, align="center")
    f.at(2)
    bar = f.draw(S.packet(640, 324, 1180, 124, header=[0.23, 0.23, 0.23, 0.31]), gid="bar", speed=2.0)
    f.at(2, "数据包")
    f.write("以太网", bar["f0"][0], 304, 32, gid="l_eth", align="center")
    f.write("IP", bar["f1"][0], 306, 36, gid="l_ip", align="center")
    f.at(2, "ICMP")
    f.write("TCP", bar["f2"][0], 284, 34, gid="l_tcp", align="center")
    f.write("或 UDP、ICMP", bar["f2"][0], 330, 26, gid="l_tcp2", color=S.GRAY, align="center")
    f.write("数据", bar["f3"][0], 304, 32, gid="l_data", color=S.GRAY, align="center")
    f.at(3)
    f.draw(S.brace(54, 864, 400), gid="hdr_brace")
    f.write("头部", 460, 428, 32, gid="l_hdrs", align="center")
    f.at(4)
    f.write("MAC 地址", bar["f0"][0], 188, 28, gid="n_mac", align="center")
    f.at(5)
    f.write("源 IP", bar["f1"][0], 166, 28, gid="n_src", align="center")
    f.at(5, "目的")
    f.write("目的 IP", bar["f1"][0], 212, 28, gid="n_dst", align="center")

    # ---- 2. sniffing: promiscuous mode, a copy, a filter
    f.scene()
    f.at(6)
    labelled_box(f, S, "网卡", 640, 400, 330, 72, 32, gid="nic")
    f.at(6, "网卡")
    f.draw(S.line((40, 584), (1240, 584), role="scenery"), gid="wire2", speed=3.0)
    f.card("B", 220, 510, 32, gid="fB", align="center")
    f.card("我", 640, 510, 32, gid="fMe", align="center")
    f.card("C", 1060, 510, 32, gid="fC", align="center")
    f.at(7, "MAC")
    f.draw(S.arrow((640, 494), (640, 444)), gid="up_me")
    f.at(8)
    f.write("混杂模式", 826, 324, 32, gid="promisc", color=S.RED)
    f.at(8, "每")
    f.draw(S.arrow((256, 494), (468, 416), bend=-0.1, color=S.RED), gid="up_B")
    f.draw(S.arrow((1024, 494), (812, 416), bend=0.1, color=S.RED), gid="up_C")
    f.at(9)
    labelled_box(f, S, "内核", 640, 262, 260, 68, 32, gid="kern")
    f.draw(S.arrow((640, 362), (640, 300)), gid="up_k")
    f.at(9, "复制")
    labelled_box(f, S, "嗅探器", 640, 62, 240, 66, 32, gid="snif")
    f.draw(S.arrow((640, 226), (640, 100)), gid="up_s")
    f.write("副本", 584, 146, 30, gid="copy", color=S.GRAY, align="right")
    f.at(10, "过滤")
    f.draw(funnel(S, 640, 136, 204, 84), gid="filter")
    f.write("捕获过滤器", 704, 146, 30, gid="l_filter")

    # ---- 3. spoofing with raw sockets
    f.scene()
    f.at(11)
    f.write("普通套接字", 44, 90, 32, gid="ord")
    pk1 = f.draw(S.packet(910, 120, 580, 80, header=[0.5, 0.5]), gid="pk1", speed=2.5)
    f.at(11, "内核")
    f.write("内核来写", 44, 140, 28, gid="ord_note", color=S.GRAY)
    f.write("数据", pk1["f1"][0], 102, 32, gid="pk1_data", color=S.GRAY, align="center")
    f.at(12, "这台机器")
    f.write("src 10.9.0.1", pk1["f0"][0], 105, 30, gid="pk1_src", align="center")
    f.at(13)
    f.write("原始套接字", 44, 250, 32, gid="raw")
    pk2 = f.draw(S.packet(910, 280, 580, 80, header=[0.5, 0.5]), gid="pk2", speed=2.5)
    f.at(13, "自己")
    f.write("数据", pk2["f1"][0], 262, 32, gid="pk2_data", color=S.GRAY, align="center")
    f.write("你来写", 44, 300, 28, gid="raw_note", color=S.GRAY)
    f.at(14)
    f.draw(S.laptop(350, 560, 206), gid="hA")
    f.card("src 10.9.0.6", pk2["f0"][0], 265, 30, gid="forged", box_color=S.RED, align="center")
    f.draw(S.arrow((690, 332), (440, 424), bend=0.1), gid="to_A")
    f.at(15)
    f.write("无法检查", 650, 370, 30, gid="nocheck", color=S.RED)
    f.draw(S.laptop(990, 560, 206), gid="hB")
    f.at(16)
    f.write("10.9.0.6", 990, 572, 28, gid="hB_l", align="center")
    f.draw(S.arrow((476, 478), (870, 478), bend=-0.15), gid="reply3")

    # ---- 4. sniff, then spoof
    f.scene()
    f.at(17)
    f.draw(S.laptop(170, 270, 230), gid="A4")
    f.write("主机 A", 170, 288, 32, gid="A4_l", align="center")
    f.draw(dashed_box(S, 950, 96, 1230, 250, dash=40, gap=18), gid="ghost")
    f.write("1.2.3.4", 1090, 156, 36, gid="ghost_l", align="center")
    f.draw(S.arrow((306, 186), (936, 186)), gid="req")
    f.write("ping", 620, 128, 32, gid="req_l", align="center")
    f.at(18)
    att = f.draw(S.person(720, 604, 230, pose="hold_r", face="sly", hat="beanie", facing=1), gid="att")
    f.at(18, "回显")
    f.write("攻击者", 626, 444, 32, gid="att_l", color=S.RED, align="right")
    f.draw(S.arrow((880, 196), (790, 364), bend=-0.1), gid="sniff")
    f.at(19)
    hx, hy = att["hand_r"]
    reply = f.card("src 1.2.3.4", hx + 16, hy - 26, 32, gid="reply", box_color=S.RED)
    f.at(19, "看")
    f.drag(reply, to=(450, 262), dur=1.2)
    f.at(20, "收到")
    f.draw(S.check(450 + f.tw("src 1.2.3.4", 32) / 2 + 52, 262, 44), gid="ok")
    f.at(20, "存在")
    f.draw(S.cross(1090, 172, 84), gid="ghost_x")

    # ---- 5. the defence, and this lab
    f.scene()
    f.at(21)
    f.write("防御", 60, 46, 34, gid="def_t")
    f.write("加密", 210, 170, 34, gid="enc")
    f.at(22)
    f.draw(S.lock(120, 204, 110), gid="lock")
    f.write("TLS 和 SSH", 210, 228, 30, gid="tls", color=S.GRAY)
    f.at(22, "嗅探器")
    f.draw(S.eye(120, 376, 120), gid="eye5")
    f.card("x7#Qz!", 210, 356, 32, gid="garbled", color=S.GRAY)
    f.at(23)
    f.draw(S.warning(120, 518, 104), gid="warn")
    f.write("发现伪造", 210, 496, 32, gid="forg")
    f.at(24)
    f.write("本实验", 700, 46, 34, gid="lab_t")
    f.draw(S.window(960, 340, 580, 380, kind="terminal"), gid="term", speed=2.2)
    f.at(24, "Scay")
    f.write("Scapy", 714, 220, 36, gid="t1")
    f.at(24, "再")
    f.write("再用 C", 714, 300, 36, gid="t2")
    f.at(25, "telnet")
    f.write("Password: dees", 714, 410, 36, gid="t3", color=S.RED)
