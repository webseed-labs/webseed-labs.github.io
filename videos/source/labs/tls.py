"""TLS: what it protects, the TLS 1.3 handshake, key shares, checking the certificate, the man in the middle.

Source: labs/tls/learn.md (concepts) and intro.md / tasks/ (www.example.com, what the lab asks).
"""
TITLE = "Transport Layer Security (TLS) Lab"
POSTER = 2          # the handshake: hellos with key shares, the certificate and signature, Finished

LINES = [
    "When data crosses the Internet unprotected,",                      # 0
    "others on the path can read or change it.",                        # 1
    "TLS protects data in three ways.",                                 # 2
    "Confidentiality: the data is encrypted.",                          # 3
    "Integrity: a check value made with a secret key",                  # 4
    "catches changes.",                                                 # 5
    "Authentication: the server proves who it is with a certificate.",  # 6
    "In the handshake, the client hello lists its cipher suites",       # 7
    "and its key share.",                                               # 8
    "The server hello gives its choice, and its own key share.",        # 9
    "The server sends its certificate,",                                # 10
    "and signs the handshake with its private key.",                    # 11
    "Each side sends a check value over the handshake.",                # 12
    "A key share is a Diffie-Hellman public value",                     # 13
    "from a fresh secret number.",                                      # 14
    "From its own secret and the other's share,",                       # 15
    "each side computes the same secret, and the session keys.",        # 16
    "Someone who sees only the shares cannot.",                         # 17
    "The client checks the certificate's chain up to its trust store,", # 18
    "its dates, and that its names include the one asked for.",         # 19
    "If a check fails, it refuses to go on.",                           # 20
    "A man in the middle poses as the server.",                         # 21
    "Passing on the server's certificate fails:",                       # 22
    "without its private key, it cannot sign the handshake.",           # 23
    "A certificate it makes does not chain to a trusted CA.",           # 24
    "But with a trusted CA's private key, it passes every check.",      # 25
    "In this lab you build a TLS client and server,",                   # 26
    "then an HTTPS proxy that plays the man in the middle.",            # 27
]


