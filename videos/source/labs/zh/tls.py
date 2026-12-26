"""TLS, in Chinese: the English storyboard's layout (../tls.py), Chinese words.

Source: labs/tls/learn.md (concepts) and intro.md / tasks/ (www.example.com, what the lab asks).
"""
TITLE = "传输层安全（TLS）实验"
POSTER = 2          # the handshake: hellos with key shares, the certificate and signature, Finished

LINES = [
    "数据在互联网上不加保护地传输时，",                                  # 0
    "路径上的其他人就能读取或篡改它。",                                  # 1
    "TLS 从三个方面保护数据。",                                          # 2
    "机密性：数据是加密的。",                                            # 3
    "完整性：用密钥算出的校验值",                                        # 4
    "能发现篡改。",                                                      # 5
    "身份认证：服务器用证书证明自己是谁。",                              # 6
    ("握手时，客户端的 ClientHello 列出它的密码套件",
     "握手时，客户端的 client hello 列出它的密码套件"),                   # 7
    "和它的密钥共享。",                                                  # 8
    ("ServerHello 给出服务器的选择，和它自己的密钥共享。",
     "server hello 给出服务器的选择，和它自己的密钥共享。"),              # 9
    "服务器发来它的证书，",                                              # 10
    "并用私钥对握手签名。",                                              # 11
    "双方各自对握手发送一个校验值。",                                    # 12
    "密钥共享是一个 Diffie-Hellman 公开值，",                            # 13
    "来自一个新选的秘密数。",                                            # 14
    "用自己的秘密数和对方的密钥共享，",                                  # 15
    "双方都能算出同一个秘密，以及会话密钥。",                            # 16
    "只看到密钥共享的人却算不出来。",                                    # 17
    "客户端检查证书链，一直查到它的信任库，",                            # 18
    "再检查有效期，以及名字里有没有它请求的那个。",                      # 19
    "只要有一项检查失败，它就拒绝继续。",                                # 20
    "中间人会假装自己就是服务器。",                                              # 21
    "直接转交服务器的证书行不通：",                                      # 22
    "没有服务器的私钥，它就无法对握手签名。",                            # 23
    "它自己制作的证书，链不到受信任的 CA。",                             # 24
    "但如果有受信任 CA 的私钥，它就能通过所有检查。",                    # 25
    "在本实验中，你会编写 TLS 客户端和服务器，",                         # 26
    "再编写一个扮演中间人的 HTTPS 代理。",                               # 27
]


