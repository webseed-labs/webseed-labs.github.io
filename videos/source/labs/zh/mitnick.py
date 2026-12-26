"""Mitnick attack, in Chinese: the English storyboard's layout (../mitnick.py), Chinese words.

Source: labs/mitnick/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "Mitnick 攻击实验"
POSTER = 4          # the 1994 attack

LINES = [
    "在这个实验里，你要重现 Mitnick 攻击。",                            # 0
    "1994 年，Kevin Mitnick 闯入了 Shimomura 的计算机，",               # 1
    "靠的是 TCP 的弱点和一种信任关系。",                                # 2
    ("X-Terminal 信任一台服务器，允许它在上面运行命令，",
     "X terminal 信任一台服务器，允许它在上面运行命令，"),              # 3
    ("用的是 rsh，也就是远程 shell，而且不用密码。",
     "用的是 R S H，也就是远程 shell，而且不用密码。"),                 # 4
    (".rhosts 文件列出了以这种方式被信任的主机。",
     "点 R hosts 文件列出了以这种方式被信任的主机。"),                  # 5
    "所以唯一的凭证，就是连接的源地址。",                               # 6
    "TCP 从一个初始序列号，也就是 ISN，开始给字节计数。",               # 7
    "客户端的 SYN 带着它的 ISN，x。",                                   # 8
    ("服务器的 SYN+ACK 带着自己的 ISN，y。", "服务器的 SYN ACK 带着自己的 ISN，y。"),  # 9
    "只有带着 y 加 1 的 ACK，才能打开连接。",                           # 10
    "任何人都能伪造数据包的源地址。",                                   # 11
    "假设攻击者冒充受信任的主机，向服务器发送 SYN。",                   # 12
    "回复会发给这个地址真正的主人，",                                   # 13
    "它从没发出过请求，于是发回一个 RST。",                             # 14
    "攻击者看不到 y，但 ACK 需要 y 加 1。",                             # 15
    "在局域网上，攻击者也许能嗅探到它。",                               # 16
    "在别处，就只能预测它。",                                           # 17
    "上世纪 80 年代，许多系统按固定的步长增加 ISN，",                   # 18
    "所以攻击者记下几个，就能算出下一个。",                             # 19
    "Mitnick 让受信任的服务器静默，",                                   # 20
    ("伪造了一条从它到 X-Terminal 的连接，", "伪造了一条从它到 X terminal 的连接，"),  # 21
    "并运行了一条命令，却从没看到回复。",                               # 22
    "现代系统让 ISN 无法预测，",                                        # 23
    ("ssh 检查的是密钥或密码，而不是地址。", "S S H 检查的是密钥或密码，而不是地址。"),  # 24
    "在这个实验里，你要让受信任的服务器静默，",                         # 25
    ("伪造一个 rsh 会话，", "伪造一个 R S H 会话，"),                    # 26
    ("并在 .rhosts 里植入后门。", "并在点 R hosts 里植入后门。"),        # 27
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
    f.write("服务器", 230, 436, 32, gid="ts_l", align="center")
    f.write("X-Terminal", 1030, 434, 32, gid="xt_l", align="center")
    f.write("10.9.0.6", 230, 488, 28, gid="ts_ip", color=S.GRAY, align="center")
    f.at(3)
    f.draw(S.arrow((330, 320), (896, 320)), gid="trust")
    f.write("运行命令", 613, 262, 32, gid="trust_l", align="center")
    f.at(4)
    f.write("rsh，无需密码", 613, 340, 30, gid="rsh_l", color=S.GRAY, align="center")
    f.at(5)
    f.draw(S.document(1040, 116, 190, 116, lines=0), gid="rh")
    f.write(".rhosts", 928, 98, 32, gid="rh_l", align="right")
    f.write("10.9.0.6", 1040, 116, 30, gid="rh_ip", align="center")
    f.at(6)
    pk = f.draw(S.packet(660, 552, 520, 72, header=[0.55, 0.45]), gid="pk1")
    f.write("src 10.9.0.6", pk["f0"][0], 537, 30, gid="pk1_s", align="center")
    f.draw(S.circle(pk["f0"][0], 552, 146, 50), gid="pk1_o")
    f.write("凭证", 370, 535, 32, gid="proof", color=S.RED, align="right")

    # ---- 2. sequence numbers and the handshake
    f.scene()
    f.at(7)
    f.draw(S.laptop(185, 450, 240), gid="cli")
    f.draw(S.server(1105, 450, 140, 200), gid="srv")
    f.write("客户端", 185, 468, 32, gid="cli_l", align="center")
    f.write("服务器", 1105, 468, 32, gid="srv_l", align="center")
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
    f.at(10, "打开")
    f.draw(S.check(1222, 528, 50), gid="open")

    # ---- 3. spoofing blind
    f.scene()
    f.at(11)
    f.draw(S.person(640, 604, 220, pose="point_r", face="sly", hat="beanie", facing=1), gid="att")
    f.write("攻击者", 552, 438, 32, gid="att_l", color=S.RED, align="right")
    f.write("src：受信任", 736, 504, 30, gid="att_src", color=S.RED)
    f.at(12)
    f.draw(S.server(1124, 350, 130, 190), gid="xt3")
    f.write("服务器", 1124, 366, 32, gid="xt3_l", align="center")
    f.at(12, "向")
    f.draw(S.arrow((738, 478), (1050, 336), color=S.RED), gid="syn3")
    f.write("SYN, seq x", 930, 430, 30, gid="syn3_l", color=S.RED)
    f.at(13)
    f.draw(S.server(170, 310, 130, 190), gid="ts3")
    f.write("受信任", 170, 326, 32, gid="ts3_l", align="center")
    f.draw(S.arrow((1050, 200), (250, 190)), gid="sa3")
    f.write("SYN+ACK, seq y", 650, 136, 30, gid="sa3_l", align="center")
    f.at(14, "于是")
    f.draw(S.arrow((250, 262), (1050, 272), color=S.GRAY), gid="rst3")
    f.write("RST", 650, 280, 30, gid="rst3_l", color=S.GRAY, align="center")
    f.at(15)
    f.draw(S.eye(410, 380, 104), gid="eye3")
    f.draw(S.cross(410, 380, 80), gid="eye3_x")
    f.write("y ?", 480, 364, 32, gid="y3", color=S.RED)
    f.at(15, "需要")
    f.write("ACK y+1 ?", 736, 556, 30, gid="ack3", color=S.RED)
    f.at(16)
    f.write("局域网：嗅探 y", 40, 492, 30, gid="sniff3")
    f.at(17)
    f.write("或预测 y", 40, 544, 30, gid="pred3")

    # ---- 4. predictable ISNs, and the attack in 1994
    f.scene()
    f.at(18)
    f.write("ISN", 60, 24, 30, gid="isn_t", color=S.GRAY)
    q = f.draw(S.table(60, 66, cols=(280,), row_h=60, rows=3), gid="isn_tab", speed=1.3)
    f.write("128,000", q["m0_0"][0], q["m0_0"][1] - 15, 30, gid="i1", align="center")
    f.write("192,000", q["m1_0"][0], q["m1_0"][1] - 15, 30, gid="i2", align="center")
    xt = f.draw(S.monitor(1110, 440, 250), gid="xt4")
    f.write("X-Terminal", 1110, 452, 32, gid="xt4_l", align="center")
    f.at(19)
    f.write("256,000 ?", q["m2_0"][0], q["m2_0"][1] - 15, 30, gid="i3", color=S.RED, align="center")
    f.draw(S.person(600, 604, 220, pose="point_r", face="sly", hat="beanie", facing=1), gid="att4")
    f.write("攻击者", 512, 438, 32, gid="att4_l", color=S.RED, align="right")
    f.at(20)
    f.draw(S.server(180, 556, 120, 170), gid="ts4")
    f.write("受信任", 180, 570, 28, gid="ts4_l", align="center")
    f.write("静默", 180, 340, 30, gid="muted", color=S.RED, align="center")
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
    f.write("防御", 60, 46, 34, gid="def_t")
    f.draw(S.dice(126, 236, 112), gid="dice")
    f.write("无法预测的 ISN", 222, 216, 34, gid="d1")
    f.at(24)
    f.draw(S.key(126, 452, 140), gid="key")
    f.write("ssh：密钥、密码", 222, 432, 34, gid="d2")
    f.at(25)
    f.write("本实验", 760, 46, 34, gid="lab_t")
    f.write("1  让服务器静默", 760, 164, 34, gid="l1")
    f.at(26)
    f.write("2  伪造 rsh", 760, 264, 34, gid="l2")
    f.at(27)
    f.write("3  后门", 760, 364, 34, gid="l3", color=S.RED)
    f.draw(S.document(880, 516, 220, 140, lines=0), gid="rh5")
    f.write("+ +", 880, 496, 40, gid="rh5_p", color=S.RED, align="center")
    f.write(".rhosts", 1010, 460, 32, gid="rh5_l")
