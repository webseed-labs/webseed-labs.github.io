"""Mitnick attack: trust by address (rsh, .rhosts), the handshake, blind spoofing, predictable ISNs, the 1994 attack.

Source: labs/mitnick/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "Mitnick Attack Lab"
POSTER = 4          # the 1994 attack

LINES = [
    "In this lab you recreate the Mitnick attack.",                          # 0
    "In 1994, Kevin Mitnick broke into Shimomura's computers",               # 1
    "through weaknesses in TCP and a trusted relationship.",                 # 2
    ("X-Terminal trusted a server, which could run commands on it",
     "X terminal trusted a server, which could run commands on it"),         # 3
    ("with rsh, the remote shell, and no password.",
     "with R S H, the remote shell, and no password."),                      # 4
    ("A .rhosts file lists the hosts trusted this way.",
     "A dot R hosts file lists the hosts trusted this way."),                # 5
    "So the only proof is a connection's source address.",                   # 6
    ("TCP counts bytes from an initial sequence number, or ISN.",
     "TCP counts bytes from an initial sequence number, or I S N."),         # 7
    ("A client's SYN carries its ISN, x.",
     "A client's SYN carries its I S N, x."),                                # 8
    ("The server's SYN+ACK carries its own, y.",
     "The server's SYN ACK carries its own, y."),                            # 9
    "Only an ACK of y plus one opens the connection.",                       # 10
    "Anyone can forge a packet's source address.",                           # 11
    "Say an attacker sends a server a SYN as a trusted host.",               # 12
    "The reply goes to the address's real owner,",                           # 13
    "which never asked for it, so it sends a reset.",                        # 14
    "The attacker never sees y, yet the ACK needs y plus one.",              # 15
    "On the LAN, they may sniff it.",                                        # 16
    "Elsewhere, they must predict it.",                                      # 17
    ("In the 1980s, many systems raised ISNs by fixed steps,",
     "In the 1980s, many systems raised I S Ns by fixed steps,"),            # 18
    "so an attacker could note a few and work out the next one.",            # 19
    "Mitnick silenced the trusted server,",                                  # 20
    ("opened a forged connection from it to X-Terminal,",
     "opened a forged connection from it to X terminal,"),                   # 21
    "and ran a command, never seeing a reply.",                              # 22
    ("Modern systems make ISNs unpredictable,",
     "Modern systems make I S Ns unpredictable,"),                           # 23
    ("and ssh checks keys or passwords, not addresses.",
     "and S S H checks keys or passwords, not addresses."),                  # 24
    "In this lab you mute the trusted server,",                              # 25
    ("forge an rsh session,",
     "forge an R S H session,"),                                             # 26
    ("and plant a backdoor in .rhosts.",
     "and plant a backdoor in dot R hosts."),                                # 27
]


def film(f, S):
    # ---- 1. trust by address: rsh and .rhosts
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    f.write("1994", 230, 130, 34, gid="year", color=S.GRAY, align="center")
    f.draw(S.server(230, 420, 140, 200), gid="ts")
    f.draw(S.monitor(1030, 420, 240), gid="xt")
    f.at(2)
    f.write("server", 230, 434, 32, gid="ts_l", align="center")
    f.write("X-Terminal", 1030, 434, 32, gid="xt_l", align="center")
    f.write("10.9.0.6", 230, 482, 28, gid="ts_ip", color=S.GRAY, align="center")
    f.at(3)
    f.draw(S.arrow((330, 320), (896, 320)), gid="trust")
    f.write("runs commands", 613, 264, 32, gid="trust_l", align="center")
    f.at(4)
    f.write("rsh, no password", 613, 340, 30, gid="rsh_l", color=S.GRAY, align="center")
    f.at(5)
    f.draw(S.document(1040, 116, 190, 116, lines=0), gid="rh")
    f.write(".rhosts", 928, 98, 32, gid="rh_l", align="right")
    f.write("10.9.0.6", 1040, 116, 30, gid="rh_ip", align="center")
    f.at(6)
    pk = f.draw(S.packet(660, 552, 520, 72, header=[0.55, 0.45]), gid="pk1")
    f.write("src 10.9.0.6", pk["f0"][0], 537, 30, gid="pk1_s", align="center")
    f.draw(S.circle(pk["f0"][0], 552, 146, 50), gid="pk1_o")
    f.write("proof", 370, 537, 32, gid="proof", color=S.RED, align="right")

    # ---- 2. sequence numbers and the handshake
    f.scene()
    f.at(7)
    f.draw(S.laptop(185, 450, 240), gid="cli")
    f.draw(S.server(1105, 450, 140, 200), gid="srv")
    f.write("client", 185, 466, 32, gid="cli_l", align="center")
    f.write("server", 1105, 466, 32, gid="srv_l", align="center")
    f.at(8)
    f.write("ISN x", 185, 514, 30, gid="cli_isn", color=S.GRAY, align="center")
    f.draw(S.arrow((340, 190), (1000, 190)), gid="syn")
    f.write("SYN, seq x", 670, 134, 30, gid="syn_l", align="center")
    f.at(9)
    f.write("ISN y", 1105, 514, 30, gid="srv_isn", color=S.GRAY, align="center")
    f.draw(S.arrow((1000, 318), (340, 318)), gid="synack")
    f.write("SYN+ACK, seq y, ack x+1", 670, 262, 30, gid="synack_l", align="center")
    f.at(10)
    f.draw(S.arrow((340, 446), (1000, 446)), gid="ack")
    f.write("ACK, ack y+1", 670, 390, 30, gid="ack_l", align="center")
    f.at(10, "opens")
    f.draw(S.check(1222, 528, 50), gid="open")

    # ---- 3. spoofing blind
    f.scene()
    f.at(11)
    f.draw(S.person(640, 604, 220, pose="point_r", face="sly", hat="beanie", facing=1), gid="att")
    f.write("attacker", 552, 440, 32, gid="att_l", color=S.RED, align="right")
    f.write("src: trusted", 736, 506, 30, gid="att_src", color=S.RED)
    f.at(12)
    f.draw(S.server(1124, 350, 130, 190), gid="xt3")
    f.write("server", 1124, 364, 32, gid="xt3_l", align="center")
    f.at(12, "syn")
    f.draw(S.arrow((738, 478), (1050, 336), color=S.RED), gid="syn3")
    f.write("SYN, seq x", 930, 430, 30, gid="syn3_l", color=S.RED)
    f.at(13)
    f.draw(S.server(170, 310, 130, 190), gid="ts3")
    f.write("trusted", 170, 324, 32, gid="ts3_l", align="center")
    f.draw(S.arrow((1050, 200), (250, 190)), gid="sa3")
    f.write("SYN+ACK, seq y", 650, 136, 30, gid="sa3_l", align="center")
    f.at(14, "so")
    f.draw(S.arrow((250, 262), (1050, 272), color=S.GRAY), gid="rst3")
    f.write("RST", 650, 280, 30, gid="rst3_l", color=S.GRAY, align="center")
    f.at(15)
    f.draw(S.eye(410, 380, 104), gid="eye3")
    f.draw(S.cross(410, 380, 80), gid="eye3_x")
    f.write("y ?", 480, 364, 32, gid="y3", color=S.RED)
    f.at(15, "needs")
    f.write("ACK y+1 ?", 736, 556, 30, gid="ack3", color=S.RED)
    f.at(16)
    f.write("LAN: sniff y", 40, 494, 30, gid="sniff3")
    f.at(17)
    f.write("or predict y", 40, 546, 30, gid="pred3")

    # ---- 4. predictable ISNs, and the attack in 1994
    f.scene()
    f.at(18)
    f.write("ISNs", 60, 24, 30, gid="isn_t", color=S.GRAY)
    q = f.draw(S.table(60, 66, cols=(280,), row_h=60, rows=3), gid="isn_tab", speed=1.3)
    f.write("128,000", q["m0_0"][0], q["m0_0"][1] - 15, 30, gid="i1", align="center")
    f.write("192,000", q["m1_0"][0], q["m1_0"][1] - 15, 30, gid="i2", align="center")
    xt = f.draw(S.monitor(1110, 440, 250), gid="xt4")
    f.write("X-Terminal", 1110, 452, 32, gid="xt4_l", align="center")
    f.at(19)
    f.write("256,000 ?", q["m2_0"][0], q["m2_0"][1] - 15, 30, gid="i3", color=S.RED, align="center")
    f.draw(S.person(600, 604, 220, pose="point_r", face="sly", hat="beanie", facing=1), gid="att4")
    f.write("attacker", 512, 440, 32, gid="att4_l", color=S.RED, align="right")
    f.at(20)
    f.draw(S.server(180, 556, 120, 170), gid="ts4")
    f.write("trusted", 180, 568, 30, gid="ts4_l", align="center")
    f.write("muted", 180, 342, 30, gid="muted", color=S.RED, align="center")
    f.write("src 10.9.0.6", 80, 288, 30, gid="src4", color=S.RED)
    src = ["src4"]
    f.at(21)
    f.drag(src, to=(800, 348), dur=0.9)
    f.at(21, "terminal")
    f.draw(S.arrow((922, 348), (980, 330), color=S.RED), gid="forged4")
    f.at(22)
    f.write("$ touch", 1004, xt["screen"][1] - 40, 30, gid="cmd4")
    f.write("/tmp/xyz", 1004, xt["screen"][1] + 4, 30, gid="cmd4b")
    f.draw(S.arrow((974, 262), (256, 392), bend=0.18, color=S.GRAY), gid="reply4")

    # ---- 5. defences, and this lab
    f.scene()
    f.at(23)
    f.write("Defences", 60, 46, 34, gid="def_t")
    f.draw(S.dice(126, 236, 112), gid="dice")
    f.write("unpredictable ISNs", 222, 218, 34, gid="d1")
    f.at(24)
    f.draw(S.key(126, 452, 140), gid="key")
    f.write("ssh: keys, passwords", 222, 434, 34, gid="d2")
    f.at(25)
    f.write("This lab", 760, 46, 34, gid="lab_t")
    f.write("1  mute the server", 760, 164, 34, gid="l1")
    f.at(26)
    f.write("2  forge rsh", 760, 264, 34, gid="l2")
    f.at(27)
    f.write("3  backdoor", 760, 364, 34, gid="l3", color=S.RED)
    f.draw(S.document(880, 516, 220, 140, lines=0), gid="rh5")
    f.write("+ +", 880, 496, 40, gid="rh5_p", color=S.RED, align="center")
    f.write(".rhosts", 1010, 460, 32, gid="rh5_l")
