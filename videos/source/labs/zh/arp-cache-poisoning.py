"""ARP Cache Poisoning, in Chinese: the English storyboard's layout (../arp-cache-poisoning.py), Chinese words.

Source: labs/arp-cache-poisoning/learn.md (concepts) and tasks/ (what the lab asks).
"""
TITLE = "ARP 缓存投毒"
POSTER = 2          # the poster is the completed page of scene 2 (the poisoned cache)

# One caption cue per entry: "text", or ("caption", "spoken") where the voice needs a different spelling.
LINES = [
    "在这个实验里，你要攻击 ARP，也就是地址解析协议。",                  # 0
    "一块网卡有两个地址。",                                              # 1
    "IP 地址让数据包穿过一个个网络，",                                   # 2
    "MAC 地址则在本地网络里标识这块网卡。",                              # 3
    "在局域网里，帧是按 MAC 地址投递的。",                               # 4
    "所以 A 要发给 B 之前，会先广播一个问题：",                          # 5
    "谁拥有 10.9.0.6？",                                                 # 6
    "B 用自己的 MAC 地址回答，",                                         # 7
    "A 把答案存进它的 ARP 缓存。",                                       # 8
    "可是 ARP 没有任何认证。",                                           # 9
    "局域网上的任何主机，都能声称自己拥有任何 IP 地址。",                # 10
    "于是攻击者 M 给 A 发了一个伪造的回复，",                            # 11
    "A 的缓存就把 B 的地址对应到了 M 的 MAC。",                          # 12
    "这就是 ARP 缓存投毒。",                                             # 13
    "如果把通信双方的缓存都投毒，",                                      # 14
    "A 和 B 之间的每个数据包都会经过 M。",                               # 15
    "M 像路由器一样把它们转发出去，",                                    # 16
    "还能在途中读取、篡改或丢弃它们。",                                  # 17
    "真实的 ARP 消息会修复缓存，",                                       # 18
    "所以 M 要不停地发送伪造的消息。",                                   # 19
    ("静态表项、交换机检查和 arpwatch 都能帮助保护局域网，",
     "静态表项、交换机检查和 ARP watch 都能帮助保护局域网，"),           # 20
    "而 TLS 这样的加密",                                                 # 21
    "能让 M 无法读取或篡改你的数据。",                                   # 22
    ("在这个实验里，你会用 Scapy 伪造 ARP 消息，",
     "在这个实验里，你会用 Scay-pee 伪造 ARP 消息，"),                   # 23
    "再分别对 telnet 和 netcat 会话发动中间人攻击。",                    # 24
]