def film(f, S):
    RED, GRAY = S.RED, S.GRAY

    # ---- 1. what TLS protects
    f.scene()
    f.at(0)
    f.title()
    f.at(1, "路径")
    f.draw(S.arrow((296, 262), (1036, 262), both=True), gid="path", speed=1.6)
    f.at(1, "读取")
    f.draw(S.eye(666, 166, 130, color=RED), gid="eye")
    f.at(2)
    f.draw(S.laptop(170, 312, 200), gid="client", speed=1.5)
    f.draw(S.server(1110, 322, 120, 180), gid="server", speed=1.5)
    f.at(3)
    f.draw(S.lock(330, 430, 110), gid="i_conf", speed=1.4)
    f.write("机密性", 330, 502, 34, gid="conf", align="center")
    f.at(3, "加密")
    f.draw(S.lock(666, 268, 62), gid="path_lock")
    f.at(4)
    f.draw(S.check(660, 440, 110), gid="i_int")
    f.write("完整性", 660, 502, 34, gid="int", align="center")
    f.at(4, "校")
    f.write("校验值", 660, 556, 26, gid="int_d", color=GRAY, align="center")
    f.at(6)
    f.draw(S.certificate(990, 424, 170, 124), gid="i_auth", speed=1.5)
    f.write("身份认证", 990, 502, 34, gid="auth", align="center")

    # ---- 2. the TLS 1.3 handshake
    f.scene()
    f.at(7)
    f.draw(S.laptop(240, 150, 160), gid="h_client", speed=1.7)
    f.draw(S.line((240, 166), (240, 596), color=GRAY), gid="h_cl", speed=2.2)
    f.draw(S.server(1040, 160, 96, 130), gid="h_server", speed=1.7)
    f.draw(S.line((1040, 172), (1040, 596), color=GRAY), gid="h_sl", speed=2.2)
    f.at(7, "client")
    f.draw(S.arrow((246, 222), (1034, 222)), gid="m1", speed=1.6)
    f.write("ClientHello", 640, 176, 32, gid="m1_l", align="center")
    f.at(7, "密码")
    f.write("密码套件、密钥共享", 640, 238, 28, gid="m1_d", color=GRAY, align="center")
    f.at(9)
    f.draw(S.arrow((1034, 334), (246, 334)), gid="m2", speed=1.6)
    f.write("ServerHello", 640, 288, 32, gid="m2_l", align="center")
    f.at(9, "选择")
    f.write("选择、密钥共享", 640, 350, 28, gid="m2_d", color=GRAY, align="center")
    f.at(10, "发")
    f.draw(S.arrow((1034, 446), (246, 446)), gid="m3", speed=1.6)
    f.write("证书", 640, 400, 32, gid="m3_l", align="center")
    f.at(11, "私钥")
    f.write("签名", 640, 462, 28, gid="m3_d", color=GRAY, align="center")
    f.draw(S.key(1124, 446, 110), gid="h_key")
    f.at(12)
    f.draw(S.arrow((246, 558), (1034, 558), both=True), gid="m4", speed=1.6)
    f.at(12, "发送")
    f.write("Finished", 640, 512, 32, gid="m4_l", align="center")

    # ---- 3. key shares: the same secret on both sides, never sent
    f.scene()
    f.at(13)
    f.draw(S.laptop(170, 230, 200), gid="d_client", speed=1.9)
    f.draw(S.server(1110, 240, 120, 180), gid="d_server", speed=1.9)
    f.at(13, "Diffie")
    share_a = f.card("A", 196, 288, 58, gid="sA")
    f.at(13, "公开")
    share_b = f.card("B", 1004, 288, 58, gid="sB")
    f.at(14, "新")
    f.write("a", 104, 508, 50, gid="sa")
    f.at(14, "秘密")
    f.write("b", 1146, 508, 50, gid="sb")
    f.at(15)
    f.drag(share_a, to=(1030, 410), dur=0.9)
    f.at(15, "对方")
    f.drag(share_b, to=(250, 410), dur=0.9)
    f.at(16, "算出")
    f.draw(S.arrow((250, 462), (250, 492)), gid="d_ac")
    f.draw(S.arrow((144, 540), (196, 540)), gid="d_aa")
    f.draw(S.arrow((1030, 462), (1030, 492)), gid="d_bc")
    f.draw(S.arrow((1136, 540), (1086, 540)), gid="d_bb")
    f.at(16, "秘密")
    f.card("S", 232, 510, 54, gid="sS1")
    f.card("S", 1012, 510, 54, gid="sS2")
    f.at(16, "会话")
    f.draw(S.key(400, 544, 160), gid="k1")
    f.draw(S.key(880, 544, 160), gid="k2")
    f.at(17, "看到")
    f.draw(S.eye(640, 300, 140, color=RED), gid="d_eye")
    f.write("A, B", 640, 362, 32, gid="d_seen", color=GRAY, align="center")
    f.at(17, "算")
    f.write("S ?", 640, 432, 42, gid="d_no", color=RED, align="center")

    # ---- 4. the client checks the certificate
    f.scene()
    f.at(18)
    f.draw(S.certificate(440, 440, 280, 196), gid="c_srv", speed=2.2)
    f.at(18, "书链")
    f.draw(S.arrow((440, 334), (440, 268)), gid="c_up")
    f.draw(S.certificate(440, 178, 170, 116, seed=3), gid="c_ca", speed=2.2)
    f.at(18, "信任")
    f.draw(S.box(337, 102, 206, 154, color=GRAY), gid="store", speed=2.2)
    f.write("信任库", 562, 160, 26, gid="store_l", color=GRAY)
    f.at(19, "有效期")
    f.draw(S.check(500, 300, 50), gid="ok_chain")
    f.write("有效期", 610, 386, 32, gid="dates")
    f.draw(S.check(610 + f.tw("有效期", 32) + 42, 402, 50), gid="ok_dates")
    f.at(19, "名字")
    f.write("名字", 610, 474, 32, gid="c_name")
    f.draw(S.check(610 + f.tw("名字", 32) + 42, 490, 50), gid="ok_name")
    f.at(19, "请求")
    f.draw(S.laptop(1040, 300, 220), gid="c_client", speed=2.0)
    f.at(20, "失败")
    f.draw(S.cross(980, 440, 90), gid="fail")
    f.at(20, "拒绝")
    f.write("拒绝", 1046, 420, 40, gid="refuse", color=RED)

    # ---- 5. the man in the middle; this lab
    f.scene()
    f.at(21)
    f.draw(S.laptop(124, 256, 180), gid="m_client", speed=2.0)
    f.draw(S.person(350, 300, 220, pose="stand", face="sly", hat="beanie"), gid="mallory", speed=2.0)
    f.at(21, "假装")
    f.write("攻击者", 350, 26, 30, gid="m_l", color=RED, align="center")
    f.draw(S.arrow((222, 200), (294, 200)), gid="m_a1")
    f.at(21, "服务器")
    f.draw(S.server(610, 270, 116, 170), gid="m_server", speed=2.0)
    f.draw(S.arrow((410, 200), (540, 200)), gid="m_a2")
    f.at(22, "服务器")
    f.draw(S.certificate(100, 362, 120, 86), gid="r1_i")
    f.write("服务器的", 182, 346, 30, gid="r1")
    f.at(23, "无法")
    f.draw(S.cross(182 + f.tw("服务器的", 30) + 44, 362, 54), gid="r1_x")
    f.at(24)
    f.draw(S.certificate(100, 466, 120, 86, seed=5), gid="r2_i")
    f.at(24, "证书")
    f.write("自制的", 182, 450, 30, gid="r2")
    f.at(24, "CA")
    f.draw(S.cross(182 + f.tw("自制的", 30) + 44, 466, 54), gid="r2_x")
    f.at(25, "信任")
    f.draw(S.key(100, 564, 120, color=RED), gid="r3_i")
    f.at(25, "私钥")
    f.write("CA 的私钥", 182, 548, 30, gid="r3", color=RED)
    f.at(25, "通过")
    f.draw(S.check(182 + f.tw("CA 的私钥", 30) + 44, 566, 58, color=RED), gid="r3_ok")

    f.at(26)
    f.write("本实验", 780, 80, 38, gid="lab_h")
    f.draw(S.underline(776, 780 + f.tw("本实验", 38) + 8, 128, color=GRAY), gid="lab_line")
    f.at(26, "客户端")
    f.write("1  TLS 客户端", 780, 200, 34, gid="t1")
    f.at(26, "服务器")
    f.write("2  TLS 服务器", 780, 320, 34, gid="t2")
    f.at(27, "HTTPS")
    f.write("3  HTTPS 代理", 780, 440, 34, gid="t3")