def film(f, S):
    RED, GRAY = S.RED, S.GRAY

    # ---- 1. what TLS protects
    f.scene()
    f.at(0)
    f.title()
    f.at(1, "path")
    f.draw(S.arrow((296, 262), (1036, 262), both=True), gid="path", speed=1.6)
    f.at(1, "read")
    f.draw(S.eye(666, 166, 130, color=RED), gid="eye")
    f.at(2)
    f.draw(S.laptop(170, 312, 200), gid="client", speed=1.5)
    f.draw(S.server(1110, 322, 120, 180), gid="server", speed=1.5)
    f.at(3)
    f.draw(S.lock(330, 430, 110), gid="i_conf", speed=1.4)
    f.write("confidentiality", 330, 512, 34, gid="conf", align="center")
    f.at(3, "encrypted")
    f.draw(S.lock(666, 268, 62), gid="path_lock")
    f.at(4)
    f.draw(S.check(660, 440, 110), gid="i_int")
    f.write("integrity", 660, 512, 34, gid="int", align="center")
    f.at(4, "check")
    f.write("check value", 660, 558, 28, gid="int_d", color=GRAY, align="center")
    f.at(6)
    f.draw(S.certificate(990, 436, 170, 124), gid="i_auth", speed=1.5)
    f.write("authentication", 990, 512, 34, gid="auth", align="center")

    # ---- 2. the TLS 1.3 handshake
    f.scene()
    f.at(7)
    f.draw(S.laptop(240, 150, 160), gid="h_client", speed=1.7)
    f.draw(S.line((240, 166), (240, 596), color=GRAY), gid="h_cl", speed=2.2)
    f.draw(S.server(1040, 160, 96, 130), gid="h_server", speed=1.7)
    f.draw(S.line((1040, 172), (1040, 596), color=GRAY), gid="h_sl", speed=2.2)
    f.at(7, "client")
    f.draw(S.arrow((246, 222), (1034, 222)), gid="m1", speed=1.6)
    f.write("client hello", 640, 176, 32, gid="m1_l", align="center")
    f.at(7, "cipher")
    f.write("suites, key share", 640, 238, 28, gid="m1_d", color=GRAY, align="center")
    f.at(9)
    f.draw(S.arrow((1034, 334), (246, 334)), gid="m2", speed=1.6)
    f.write("server hello", 640, 288, 32, gid="m2_l", align="center")
    f.at(9, "choice")
    f.write("choice, key share", 640, 350, 28, gid="m2_d", color=GRAY, align="center")
    f.at(10, "sends")
    f.draw(S.arrow((1034, 446), (246, 446)), gid="m3", speed=1.6)
    f.write("certificate", 640, 400, 32, gid="m3_l", align="center")
    f.at(11, "signs")
    f.write("signature", 640, 462, 28, gid="m3_d", color=GRAY, align="center")
    f.draw(S.key(1124, 446, 110), gid="h_key")
    f.at(12, "check")
    f.draw(S.arrow((246, 558), (1034, 558), both=True), gid="m4", speed=1.6)
    f.at(12, "handshake")
    f.write("Finished", 640, 512, 32, gid="m4_l", align="center")

    # ---- 3. key shares: the same secret on both sides, never sent
    f.scene()
    f.at(13)
    f.draw(S.laptop(170, 230, 200), gid="d_client", speed=1.9)
    f.draw(S.server(1110, 240, 120, 180), gid="d_server", speed=1.9)
    f.at(13, "Diffie")
    share_a = f.card("A", 196, 288, 58, gid="sA")
    f.at(13, "public")
    share_b = f.card("B", 1004, 288, 58, gid="sB")
    f.at(14, "fresh")
    f.write("a", 104, 508, 50, gid="sa")
    f.at(14, "secret")
    f.write("b", 1146, 508, 50, gid="sb")
    f.at(15)
    f.drag(share_a, to=(1030, 410), dur=0.9)
    f.at(15, "and")
    f.drag(share_b, to=(250, 410), dur=0.9)
    f.at(16, "computes")
    f.draw(S.arrow((250, 462), (250, 492)), gid="d_ac")
    f.draw(S.arrow((144, 540), (196, 540)), gid="d_aa")
    f.card("S", 232, 510, 54, gid="sS1")
    f.draw(S.arrow((1030, 462), (1030, 492)), gid="d_bc")
    f.draw(S.arrow((1136, 540), (1086, 540)), gid="d_bb")
    f.card("S", 1012, 510, 54, gid="sS2")
    f.at(16, "session")
    f.draw(S.key(400, 544, 160), gid="k1")
    f.draw(S.key(880, 544, 160), gid="k2")
    f.at(17, "sees")
    f.draw(S.eye(640, 300, 140, color=RED), gid="d_eye")
    f.write("A, B", 640, 362, 32, gid="d_seen", color=GRAY, align="center")
    f.at(17, "cannot")
    f.write("S ?", 640, 432, 42, gid="d_no", color=RED, align="center")

    # ---- 4. the client checks the certificate
    f.scene()
    f.at(18)
    f.draw(S.certificate(440, 440, 280, 196), gid="c_srv", speed=2.2)
    f.at(18, "chain")
    f.draw(S.arrow((440, 334), (440, 268)), gid="c_up")
    f.draw(S.certificate(440, 178, 170, 116, seed=3), gid="c_ca", speed=2.2)
    f.at(18, "trust")
    f.draw(S.box(337, 102, 206, 154, color=GRAY), gid="store", speed=2.2)
    f.write("trust store", 562, 162, 26, gid="store_l", color=GRAY)
    f.at(19, "dates")
    f.draw(S.check(500, 300, 50), gid="ok_chain")
    f.write("dates", 610, 386, 32, gid="dates")
    f.draw(S.check(610 + f.tw("dates", 32) + 42, 402, 50), gid="ok_dates")
    f.at(19, "names")
    f.write("names", 610, 474, 32, gid="c_name")
    f.draw(S.check(610 + f.tw("names", 32) + 42, 490, 50), gid="ok_name")
    f.at(19, "asked")
    f.draw(S.laptop(1040, 300, 220), gid="c_client", speed=2.0)
    f.at(20, "fails")
    f.draw(S.cross(980, 440, 90), gid="fail")
    f.at(20, "refuses")
    f.write("refuse", 1046, 420, 40, gid="refuse", color=RED)

    # ---- 5. the man in the middle; this lab
    f.scene()
    f.at(21)
    f.draw(S.laptop(124, 256, 180), gid="m_client", speed=2.0)
    f.draw(S.person(350, 300, 220, pose="stand", face="sly", hat="beanie"), gid="mallory", speed=2.0)
    f.draw(S.server(610, 270, 116, 170), gid="m_server", speed=2.0)
    f.at(21, "poses")
    f.draw(S.arrow((222, 200), (294, 200)), gid="m_a1")
    f.draw(S.arrow((410, 200), (540, 200)), gid="m_a2")
    f.write("attacker", 350, 26, 30, gid="m_l", color=RED, align="center")
    f.at(22, "server's")
    f.draw(S.certificate(100, 362, 120, 86), gid="r1_i")
    f.write("server's", 182, 346, 30, gid="r1")
    f.at(23, "sign")
    f.draw(S.cross(182 + f.tw("server's", 30) + 44, 362, 54), gid="r1_x")
    f.at(24)
    f.draw(S.certificate(100, 466, 120, 86, seed=5), gid="r2_i")
    f.at(24, "it")
    f.write("its own", 182, 450, 30, gid="r2")
    f.at(24, "chain")
    f.draw(S.cross(182 + f.tw("its own", 30) + 44, 466, 54), gid="r2_x")
    f.at(25, "CA's")
    f.draw(S.key(100, 564, 120, color=RED), gid="r3_i")
    f.write("CA's key", 182, 548, 30, gid="r3", color=RED)
    f.at(25, "passes")
    f.draw(S.check(182 + f.tw("CA's key", 30) + 44, 566, 58, color=RED), gid="r3_ok")

    f.at(26)
    f.write("This lab", 780, 80, 38, gid="lab_h")
    f.draw(S.underline(776, 780 + f.tw("This lab", 38) + 8, 128, color=GRAY), gid="lab_line")
    f.at(26, "client")
    f.write("1  TLS client", 780, 200, 34, gid="t1")
    f.at(26, "server")
    f.write("2  TLS server", 780, 320, 34, gid="t2")
    f.at(27, "HTTPS")
    f.write("3  HTTPS proxy", 780, 440, 34, gid="t3")