def film(f, S):
    # ---- 1. two addresses
    f.scene()
    f.at(0)
    f.title()
    f.at(1, "网卡")
    f.draw(S.laptop(290, 470, 260, lines=2), gid="laptop1")
    f.at(2, "IP")
    f.write("IP", 500, 196, 34, gid="ip_label")
    ipx = 500 + f.tw("IP", 34) + 26
    f.write("10.9.0.5", ipx, 196, 34, gid="ip_value")
    f.at(2, "穿过")
    f.draw(S.cloud(1100, 196, 240), gid="cloud")
    f.draw(S.arrow((ipx + f.tw("10.9.0.5", 34) + 22, 214), (965, 208), bend=0.12), gid="ip_arrow")
    f.write("其他网络", 1100, 266, 24, gid="cloud_label", color=S.GRAY, align="center")
    f.at(3, "MAC")
    f.write("MAC", 500, 330, 34, gid="mac_label")
    macx = 500 + f.tw("MAC", 34) + 26
    f.write("3c:22:fb:10:9a:01", macx, 334, 30, gid="mac_value")
    f.at(3, "本地")
    f.draw(S.switch(1040, 560, 240), gid="switch")
    f.draw(S.curve([(430, 462), (660, 520), (912, 534)]), gid="lan_wire")
    f.write("局域网", 650, 540, 28, gid="lan_label", color=S.GRAY)
    f.at(4, "投递")
    f.draw(S.underline(macx - 4, macx + f.tw("3c:22:fb:10:9a:01", 30) + 6, 376), gid="mac_underline")

    # ---- 2. ask and answer, keep it in the cache; then the same cache, poisoned
    f.scene()
    f.at(5)
    f.draw(S.laptop(230, 330, 190), gid="A")
    f.write("A", 128, 352, 30, gid="A_name")
    f.draw(S.laptop(1050, 330, 190), gid="B")
    f.write("B", 948, 352, 30, gid="B_name")
    f.at(5, "广播")
    f.draw(S.arrow((342, 212), (962, 224), bend=-0.15), gid="ask1")
    f.at(6)
    f.write("谁拥有 10.9.0.6？", 640, 64, 34, gid="question", align="center")
    f.write("10.9.0.6", 988, 358, 24, gid="B_ip", color=S.GRAY)
    f.draw(S.monitor(620, 330, 110), gid="host1")
    f.draw(S.arrow((338, 236), (598, 228), bend=-0.10), gid="ask0")
    f.write("10.9.0.5", 168, 358, 24, gid="A_ip", color=S.GRAY)
    f.draw(S.box(40, 414, 470, 186, role="object"), gid="cache")
    f.write("A 的 ARP 缓存", 58, 428, 24, gid="cache_title", color=S.GRAY)
    f.at(7, "回答")
    reply = f.card("10.9.0.6 是 B 的 MAC", 770, 420, 24, gid="reply")
    f.at(8, "存进")
    f.drag(reply, to=(275, 494), dur=1.1)

    f.at(9, "认证")
    f.write("没有认证", 640, 136, 30, gid="noauth", align="center", color=S.RED)
    f.at(10, "主机")
    f.draw(S.person(940, 600, 190, pose="point_l", face="sly", hat="beanie", facing=-1), gid="M")
    f.at(10, "声称")
    f.write("M", 1000, 424, 32, gid="M_name", color=S.RED)
    f.write("10.9.0.105", 1000, 464, 24, gid="M_ip", color=S.GRAY)
    f.at(11)
    forged = f.card("10.9.0.6 是 M 的 MAC", 500, 474, 24, gid="forged", color=S.INK, box_color=S.RED)
    f.at(12)
    f.drag(forged, to=(275, 556), dur=1.2)
    f.at(12, "MAC")
    # strike B's MAC in the first entry (the card centred on x=275)
    row_w = f.tw("10.9.0.6 是 B 的 MAC", 24)
    x0 = 275 - row_w / 2 + f.tw("10.9.0.6 是 ", 24) - 4
    f.draw(S.line((x0, 497), (275 + row_w / 2 + 6, 495), role="detail", color=S.RED), gid="strike_b")
    f.at(13, "投毒")
    f.write("中毒了！", 560, 540, 32, gid="poisoned", color=S.RED)

    # ---- 3. man in the middle
    f.scene()
    f.at(14)
    f.draw(S.laptop(180, 250, 180), gid="A4")
    f.write("A", 84, 272, 30, gid="A4_name")
    f.draw(S.laptop(1100, 250, 180), gid="B4")
    f.write("B", 1176, 272, 30, gid="B4_name")
    f.at(14, "双方")
    f.draw(S.person(640, 600, 190, pose="arms_up", face="sly", hat="beanie"), gid="M4")
    f.write("M", 690, 548, 32, gid="M4_name", color=S.RED)
    f.at(14, "投毒")
    f.draw(S.arrow((596, 500), (262, 300), bend=-0.16, color=S.RED), gid="poisonA")
    f.draw(S.arrow((684, 500), (1018, 300), bend=0.16, color=S.RED), gid="poisonB")
    f.at(15, "每个")
    f.draw(S.arrow((272, 208), (600, 396), bend=-0.22), gid="a_to_m")
    f.draw(S.arrow((680, 396), (1008, 208), bend=-0.22), gid="m_to_b")
    f.draw(S.envelope(452, 266, 64, 42), gid="pkt1")
    f.at(16, "转发")
    f.write("转发", 640, 290, 28, gid="fwd", align="center")
    f.at(17, "读取")
    f.draw(S.eye(170, 500, 90), gid="eye")
    f.write("读取", 136, 548, 28, gid="w_read")
    f.at(17, "篡改")
    f.write("篡改", 940, 496, 28, gid="w_change")
    f.at(17, "丢弃")
    f.write("丢弃", 940, 546, 28, gid="w_drop")
    f.draw(S.cross(940 + f.tw("丢弃", 28) + 28, 560, 26), gid="drop_x")
    f.at(18)
    f.write("真实的 ARP 回复会修复缓存", 640, 50, 26, gid="genuine", align="center", color=S.GRAY)
    f.at(19)
    f.draw(S.arc_arrow(560, 134, 30, 200, 520, color=S.RED), gid="loop")
    f.write("一遍遍地伪造", 604, 120, 26, gid="again", color=S.RED)

    # ---- 4. defences, and this lab
    f.scene()
    f.at(20)
    f.write("防御", 80, 56, 34, gid="def_title")
    f.draw(S.underline(76, 80 + f.tw("防御", 34) + 8, 100, color=S.GRAY), gid="def_line")
    f.draw(S.lock(124, 172, 64), gid="d1_icon")
    f.write("静态表项", 220, 156, 34, gid="d1")
    f.at(20, "交换机")
    f.draw(S.switch(124, 296, 130), gid="d2_icon")
    f.write("交换机检查", 220, 276, 34, gid="d2")
    f.at(20, "arp")
    f.draw(S.magnifier(128, 400, 74), gid="d3_icon")
    f.write("arpwatch", 220, 396, 34, gid="d3")
    f.at(21, "加密")
    f.draw(S.shield(124, 526, 72), gid="d4_icon")
    f.write("TLS 和 SSH", 220, 516, 34, gid="d4")
    f.at(23)
    f.write("本实验", 740, 56, 34, gid="lab_title")
    f.draw(S.underline(736, 740 + f.tw("本实验", 34) + 8, 100, color=S.GRAY), gid="lab_line")
    f.draw(S.person(1120, 600, 136, pose="wave", face="happy"), gid="you")
    f.at(23, "伪造")
    f.write("1  伪造 ARP 回复", 740, 156, 34, gid="t1")
    f.at(24)
    f.write("2  telnet 中间人", 740, 276, 34, gid="t2")
    f.at(24, "netcat")
    f.write("3  netcat 中间人", 740, 396, 34, gid="t3")
