"""ICMP Redirect: routing tables and gateways, a real redirect and the routing cache, a forged one, defences.

Source: labs/icmp-redirect/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "ICMP Redirect Attack Lab"
POSTER = 3          # the forged redirect

LINES = [
    "In this lab you forge an ICMP redirect.",                               # 0
    "Every IP host has a routing table.",                                    # 1
    "Each entry names a network and how to reach it:",                       # 2
    "directly, or via a gateway, a router one step closer.",                 # 3
    "A packet for another network goes to that router, its first hop.",      # 4
    ("Say a LAN has two routers, R1 and R2.",
     "Say a LAN has two routers, R one and R two."),                         # 5
    ("A PC sends a packet for a test server to R1, its gateway.",
     "A PC sends a packet for a test server to R one, its gateway."),        # 6
    ("R1 passes it to R2, the better next hop,",
     "R one passes it to R two, the better next hop,"),                   # 7
    "and sends the PC a redirect, an ICMP message",                          # 8
    ("that names R2 as the new gateway.",
     "that names R two as the new gateway."),                                # 9
    ("Later packets for that server go straight to R2.",
     "Later packets for that server go straight to R two."),             # 10
    "Linux keeps it in its routing cache for about five minutes.",           # 11
    "A victim sends its packets through a router.",                          # 12
    "ICMP has no authentication:",                                           # 13
    "a redirect's source is just a field the sender fills in.",              # 14
    "So an attacker on the LAN can send the victim",                         # 15
    "a redirect that names itself.",                                         # 16
    "The victim's packets for one server now go to the attacker,",           # 17
    "who passes them on to the real router.",                                # 18
    "The connection still works,",                                           # 19
    "but a man in the middle can read, change or drop it.",                  # 20
    "To defend, hosts can ignore redirects,",                                # 21
    "or a firewall can drop them.",                                          # 22
    "With TLS or SSH, a man in the middle",                                  # 23
    "cannot read or change data unnoticed.",                                 # 24
    ("In this lab you forge the redirect with Scapy,",
     "In this lab you forge the redirect with Scay-pee,"),                   # 25
    "then change its messages on the way.",                                  # 26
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
    f.write("host", 190, 572, 30, gid="host_l", align="center")
    f.write("routing table", 70, 100, 30, gid="rt_t")
    f.at(2)
    rt = f.draw(S.table(70, 148, cols=(310, 340), row_h=66, rows=2), gid="rt", speed=2.5)
    f.write("172.16.4.0/24", rt["c0_0"][0], rt["c0_0"][1] + 2, 32, gid="rt_n1")
    f.write("default", rt["c1_0"][0], rt["c1_0"][1] + 2, 32, gid="rt_n2")
    f.at(3)
    f.draw(S.line((50, 560), (900, 560), role="scenery"), gid="lan1", speed=3.0)
    f.write("direct", rt["c0_1"][0], rt["c0_1"][1] + 2, 32, gid="rt_h1")
    f.at(3, "via")
    f.write("via 172.16.4.1", rt["c1_1"][0], rt["c1_1"][1] + 2, 32, gid="rt_h2")
    f.draw(S.router(830, 560, 200), gid="gw")
    f.write("172.16.4.1", 830, 572, 28, gid="gw_l", color=S.GRAY, align="center")
    f.at(4)
    f.draw(S.arrow((326, 470), (720, 470), bend=-0.15), gid="hop")
    f.write("first hop", 523, 360, 32, gid="hop_l", align="center")
    f.draw(S.arrow((944, 516), (1090, 340), bend=-0.1), gid="out")
    f.write("other networks", 1090, 284, 30, gid="out_l", color=S.GRAY, align="center")

    # ---- 2. a real redirect, and the routing cache
    f.scene()
    f.at(5)
    f.draw(S.line((40, 420), (1010, 420), role="scenery"), gid="lan2", speed=2.0)
    labelled_box(f, S, "R1", 520, 386, 120, 64, 32, gid="r1")
    labelled_box(f, S, "R2", 860, 386, 120, 64, 32, gid="r2")
    f.at(6)
    f.draw(S.laptop(160, 420, 210), gid="pc")
    f.write("PC", 160, 432, 32, gid="pc_l", align="center")
    f.at(6, "test")
    f.draw(S.arrow((278, 330), (480, 340), bend=-0.25), gid="to_r1")
    f.draw(S.line((924, 386), (1080, 350), role="detail"), gid="link2")
    f.draw(S.server(1150, 400, 130, 180), gid="srv2")
    f.write("test server", 1140, 172, 30, gid="srv2_l", align="center")
    f.at(7)
    f.draw(S.arrow((560, 340), (820, 340), bend=-0.25), gid="to_r2")
    f.write("better next hop", 690, 436, 28, gid="better", color=S.GRAY, align="center")
    f.at(8, "redirect")
    f.draw(S.arrow((500, 452), (250, 460), bend=-0.3), gid="redir")
    f.card("ICMP redirect: use R2", 380, 536, 30, gid="redir_c", align="center")
    f.at(10)
    f.draw(S.arrow((220, 292), (860, 340), bend=-0.3), gid="later")
    f.card("server via R2", 60, 100, 30, gid="cache")
    f.at(11)
    f.write("cache", 60, 44, 30, gid="cache_t", color=S.GRAY)
    f.draw(S.clock(376, 122, 32), gid="clk")
    f.write("5 min", 424, 106, 30, gid="clk_l", color=S.GRAY)

    # ---- 3. a forged redirect
    f.scene()
    f.at(12)
    f.draw(S.line((40, 330), (920, 330), role="scenery"), gid="lan3", speed=3.0)
    f.draw(S.laptop(170, 330, 210), gid="vic")
    labelled_box(f, S, "router", 740, 298, 160, 64, 30, gid="rtr")
    f.at(13)
    f.write("victim", 170, 342, 32, gid="vic_l", align="center")
    f.write("no authentication", 640, 40, 32, gid="noauth", color=S.RED, align="center")
    f.at(14)
    pk = f.draw(S.packet(950, 530, 600, 72, header=[0.5, 0.5], color=S.RED), gid="forged")
    f.write("src: router", pk["f0"][0], 515, 30, gid="forged_src", color=S.RED, align="center")
    f.write("use: attacker", pk["f1"][0], 515, 30, gid="forged_gw", align="center")
    f.at(15)
    f.draw(S.person(570, 604, 210, pose="point_r", face="sly", hat="beanie", facing=1), gid="att")
    f.at(15, "victim")
    f.drag(["forged", "forged_src", "forged_gw"], to=(520, 156), dur=1.2)
    f.write("attacker", 474, 452, 32, gid="att_l", color=S.RED, align="right")
    f.at(17)
    f.card("server via attacker", 30, 528, 30, gid="cache3", color=S.RED, box_color=S.RED)
    f.draw(S.arrow((300, 356), (512, 430), bend=0.15), gid="v_to_m")
    f.at(18)
    f.draw(S.arrow((626, 420), (720, 340), bend=-0.1), gid="m_to_r")
    f.draw(S.line((822, 298), (1064, 292), role="detail"), gid="link3")
    f.draw(S.server(1130, 380, 130, 180), gid="srv3")
    f.write("server", 1130, 392, 30, gid="srv3_l", align="center")
    f.at(19)
    f.draw(S.check(1130, 150, 48), gid="ok_works")
    f.write("man in the middle", 670, 474, 32, gid="mitm", color=S.RED)
    f.at(20, "middle")
    f.write("read, change, drop", 670, 526, 32, gid="rcd", color=S.RED)

    # ---- 4. defences, and this lab
    f.scene()
    f.at(21)
    f.write("Defences", 60, 46, 34, gid="def_t")
    f.draw(S.envelope(124, 206, 140, 90), gid="env")
    f.draw(S.cross(124, 206, 104), gid="env_x")
    f.write("ignore redirects", 230, 188, 34, gid="ign")
    f.at(22, "firewall")
    f.draw(wall(S, 60, 318, 188, 382, rows=2), gid="fw_w")
    f.write("firewall", 230, 334, 34, gid="fw")
    f.at(23)
    f.draw(S.lock(124, 524, 120), gid="lock")
    f.write("TLS or SSH", 230, 508, 34, gid="tls")
    f.at(24)
    f.card("x7#Qz!", 230 + f.tw("TLS or SSH", 34) + 30, 504, 32, gid="garbled", color=S.GRAY)
    f.at(25)
    f.write("This lab", 720, 46, 34, gid="lab_t")
    f.at(25, "redirect")
    f.card("redirect", 720, 200, 34, gid="lab_r", color=S.RED, box_color=S.RED)
    f.write("with Scapy", 720 + f.tw("redirect", 34) + 48, 204, 32, gid="lab_s", color=S.GRAY)
    f.at(26)
    f.write("hi, I'm Sam", 720, 420, 42, gid="msg")
    f.at(26, "way")
    f.draw(S.strike(S.Shape([S.P([(720 + f.tw("hi, I'm ", 42), 422), (720 + f.tw("hi, I'm Sam", 42), 464)], "fine")]), pad=4), gid="msg_x")
    f.write("AAA", 720 + f.tw("hi, I'm Sam", 42) + 36, 420, 42, gid="msg_a", color=S.RED)
