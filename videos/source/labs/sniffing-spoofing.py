"""Packet Sniffing and Spoofing: headers, promiscuous mode and filters, raw sockets, sniff-then-spoof, encryption.

Source: labs/sniffing-spoofing/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "Packet Sniffing and Spoofing Lab"
POSTER = 4          # sniff, then spoof

LINES = [
    "In this lab you sniff and spoof packets.",                            # 0
    "Data crosses a LAN in Ethernet frames.",                              # 1
    "A frame carries an IP packet, which carries ICMP, UDP or TCP,",       # 2
    "and each layer puts its header in front.",                            # 3
    "The Ethernet header holds MAC addresses.",                            # 4
    "The IP header holds the source and destination IP addresses.",        # 5
    "Normally, a network card keeps only the frames",                      # 6
    "sent to its own MAC address.",                                        # 7
    "In promiscuous mode, it passes up every frame that reaches it.",      # 8
    "The kernel gives a sniffer a copy of each one.",                      # 9
    "A capture filter in the kernel picks which ones it gets.",            # 10
    "Through an ordinary socket, the kernel writes the headers,",          # 11
    "with your machine's own address as the source.",                      # 12
    "A raw socket lets your program write them itself.",                   # 13
    "It can use any source address it likes.",                             # 14
    "IP cannot check that field.",                                         # 15
    "Replies go to the claimed source.",                                   # 16
    ("Say host A pings 1.2.3.4, which does not exist.",
     "Say host A pings one dot two dot three dot four, which does not exist."),  # 17
    "Your program sniffs its echo request.",                               # 18
    ("It sends an echo reply that seems to come from 1.2.3.4.",
     "It sends an echo reply that seems to come from one dot two dot three dot four."),  # 19
    "Host A gets an answer from a machine that is not there.",             # 20
    "The main defence is encryption:",                                     # 21
    "TLS and SSH hide data from sniffers.",                                # 22
    "They also let each end detect forgery.",                              # 23
    ("In this lab you sniff and spoof with Scapy, then in C,",
     "In this lab you sniff and spoof with Scay-pee, then in C,"),         # 24
    "and catch a telnet password on the way.",                             # 25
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
    f.write("LAN", 640, 536, 30, gid="lan1", color=S.GRAY, align="center")
    f.at(2)
    bar = f.draw(S.packet(640, 324, 1180, 124, header=[0.23, 0.23, 0.23, 0.31]), gid="bar", speed=2.0)
    f.at(2, "packet")
    f.write("Ethernet", bar["f0"][0], 308, 32, gid="l_eth", align="center")
    f.write("IP", bar["f1"][0], 306, 36, gid="l_ip", align="center")
    f.at(2, "ICMP")
    f.write("TCP", bar["f2"][0], 284, 34, gid="l_tcp", align="center")
    f.write("or UDP, ICMP", bar["f2"][0], 330, 26, gid="l_tcp2", color=S.GRAY, align="center")
    f.write("data", bar["f3"][0], 308, 32, gid="l_data", color=S.GRAY, align="center")
    f.at(3)
    f.draw(S.brace(54, 864, 400), gid="hdr_brace")
    f.write("headers", 460, 430, 32, gid="l_hdrs", align="center")
    f.at(4)
    f.write("MAC", bar["f0"][0], 166, 28, gid="n_mac", align="center")
    f.write("addresses", bar["f0"][0], 212, 28, gid="n_mac2", align="center")
    f.at(5)
    f.write("source IP", bar["f1"][0], 166, 28, gid="n_src", align="center")
    f.at(5, "destination")
    f.write("destination IP", bar["f1"][0], 212, 28, gid="n_dst", align="center")

    # ---- 2. sniffing: promiscuous mode, a copy, a filter
    f.scene()
    f.at(6)
    labelled_box(f, S, "network card", 640, 400, 330, 72, 32, gid="nic")
    f.at(6, "keeps")
    f.draw(S.line((40, 584), (1240, 584), role="scenery"), gid="wire2", speed=3.0)
    f.card("B", 220, 510, 32, gid="fB", align="center")
    f.card("me", 640, 510, 32, gid="fMe", align="center")
    f.card("C", 1060, 510, 32, gid="fC", align="center")
    f.at(7, "MAC")
    f.draw(S.arrow((640, 494), (640, 444)), gid="up_me")
    f.at(8)
    f.write("promiscuous mode", 826, 326, 32, gid="promisc", color=S.RED)
    f.at(8, "every")
    f.draw(S.arrow((256, 494), (468, 416), bend=-0.1, color=S.RED), gid="up_B")
    f.draw(S.arrow((1024, 494), (812, 416), bend=0.1, color=S.RED), gid="up_C")
    f.at(9)
    labelled_box(f, S, "kernel", 640, 262, 260, 68, 32, gid="kern")
    f.draw(S.arrow((640, 362), (640, 300)), gid="up_k")
    f.at(9, "copy")
    labelled_box(f, S, "sniffer", 640, 62, 240, 66, 32, gid="snif")
    f.draw(S.arrow((640, 226), (640, 100)), gid="up_s")
    f.write("copy", 584, 148, 30, gid="copy", color=S.GRAY, align="right")
    f.at(10, "filter")
    f.draw(funnel(S, 640, 136, 204, 84), gid="filter")
    f.write("capture filter", 704, 148, 30, gid="l_filter")

    # ---- 3. spoofing with raw sockets
    f.scene()
    f.at(11)
    f.write("ordinary socket", 44, 92, 32, gid="ord")
    pk1 = f.draw(S.packet(910, 120, 580, 80, header=[0.5, 0.5]), gid="pk1", speed=2.5)
    f.at(11, "writes")
    f.write("kernel writes", 44, 140, 28, gid="ord_note", color=S.GRAY)
    f.at(12, "own")
    f.write("src 10.9.0.1", pk1["f0"][0], 105, 30, gid="pk1_src", align="center")
    f.write("data", pk1["f1"][0], 104, 32, gid="pk1_data", color=S.GRAY, align="center")
    f.at(13)
    f.write("raw socket", 44, 252, 32, gid="raw")
    pk2 = f.draw(S.packet(910, 280, 580, 80, header=[0.5, 0.5]), gid="pk2", speed=2.5)
    f.write("data", pk2["f1"][0], 264, 32, gid="pk2_data", color=S.GRAY, align="center")
    f.at(13, "write")
    f.write("you write", 44, 300, 28, gid="raw_note", color=S.GRAY)
    f.draw(S.laptop(350, 560, 206), gid="hA")
    f.at(14, "any")
    f.card("src 10.9.0.6", pk2["f0"][0], 265, 30, gid="forged", box_color=S.RED, align="center")
    f.draw(S.arrow((690, 332), (440, 424), bend=0.1), gid="to_A")
    f.at(15)
    f.write("not checked", 650, 372, 30, gid="nocheck", color=S.RED)
    f.draw(S.laptop(990, 560, 206), gid="hB")
    f.at(16)
    f.write("10.9.0.6", 990, 572, 28, gid="hB_l", align="center")
    f.draw(S.arrow((476, 478), (870, 478), bend=-0.15), gid="reply3")

    # ---- 4. sniff, then spoof
    f.scene()
    f.at(17)
    f.draw(S.laptop(170, 270, 230), gid="A4")
    f.write("host A", 170, 286, 32, gid="A4_l", align="center")
    f.draw(dashed_box(S, 950, 96, 1230, 250, dash=40, gap=18), gid="ghost")
    f.write("1.2.3.4", 1090, 156, 36, gid="ghost_l", align="center")
    f.draw(S.arrow((306, 186), (936, 186)), gid="req")
    f.write("ping", 620, 128, 32, gid="req_l", align="center")
    f.at(18)
    att = f.draw(S.person(720, 604, 230, pose="hold_r", face="sly", hat="beanie", facing=1), gid="att")
    f.at(18, "echo")
    f.write("attacker", 626, 446, 32, gid="att_l", color=S.RED, align="right")
    f.draw(S.arrow((880, 196), (790, 364), bend=-0.1), gid="sniff")
    f.at(19)
    hx, hy = att["hand_r"]
    reply = f.card("src 1.2.3.4", hx + 16, hy - 26, 32, gid="reply", box_color=S.RED)
    f.at(19, "seems")
    f.drag(reply, to=(450, 262), dur=1.2)
    f.at(20, "answer")
    f.draw(S.check(450 + f.tw("src 1.2.3.4", 32) / 2 + 52, 262, 44), gid="ok")
    f.at(20, "not")
    f.draw(S.cross(1090, 172, 84), gid="ghost_x")

    # ---- 5. the defence, and this lab
    f.scene()
    f.at(21)
    f.write("Defence", 60, 46, 34, gid="def_t")
    f.write("encryption", 210, 172, 34, gid="enc")
    f.at(22)
    f.draw(S.lock(120, 204, 110), gid="lock")
    f.write("TLS and SSH", 210, 228, 30, gid="tls", color=S.GRAY)
    f.at(22, "hide")
    f.draw(S.eye(120, 376, 120), gid="eye5")
    f.card("x7#Qz!", 210, 356, 32, gid="garbled", color=S.GRAY)
    f.at(23)
    f.draw(S.warning(120, 518, 104), gid="warn")
    f.write("forgery detected", 210, 498, 32, gid="forg")
    f.at(24)
    f.write("This lab", 700, 46, 34, gid="lab_t")
    f.draw(S.window(960, 340, 580, 380, kind="terminal"), gid="term", speed=2.2)
    f.at(24, "Scay")
    f.write("Scapy", 714, 220, 36, gid="t1")
    f.at(24, 11)
    f.write("then C", 714, 300, 36, gid="t2")
    f.at(25, "telnet")
    f.write("Password: dees", 714, 410, 36, gid="t3", color=S.RED)
