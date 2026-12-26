"""Padding Oracle, in Chinese: the English storyboard's layout (../padding-oracle.py), Chinese words.

Source: labs/padding-oracle/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "Padding Oracle 攻击实验"
POSTER = 4          # your block in front of C2: one byte of it steers one byte of P2

LINES = [
    "在这个实验里，你要攻击一个 padding oracle。",                       # 0
    "它保存着一条秘密消息，用 AES 的 CBC 模式加密。",                    # 1
    "解密时，AES 用密钥把密文块 C2 变成 D2，",                           # 2
    "D2 再和前一块 C1 异或，就得到 P2。",                                # 3
    "只有 AES 需要密钥：C1 谁都能看到。",                                # 4
    "CBC 加密的是完整的块，所以最后一块要用填充补满。",                  # 5
    "去掉填充之前，接收方会检查它的格式是否正确，",                      # 6
    "如果不正确，就报告一个错误。",                                      # 7
    "padding oracle 只回答一个问题：",                                   # 8
    "这段密文解密后，填充有效吗？",                                      # 9
    "服务器会通过不同的错误或响应速度泄露这一点。",                      # 10
    "每次回答只有一位信息，但攻击者可以一问再问。",                      # 11
    "D2 只取决于 C2 和密钥。",                                           # 12
    "把你自己的一个块放在 C2 前面，代替 C1。",                           # 13
    "现在 P2 就等于 D2 异或你的块。",                                    # 14
    "改动一个字节，P2 就只有那一个字节会变。",                           # 15
    "所以单靠 CBC 无法保护完整性：它是可延展的。",                       # 16
    "向 oracle 询问一个字节的全部 256 种取值。",                         # 17
    "有效的那个值会揭示 D2 的这个字节，进而揭示 P2。",                   # 18
    "解决办法是在解密前先检查 MAC，",                                    # 19
    "这样被改动过的密文就永远到不了填充检查。",                          # 20
    "在这个实验里，你会观察填充，逐字节求出 D2，",                       # 21
    "再把攻击自动化，恢复出整个秘密。",                                  # 22
]


def xor(S, cx, cy, r=20, color=None):
    """The XOR sign: a circle with a plus."""
    color = color or S.INK
    return S.Shape([S.P(S.circle_path(cx, cy, r, r, start=-90, sweep=364), "object", color),
                    S.P([(cx - r + 3, cy), (cx + r - 3, cy)], "detail", color),
                    S.P([(cx, cy - r + 3), (cx, cy + r - 3)], "detail", color)])


def elbow(S, pts, head=11, color=None):
    """An arrow along a polyline (right-angled wiring)."""
    import math
    color = color or S.INK
    (bx, by), (ex, ey) = pts[-2], pts[-1]
    ang = math.atan2(ey - by, ex - bx)
    a, b = ang + math.radians(152), ang - math.radians(152)
    return S.Shape([S.P(pts, "detail", color),
                    S.P([(ex + head * math.cos(a), ey + head * math.sin(a)), (ex, ey),
                         (ex + head * math.cos(b), ey + head * math.sin(b))], "detail", color)])


def block(f, S, label, cx, cy, gid, w=120, h=56, size=30, color=None):
    """A ciphertext block: a box with its name."""
    f.draw(S.cbox(cx, cy, w, h), gid=gid)
    f.write(label, cx, cy - size / 2, size, gid=gid + "_t", align="center", color=color or S.INK)


def film(f, S):
    # ---- 1. CBC decryption
    f.scene()
    f.at(0)
    f.title()
    f.at(1, "秘密")
    block(f, S, "IV", 190, 160, "iv", w=150, h=64, size=34)
    block(f, S, "C1", 440, 160, "c1", w=150, h=64, size=34)
    block(f, S, "C2", 760, 160, "c2", w=150, h=64, size=34)
    f.at(2, "AES")
    f.draw(S.arrow((760, 198), (760, 248), head=11), gid="a1")
    f.draw(S.cbox(760, 286, 180, 70), gid="aes")
    f.write("AES", 760, 269, 34, gid="aes_t", align="center")
    f.at(2, "密钥")
    f.draw(S.key(990, 286, 110), gid="key")
    f.draw(S.arrow((926, 286), (858, 286), head=11), gid="key_a")
    f.at(2, "变成")
    f.draw(S.arrow((760, 326), (760, 362), head=11), gid="a2")
    f.write("D2", 760, 368, 34, gid="d2", align="center")
    f.at(3)
    f.draw(S.arrow((760, 410), (760, 430), head=9), gid="a3")
    f.draw(xor(S, 760, 456, 24), gid="x")
    f.at(3, "C")
    f.draw(elbow(S, [(440, 198), (440, 456), (732, 456)]), gid="c1_a")
    f.at(3, "得到")
    f.draw(S.arrow((760, 484), (760, 512), head=10), gid="a4")
    f.card("P2", 760 - f.tw("P2", 34) / 2, 526, 34, gid="p2")
    f.write("P2 = D2 XOR C1", 880, 440, 34, gid="rule")
    f.at(4, "密钥")
    f.draw(S.circle(990, 286, 72, 38), gid="key_r")
    f.at(4, "谁")
    f.draw(S.eye(300, 296, 100), gid="eye")
    f.write("公开", 300, 338, 30, gid="eye_l", color=S.GRAY, align="center")

    # ---- 2. padding, and its check
    f.scene()
    f.at(5)
    f.write("最后一块", 640, 58, 28, gid="last", color=S.GRAY, align="center")
    f.draw(S.box(120, 104, 1040, 92), gid="blk")
    f.write("秘密消息", 470, 131, 34, gid="msg", color=S.GRAY, align="center")
    f.at(5, "填充")
    f.draw(S.line((820, 107), (820, 193), role="detail"), gid="blk_d")
    f.write("填充", 990, 131, 34, gid="pad", color=S.RED, align="center")
    f.at(6)
    f.draw(S.arrow((640, 204), (640, 268), head=12), gid="chk_a")
    f.draw(S.cbox(640, 316, 400, 84), gid="chk")
    f.write("填充检查", 640, 297, 34, gid="chk_t", align="center")
    f.at(6, "格式")
    f.draw(S.arrow((520, 362), (340, 444), head=12), gid="ok_a")
    f.draw(S.check(300, 494, 76), gid="ok")
    f.write("去掉填充", 300, 546, 30, gid="ok_l", color=S.GRAY, align="center")
    f.draw(S.arrow((760, 362), (940, 444), head=12), gid="bad_a")
    f.at(7)
    f.draw(S.cross(980, 494, 64), gid="bad")
    f.at(7, "错误")
    f.write("错误", 980, 546, 34, gid="bad_l", color=S.RED, align="center")

    # ---- 3. a padding oracle
    f.scene()
    f.at(8)
    f.draw(S.person(170, 500, 300, pose="point_r", face="sly", hat="beanie"), gid="att")
    f.write("攻击者", 170, 148, 30, gid="att_l", color=S.RED, align="center")
    f.at(8, "回答")
    f.draw(S.server(1100, 500, 160, 300), gid="srv")
    f.write("oracle", 1100, 146, 34, gid="srv_l", align="center")
    f.at(9, "密文")
    f.draw(S.arrow((300, 290), (1004, 290), head=14), gid="ask")
    f.at(9, "填充")
    f.write("填充有效？", 650, 232, 34, gid="ask_l", align="center")
    f.at(10, "错误")
    f.draw(S.arrow((1004, 390), (300, 390), head=14), gid="ans")
    f.at(10, "泄露")
    f.write("有效 / 无效", 650, 410, 34, gid="ans_l", align="center")
    f.at(11)
    f.write("1 位", 650, 468, 34, gid="bit", color=S.RED, align="center")
    f.at(11, "攻击")
    f.draw(S.arc_arrow(560, 548, 34, head=12), gid="loop")
    f.write("一问再问", 612, 532, 30, gid="loop_l", color=S.GRAY)

    # ---- 4. steering the plaintext
    f.scene()
    f.at(12)
    block(f, S, "C2", 820, 110, "s_c2")
    f.draw(S.arrow((820, 144), (820, 180), head=10), gid="s_a1")
    f.draw(S.cbox(820, 215, 150, 60), gid="s_aes")
    f.write("AES", 820, 200, 30, gid="s_aes_t", align="center")
    f.draw(S.arrow((820, 250), (820, 288), head=10), gid="s_a2")
    f.draw(S.packet(820, 320, 280, 48, fields=8), gid="s_d2")
    f.write("D2", 660, 305, 30, gid="s_d2_l", align="right")
    f.at(12, "密钥")
    f.draw(S.key(1004, 215, 110), gid="s_key")
    f.draw(S.arrow((942, 215), (902, 215), head=10), gid="s_key_a")
    f.at(13)
    f.draw(S.packet(520, 540, 280, 48, fields=8, color=S.RED), gid="cc1")
    f.write("CC1", 368, 525, 30, gid="cc1_l", color=S.RED, align="right")
    f.at(13, "前面")
    f.drag(["cc1", "cc1_l"], by=(-20, -430), dur=1.2)
    f.at(14)
    f.draw(elbow(S, [(500, 142), (500, 410), (796, 410)], color=S.RED), gid="s_el")
    f.draw(S.arrow((820, 350), (820, 386), head=9), gid="s_a3")
    f.draw(xor(S, 820, 410), gid="s_x")
    f.at(14, "异")
    f.draw(S.arrow((820, 434), (820, 470), head=10), gid="s_a4")
    f.draw(S.packet(820, 498, 280, 48, fields=8), gid="s_p2")
    f.write("P2", 660, 483, 30, gid="s_p2_l", align="right")
    f.at(15)
    f.draw(S.person(150, 600, 200, pose="point_r", face="sly", hat="beanie"), gid="att4")
    f.write("攻击者", 150, 356, 30, gid="att4_l", color=S.RED, align="center")
    f.at(15, "只有")
    f.draw(S.circle(622, 110, 24, 32), gid="r_cc1")
    f.at(15, "变")
    f.draw(S.circle(942, 498, 24, 32), gid="r_p2")
    f.at(16, "CBC")
    f.write("单靠 CBC：", 1010, 338, 28, gid="cbc_a")
    f.at(16, "延展")
    f.write("可延展", 1010, 392, 34, gid="mall", color=S.RED)
    f.at(17, "256")
    f.write("00 ... ff", 622, 40, 24, gid="try", color=S.GRAY, align="center")
    f.at(18)
    f.draw(S.arrow((978, 498), (1046, 498), head=10), gid="s_a5")
    f.write("有效", 1060, 481, 30, gid="valid")
    f.draw(S.check(1192, 496, 48), gid="valid_ok")
    f.at(18, "字节")
    f.draw(S.circle(942, 320, 24, 32), gid="r_d2")
    f.at(18, "进而")
    f.draw(S.arrow((942, 358), (942, 460), head=10, color=S.RED), gid="d2p2")

    # ---- 5. the fix, and this lab
    f.scene()
    f.at(19)
    f.card("IV C1 C2", 60, 132, 34, gid="ct")
    f.card("MAC", 306, 132, 34, gid="mac", box_color=S.RED)
    f.draw(S.arrow((436, 151), (496, 151), head=11), gid="f_a1")
    f.draw(S.cbox(650, 151, 300, 80), gid="mchk")
    f.at(19, "办法")
    f.write("MAC 检查", 650, 132, 34, gid="mchk_t", align="center")
    f.at(19, "解密")
    f.draw(S.arrow((808, 151), (878, 151), head=11), gid="f_a2")
    f.write("解密", 894, 132, 34, gid="dec_t")
    f.at(20, "改动")
    f.card("IV CC1 C2", 60, 282, 34, gid="ct2", color=S.RED)
    f.draw(S.arrow((316, 296), (548, 198), head=11, color=S.RED), gid="f_a3")
    f.at(20, "永远")
    f.draw(S.arrow((650, 198), (650, 262), head=11, color=S.RED), gid="f_a4")
    f.write("拒绝", 650, 274, 30, gid="rej", color=S.RED, align="center")
    f.at(21)
    f.write("本实验", 100, 370, 34, gid="lab_t")
    f.draw(S.underline(96, 100 + f.tw("本实验", 34) + 8, 414, color=S.GRAY), gid="lab_u")
    f.at(21, "填充")
    f.write("1  填充", 100, 436, 30, gid="t1")
    f.at(21, "逐")
    f.write("2  逐字节求 D2", 100, 490, 30, gid="t2")
    f.at(22, "自动")
    f.write("3  自动恢复所有块", 100, 544, 30, gid="t3")
    f.draw(S.person(960, 600, 270, pose="wave", face="happy"), gid="you")
