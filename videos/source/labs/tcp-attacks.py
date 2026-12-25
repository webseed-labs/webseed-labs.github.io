"""TCP/IP attacks: connections and the handshake, SYN flooding, forged resets, session hijacking and reverse shells.

Source: labs/tcp-attacks/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "TCP/IP Attack Lab"
POSTER = 4          # hijack and reverse shell

LINES = [
    "In this lab you attack TCP.",                                           # 0
    "A connection is named by two IP addresses and two ports.",              # 1
    "Each side numbers its bytes from a hard-to-guess start.",               # 2
    "A three-way handshake opens it:",                                       # 3
    "the client's SYN, the server's SYN-ACK, the client's ACK.",             # 4
    "Until that last ACK, the connection is half-open,",                     # 5
    "kept in a small queue on the server.",                                  # 6
    "A SYN flood sends SYNs from forged source addresses.",                  # 7
    "The SYN-ACKs go elsewhere, and no ACK comes back.",                     # 8
    "When the queue is full, real clients cannot connect.",                  # 9
    ("A reset, or RST, segment ends a connection at once.",
     "A reset, or R S T, segment ends a connection at once."),               # 10
    "TCP checks only that it fits: the addresses, the ports,",               # 11
    "and a sequence number the receiver will accept.",                       # 12
    "An attacker on the LAN reads them from the packets",                    # 13
    "and forges a reset.",                                                   # 14
    "TLS and SSH cannot stop this: a reset acts on TCP itself.",             # 15
    "Forged data works the same way:",                                       # 16
    "with the right numbers, it passes",                                     # 17
    "as the next bytes from the other side.",                                # 18
    "Telnet takes every byte as the user's, even forged ones.",              # 19
    "A reverse shell gives the attacker many commands:",                     # 20
    "a shell on the victim that connects out",                               # 21
    "to the attacker, where netcat listens.",                                # 22
    "SYN cookies let a server store no half-open connections,",              # 23
    "and TLS or SSH reject injected bytes.",                                 # 24
    "In this lab you flood a server,",                                       # 25
    "reset and hijack telnet sessions,",                                     # 26
    "and turn a hijack into a reverse shell.",                               # 27
]


def pipe(S, x0, x1, y, gap=26):
    """A connection drawn as a pipe: two parallel lines."""
    return S.Shape([S.P([(x0, y - gap / 2), (x1, y - gap / 2 + 1)], "object"),
                    S.P([(x0, y + gap / 2), (x1, y + gap / 2 - 1)], "object")])


def film(f, S):
    # ---- 1. connections, sequence numbers, the handshake
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    f.draw(S.laptop(185, 450, 240), gid="cli")
    f.draw(S.server(1105, 450, 140, 200), gid="srv")
    f.at(1, "and")
    f.write("10.9.0.6:40000", 185, 468, 30, gid="cli_ip", align="center")
    f.at(2)
    f.write("10.9.0.5:23", 1105, 468, 30, gid="srv_ip", align="center")
    f.write("seq 7120", 185, 518, 26, gid="cli_seq", color=S.GRAY, align="center")
    f.write("seq 3391", 1105, 518, 26, gid="srv_seq", color=S.GRAY, align="center")
    f.at(3)
    f.draw(S.arrow((340, 190), (1000, 190)), gid="syn")
    f.write("SYN, seq 7120", 670, 134, 30, gid="syn_l", align="center")
    f.at(4)
    f.draw(S.arrow((1000, 318), (340, 318)), gid="synack")
    f.write("SYN-ACK, seq 3391, ack 7121", 670, 262, 30, gid="synack_l", align="center")
    f.at(4, 6)
    f.draw(S.arrow((340, 446), (1000, 446)), gid="ack")
    f.write("ACK, ack 3392", 670, 390, 30, gid="ack_l", align="center")

    # ---- 2. SYN flooding
    f.scene()
    f.at(5)
    f.draw(S.server(1170, 450, 140, 210), gid="srv2")
    f.at(5, "half")
    q = f.draw(S.table(780, 150, cols=(290,), row_h=62, rows=4), gid="queue", speed=1.3)
    f.write("half-open", 925, 94, 32, gid="q_l", align="center")
    f.at(7)
    f.draw(S.person(430, 604, 220, pose="point_r", face="sly", hat="beanie", facing=1), gid="att")
    f.write("attacker", 336, 430, 32, gid="att_l", color=S.RED, align="right")
    f.at(7, "forged")
    f.draw(S.arrow((530, 470), (766, 352), bend=-0.05, color=S.RED), gid="flood")
    f.write("SYN 1.2.3.4", q["m0_0"][0], q["m0_0"][1] - 15, 30, gid="s1", color=S.RED, align="center")
    f.at(8)
    f.write("SYN 5.6.7.8", q["m1_0"][0], q["m1_0"][1] - 15, 30, gid="s2", color=S.RED, align="center")
    f.write("SYN 9.8.7.6", q["m2_0"][0], q["m2_0"][1] - 15, 30, gid="s3", color=S.RED, align="center")
    f.write("SYN 4.4.2.1", q["m3_0"][0], q["m3_0"][1] - 15, 30, gid="s4", color=S.RED, align="center")
    f.write("full", 925, 418, 34, gid="full", color=S.RED, align="center")
    f.draw(S.arrow((766, 180), (590, 112), bend=0.1, color=S.GRAY), gid="sa1")
    f.write("?", 552, 84, 36, gid="sa1_q", color=S.GRAY)
    f.write("SYN-ACK", 620, 66, 26, gid="sa_l", color=S.GRAY)
    f.at(9)
    f.draw(S.laptop(170, 340, 220), gid="cli2")
    f.write("client", 170, 354, 32, gid="cli2_l", align="center")
    f.draw(S.arrow((300, 262), (766, 262)), gid="cli2_a")
    f.at(9, "cannot")
    f.draw(S.cross(660, 262, 52), gid="cli2_x")

    # ---- 3. forged resets
    f.scene()
    f.at(10)
    f.draw(S.laptop(170, 250, 236), gid="u1")
    f.write("user1", 170, 264, 32, gid="u1_l", align="center")
    f.draw(S.server(1120, 250, 140, 200), gid="vic")
    f.write("victim", 1120, 264, 32, gid="vic_l", align="center")
    f.draw(pipe(S, 300, 1044, 180, gap=40), gid="conn", speed=1.6)
    f.at(11)
    pk = f.draw(S.packet(770, 500, 920, 84, header=[0.3, 0.22, 0.22, 0.26]), gid="pk", speed=1.2)
    f.at(11, "addresses")
    f.write("addresses", pk["f0"][0], 485, 30, gid="pk_a", align="center")
    f.at(11, "ports")
    f.write("ports", pk["f1"][0], 485, 30, gid="pk_p", align="center")
    f.at(12, "sequence")
    f.write("seq", pk["f2"][0], 485, 30, gid="pk_s", align="center")
    f.at(13)
    f.draw(S.person(140, 604, 200, pose="point_r", face="sly", hat="beanie", facing=1), gid="att3")
    f.write("attacker", 140, 340, 30, gid="att3_l", color=S.RED, align="center")
    f.draw(S.arrow((450, 210), (256, 380), bend=0.1), gid="sniff3")
    f.at(14)
    f.write("RST", pk["f3"][0], 485, 30, gid="pk_r", color=S.RED, align="center")
    f.draw(S.arrow((1110, 450), (1080, 314), bend=0.1, color=S.RED), gid="to_vic")
    f.at(15)
    f.draw(S.lock(600, 180, 84), gid="lock3")
    f.write("TLS, SSH", 600, 70, 30, gid="lock3_l", color=S.GRAY, align="center")
    f.at(15, "reset")
    f.draw(S.cross(860, 180, 72), gid="conn_x")

    # ---- 4. session hijacking and a reverse shell
    f.scene()
    f.at(16)
    f.draw(S.laptop(150, 250, 210), gid="u1b")
    f.draw(S.server(760, 256, 120, 180), gid="vicb")
    f.at(16, "same")
    f.draw(pipe(S, 264, 694, 180, gap=64), gid="connb", speed=2.2)
    inj = f.card("rm notes.txt", 420, 470, 28, gid="inj", color=S.RED, box_color=S.RED)
    f.at(17, "passes")
    f.drag(inj, to=(480, 180), dur=1.2)
    f.at(19)
    term = f.draw(S.window(1078, 180, 340, 180, kind="terminal"), gid="term", speed=1.6)
    f.write("$ rm notes.txt", term["body"][0] + 4, term["body"][1] + 18, 30, gid="term_cmd")
    f.draw(S.arrow((834, 180), (900, 180)), gid="to_term")
    f.write("victim", 760, 270, 30, gid="vicb_l", align="center")
    f.write("user1", 150, 262, 30, gid="u1b_l", align="center")
    f.at(20)
    f.draw(S.person(330, 604, 210, pose="point_r", face="sly", hat="beanie", facing=1), gid="att4")
    f.write("attacker", 236, 430, 32, gid="att4_l", color=S.RED, align="right")
    f.draw(S.laptop(590, 604, 220), gid="att4_lap")
    f.write("reverse shell", 860, 440, 32, gid="rev_t", color=S.RED)
    f.at(21, "connects")
    f.draw(S.arrow((850, 330), (720, 500), bend=-0.15, color=S.RED), gid="rev")
    f.at(22, "netcat")
    f.write("nc -l 9090", 724, 556, 30, gid="nc")

    # ---- 5. defences, and this lab
    f.scene()
    f.at(23)
    f.write("Defences", 60, 46, 34, gid="def_t")
    f.draw(S.underline(56, 60 + f.tw("Defences", 34) + 8, 92, color=S.GRAY), gid="def_u")
    f.draw(S.cookie(130, 216, 62), gid="cookie")
    f.write("SYN cookies", 232, 200, 34, gid="ck")
    f.write("This lab", 680, 46, 34, gid="lab_t")
    f.draw(S.underline(676, 680 + f.tw("This lab", 34) + 8, 92, color=S.GRAY), gid="lab_u")
    f.at(24)
    f.draw(S.lock(130, 430, 116), gid="lock5")
    f.write("TLS or SSH", 232, 384, 34, gid="tls")
    inj5 = f.card("rm notes.txt", 248, 448, 28, gid="inj5", color=S.RED, box_color=S.RED)
    f.draw(S.cross(248 + f.tw("rm notes.txt", 28) / 2, 462, 54), gid="inj5_x")
    f.at(25)
    f.write("1  SYN flood", 680, 160, 34, gid="l1")
    f.draw(S.server(1150, 330, 140, 200), gid="l_srv", speed=1.3)
    f.at(26, "hijack")
    f.write("2  reset", 680, 280, 34, gid="l2")
    f.write("3  hijack", 680, 400, 34, gid="l3")
    f.at(27, "reverse")
    f.write("4  reverse shell", 680, 520, 34, gid="l4", color=S.RED)
