"""ARP Cache Poisoning: what ARP does, why it trusts anyone, poisoning, MITM, defences.

Source: labs/arp-cache-poisoning/learn.md (concepts) and tasks/ (what the lab asks).
"""
TITLE = "ARP Cache Poisoning"
POSTER = 2          # the poster is the completed page of scene 2 (the poisoned cache)

# One caption cue per entry: "text", or ("caption", "spoken") where the voice needs a different spelling.
LINES = [
    "In this lab you attack ARP, the Address Resolution Protocol.",       # 0
    "A network card has two addresses.",                                   # 1
    "Its IP address carries a packet across networks.",                    # 2
    "Its MAC address names the card on its own local network.",            # 3
    "On a LAN, frames are delivered by MAC address.",                      # 4
    "So before A can send to B, it broadcasts a question:",                # 5
    ("who has 10.9.0.6?", "who has ten dot nine dot zero dot six?"),       # 6
    "B answers with its MAC address,",                                     # 7
    "and A keeps the answer in its ARP cache.",                            # 8
    "But ARP has no authentication.",                                      # 9
    "Any host on the LAN can claim any IP address.",                       # 10
    "So the attacker, M, sends A a forged reply,",                         # 11
    "and A's cache now maps B's address to M's MAC.",                      # 12
    "That is ARP cache poisoning.",                                        # 13
    "Poison both ends of a conversation,",                                 # 14
    "and every packet between A and B goes through M.",                    # 15
    "M forwards each one, as a router would,",                             # 16
    "and can read, change or drop it on the way.",                         # 17
    "Genuine messages can repair the caches,",                             # 18
    "so M keeps sending forged ones.",                                     # 19
    ("Static entries, switch checks and arpwatch help defend a LAN,",
     "Static entries, switch checks and arp watch help defend a LAN,"),    # 20
    "and encryption like TLS",                                             # 21
    "keeps M from reading or changing your data.",                         # 22
    ("In this lab you forge ARP messages with Scapy,", "In this lab you forge ARP messages with Scay-pee,"),  # 23
    "then sit in the middle of a telnet and a netcat session.",            # 24
]


def film(f, S):
    # ---- 1. two addresses
    f.scene()
    f.at(0)
    f.title()
    f.at(1, "network")
    f.draw(S.laptop(290, 470, 260, lines=2), gid="laptop1")
    f.at(2, "IP")
    f.write("IP", 500, 196, 34, gid="ip_label")
    ipx = 500 + f.tw("IP", 34) + 26
    f.write("10.9.0.5", ipx, 196, 34, gid="ip_value")
    f.at(2, "across")
    f.draw(S.cloud(1100, 196, 240), gid="cloud")
    f.draw(S.arrow((ipx + f.tw("10.9.0.5", 34) + 22, 214), (965, 208), bend=0.12), gid="ip_arrow")
    f.write("other networks", 1100, 266, 24, gid="cloud_label", color=S.GRAY, align="center")
    f.at(3, "MAC")
    f.write("MAC", 500, 330, 34, gid="mac_label")
    macx = 500 + f.tw("MAC", 34) + 26
    f.write("3c:22:fb:10:9a:01", macx, 334, 30, gid="mac_value")
    f.at(3, "local")
    f.draw(S.switch(1040, 560, 240), gid="switch")
    f.draw(S.curve([(430, 462), (660, 520), (912, 534)]), gid="lan_wire")
    f.write("LAN", 650, 540, 28, gid="lan_label", color=S.GRAY)
    f.at(4, "delivered")
    f.draw(S.underline(macx - 4, macx + f.tw("3c:22:fb:10:9a:01", 30) + 6, 376), gid="mac_underline")

    # ---- 2. ask and answer, keep it in the cache; then the same cache, poisoned
    f.scene()
    f.at(5)
    f.draw(S.laptop(230, 330, 190), gid="A")
    f.write("A", 128, 352, 30, gid="A_name")
    f.draw(S.laptop(1050, 330, 190), gid="B")
    f.write("B", 948, 352, 30, gid="B_name")
    f.at(5, "broadcasts")
    f.draw(S.arrow((342, 212), (962, 224), bend=-0.15), gid="ask1")
    f.at(6)
    f.write("Who has 10.9.0.6?", 640, 64, 34, gid="question", align="center")
    f.write("10.9.0.6", 988, 358, 24, gid="B_ip", color=S.GRAY)
    f.draw(S.monitor(620, 330, 110), gid="host1")
    f.draw(S.arrow((338, 236), (598, 228), bend=-0.10), gid="ask0")
    f.write("10.9.0.5", 168, 358, 24, gid="A_ip", color=S.GRAY)
    f.draw(S.box(40, 414, 470, 186, role="object"), gid="cache")
    f.write("A's ARP cache", 58, 428, 24, gid="cache_title", color=S.GRAY)
    f.at(7, "answers")
    reply = f.card("10.9.0.6 is at B's MAC", 770, 420, 24, gid="reply")
    f.at(8, "keeps")
    f.drag(reply, to=(275, 494), dur=1.1)

    f.at(9, "authentication")
    f.write("no authentication", 640, 136, 30, gid="noauth", align="center", color=S.RED)
    f.at(10, "host")
    f.draw(S.person(940, 600, 190, pose="point_l", face="sly", hat="beanie", facing=-1), gid="M")
    f.at(10, "claim")
    f.write("M", 1000, 424, 32, gid="M_name", color=S.RED)
    f.write("10.9.0.105", 1000, 464, 24, gid="M_ip", color=S.GRAY)
    f.at(11)
    forged = f.card("10.9.0.6 is at M's MAC", 500, 474, 24, gid="forged", color=S.INK, box_color=S.RED)
    f.at(12)
    f.drag(forged, to=(275, 556), dur=1.2)
    f.at(12, "M's")
    # strike B's MAC in the first entry (the card centred on x=275)
    row_w = f.tw("10.9.0.6 is at B's MAC", 24)
    x0 = 275 - row_w / 2 + f.tw("10.9.0.6 is at ", 24) - 4
    f.draw(S.line((x0, 497), (275 + row_w / 2 + 6, 495), role="detail", color=S.RED), gid="strike_b")
    f.at(13, "poisoning")
    f.write("poisoned!", 540, 540, 32, gid="poisoned", color=S.RED)

    # ---- 3. man in the middle
    f.scene()
    f.at(14)
    f.draw(S.laptop(180, 250, 180), gid="A4")
    f.write("A", 84, 272, 30, gid="A4_name")
    f.draw(S.laptop(1100, 250, 180), gid="B4")
    f.write("B", 1176, 272, 30, gid="B4_name")
    f.at(14, "both")
    f.draw(S.person(640, 600, 190, pose="arms_up", face="sly", hat="beanie"), gid="M4")
    f.write("M", 690, 548, 32, gid="M4_name", color=S.RED)
    f.at(14, "conversation")
    f.draw(S.arrow((596, 500), (262, 300), bend=-0.16, color=S.RED), gid="poisonA")
    f.draw(S.arrow((684, 500), (1018, 300), bend=0.16, color=S.RED), gid="poisonB")
    f.at(15, "every")
    f.draw(S.arrow((272, 208), (600, 396), bend=-0.22), gid="a_to_m")
    f.draw(S.arrow((680, 396), (1008, 208), bend=-0.22), gid="m_to_b")
    f.draw(S.envelope(452, 266, 64, 42), gid="pkt1")
    f.at(16, "forwards")
    f.write("forwards", 640, 290, 28, gid="fwd", align="center")
    f.at(17, "read")
    f.draw(S.eye(170, 500, 90), gid="eye")
    f.write("read", 136, 548, 28, gid="w_read")
    f.at(17, "change")
    f.write("change", 940, 496, 28, gid="w_change")
    f.at(17, "drop")
    f.write("drop", 940, 546, 28, gid="w_drop")
    f.draw(S.cross(940 + f.tw("drop", 28) + 28, 560, 26), gid="drop_x")
    f.at(18)
    f.write("real ARP replies fix the caches", 640, 50, 26, gid="genuine", align="center", color=S.GRAY)
    f.at(19)
    f.draw(S.arc_arrow(560, 134, 30, 200, 520, color=S.RED), gid="loop")
    f.write("forge again and again", 604, 120, 26, gid="again", color=S.RED)

    # ---- 4. defences, and this lab
    f.scene()
    f.at(20)
    f.write("Defences", 80, 56, 34, gid="def_title")
    f.draw(S.underline(76, 80 + f.tw("Defences", 34) + 8, 100, color=S.GRAY), gid="def_line")
    f.draw(S.lock(124, 172, 64), gid="d1_icon")
    f.write("static entries", 220, 156, 34, gid="d1")
    f.at(20, "switch")
    f.draw(S.switch(124, 296, 130), gid="d2_icon")
    f.write("switch checks", 220, 276, 34, gid="d2")
    f.at(20, "arp")
    f.draw(S.magnifier(128, 400, 74), gid="d3_icon")
    f.write("arpwatch", 220, 396, 34, gid="d3")
    f.at(21, "encryption")
    f.draw(S.shield(124, 526, 72), gid="d4_icon")
    f.write("TLS and SSH", 220, 516, 34, gid="d4")
    f.at(23)
    f.write("This lab", 740, 56, 34, gid="lab_title")
    f.draw(S.underline(736, 740 + f.tw("This lab", 34) + 8, 100, color=S.GRAY), gid="lab_line")
    f.draw(S.person(1120, 600, 136, pose="wave", face="happy"), gid="you")
    f.at(23, "forge")
    f.write("1  forge ARP replies", 740, 156, 34, gid="t1")
    f.at(24)
    f.write("2  MITM on telnet", 740, 276, 34, gid="t2")
    f.at(24, "netcat")
    f.write("3  MITM on netcat", 740, 396, 34, gid="t3")
