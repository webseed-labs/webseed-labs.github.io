"""Secret-Key Encryption, in Chinese: the English storyboard's layout (../secret-key-encryption.py), Chinese words.

Source: labs/secret-key-encryption/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "对称密钥加密实验"
POSTER = 3          # the ECB page: equal plaintext blocks give equal ciphertext blocks

LINES = [
    "在这个实验里，你会动手实践对称密钥加密。",                          # 0
    "发送方和接收方共用同一个密钥。",                                    # 1
    "发送方把明文加密成密文，",                                          # 2
    "接收方再用同一个密钥把它解密。",                                    # 3
    "算法是公开的：任何人都可以研究 AES。",                              # 4
    "攻击者可能知道除密钥以外的一切，",                                  # 5
    "所以可选的密钥必须多到无法逐一搜索。",                              # 6
    "替换密码把每个字母",                                                # 7
    "换成另一个字母，而且总是同一个。",                                  # 8
    "它的密钥是一张打乱的字母表，",                                      # 9
    ("一共有 26 的阶乘种，多到试不完。",
     "一共有二十六的阶乘种，多到试不完。"),                              # 10
    "但它藏住了字母，却藏不住字母出现的次数。",                          # 11
    "在英文里，大约每八个字母就有一个是 e。",                            # 12
    "频率分析根据这些次数来猜字母，",                                    # 13
    "而出现的单词能证实这些猜测。",                                      # 14
    "AES 是一种分组密码：它每次加密 16 字节的分组。",                    # 15
    "密钥不变，同一个分组的输出也总是相同。",                            # 16
    "更长的消息要靠加密模式来处理。",                                    # 17
    "ECB 把每个分组单独加密，",                                          # 18
    "所以相同的明文分组会得到相同的密文分组。",                          # 19
    "在 CBC 里，每个明文分组",                                           # 20
    "先和前一个密文分组做异或，",                                        # 21
    "第一个分组则和初始向量，也就是 IV，做异或。",                       # 22
    "IV 不需要保密，但在同一个密钥下，",                                 # 23
    "它绝不能重复，在 CBC 里还必须不可预测。",                           # 24
    "加密前，填充会把最后一个分组填满。",                                # 25
    "在这个实验里，你会破解一个替换密码，",                              # 26
    "探索模式、填充和 IV，并用 C 程序找出一个密钥。",                    # 27
]


def xor(S, cx, cy, r=18):
    """The XOR sign: a circle with a plus."""
    return S.Shape([S.P(S.circle_path(cx, cy, r, r, start=-90, sweep=364), "object"),
                    S.P([(cx - r + 3, cy), (cx + r - 3, cy)], "detail"),
                    S.P([(cx, cy - r + 3), (cx, cy + r - 3)], "detail")])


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


def blk(f, S, text, x, y, gid, w=150, h=70, size=34, color=None):
    """A box with its label centred in it."""
    f.draw(S.cbox(x, y, w, h), gid=gid + "_box")
    f.write(text, x, y - size * 0.49, size, gid=gid, align="center", color=color or S.INK)


def film(f, S):
    # ---- 1. one shared key; only the key is secret
    f.scene()
    f.at(0)
    f.title()
    f.at(0, "对称")
    f.draw(S.person(100, 430, 230, pose="hold_r", face="happy"), gid="sender")
    f.at(1)
    f.draw(S.person(1180, 430, 230, pose="hold_l", face="happy"), gid="receiver")
    f.at(1, "共")
    f.draw(S.key(425, 160, 150), gid="key1")
    f.draw(S.key(855, 160, 150), gid="key2")
    f.at(2)
    f.draw(S.document(290, 270, 110, 140), gid="plain1")
    f.at(2, "明文")
    f.write("明文", 290, 356, 28, gid="plain1_l", color=S.GRAY, align="center")
    f.at(2, "加密")
    f.draw(S.arrow((362, 270), (490, 270), head=13), gid="enc_arrow")
    f.at(2, "密文")
    blk(f, S, "8f3a c19e", 640, 270, "ct", w=270, h=76)
    f.write("密文", 640, 326, 28, gid="ct_l", color=S.GRAY, align="center")
    f.at(3, "密钥")
    f.draw(S.arrow((790, 270), (918, 270), head=13), gid="dec_arrow")
    f.at(3, "解密")
    f.draw(S.document(990, 270, 110, 140), gid="plain2")
    f.at(4)
    blk(f, S, "AES", 150, 530, "aes", w=190, h=84)
    f.at(4, "公开")
    f.draw(S.eye(335, 530, 110), gid="eye")
    f.write("公开", 400, 516, 30, gid="public", color=S.GRAY)
    f.at(5)
    f.draw(S.person(630, 600, 200, pose="think", face="sly", hat="beanie"), gid="attacker")
    f.write("攻击者", 690, 410, 30, gid="att_l", color=S.RED)
    f.at(5, "密钥")
    f.draw(S.circle(425, 160, 92, 46), gid="ring1")
    f.draw(S.circle(855, 160, 92, 46), gid="ring2")
    f.at(6, "密钥")
    f.write("2^128 个密钥", 900, 474, 34, gid="nkeys")
    f.at(6, "多")
    f.write("多到搜不完", 900, 526, 26, gid="nkeys_l", color=S.GRAY)

    # ---- 2. substitution cipher and frequency analysis
    f.scene()
    xs = [190 + i * 62 for i in range(8)]
    f.at(7)
    f.write("明文", 40, 60, 26, gid="row_plain", color=S.GRAY)
    for i, ch in enumerate("abcdefgh"):
        f.write(ch, xs[i], 54, 34, gid=f"p_{ch}", align="center")
    f.write("...", 690, 54, 34, gid="p_more", align="center")
    f.at(8)
    f.write("密文", 40, 148, 26, gid="row_cipher", color=S.GRAY)
    for i, ch in enumerate("kzmsnwjv"):
        f.write(ch, xs[i], 142, 34, gid=f"c_{ch}", align="center")
    f.write("...", 690, 142, 34, gid="c_more", align="center")
    f.at(9)
    f.draw(S.brace(166, 714, 206), gid="key_brace")
    f.write("密钥", 440, 232, 28, gid="key_l", align="center")
    f.at(10)
    f.write("26! 个密钥", 830, 60, 34, gid="fact")
    f.at(10, "多")
    f.write("多到试不完", 830, 112, 26, gid="fact_l", color=S.GRAY)

    f.at(11)
    f.draw(S.line((56, 552), (540, 552), role="object"), gid="axis")
    f.at(11, "字母")
    for i, ch in enumerate("nxvks"):
        f.write(ch, 114 + i * 92, 564, 28, gid=f"bl_{ch}", align="center", color=S.RED if i == 0 else S.INK)
    f.write("密文中的次数", 180, 318, 26, gid="chart_t", color=S.GRAY)
    f.at(11, "次数")
    heights = [200, 148, 118, 94, 72]
    for i, h in enumerate(heights):
        x = 84 + i * 92
        f.draw(S.Shape([S.P([(x, 550), (x, 552 - h), (x + 60, 552 - h), (x + 60, 550)], "object",
                            S.RED if i == 0 else S.INK)]), gid=f"bar{i}")
    f.at(12)
    f.write("英文中", 640, 306, 30, gid="eng")
    f.at(12, "大约")
    f.write("每 8 个字母", 640, 360, 28, gid="eng2")
    f.at(12, "就")
    f.write("就有 1 个 e", 640, 410, 28, gid="eng3")
    f.at(13)
    e_card = f.card("e?", 660, 484, 34, gid="e_card", box_color=S.RED)
    f.at(13, "根据")
    f.drag(e_card, to=(114, 298), dur=1.2)
    f.at(14, "单词")
    f.write("xvn", 1040, 330, 34, gid="w_cipher")
    f.draw(S.arrow((1075, 378), (1075, 438), head=11), gid="w_arrow")
    f.at(14, "证实")
    f.write("the", 1040, 452, 34, gid="w_plain")
    f.draw(S.check(1150, 466, 50), gid="w_ok")

    # ---- 3. block cipher and ECB
    f.scene()
    cols = [380, 690, 1000]
    f.at(15)
    blk(f, S, "A+", 380, 150, "p1")
    f.write("16 字节", 256, 136, 28, gid="p1_size", color=S.GRAY, align="right")
    f.at(15, "分组")
    f.draw(S.arrow((380, 190), (380, 254), head=12), gid="a1")
    blk(f, S, "AES", 380, 300, "aes1", w=200, h=84)
    f.at(15, "加密")
    f.draw(S.arrow((380, 346), (380, 400), head=12), gid="b1")
    blk(f, S, "7f2c", 380, 440, "c1")
    f.at(16)
    f.draw(S.key(165, 300, 120), gid="k1")
    f.draw(S.arrow((234, 300), (274, 300), head=10), gid="k1_arrow")
    f.write("K", 155, 336, 28, gid="k1_l", color=S.GRAY)
    f.at(16, "总是")
    f.write("相同输入，相同输出", 380, 534, 28, gid="same_l", color=S.GRAY, align="center")
    f.at(17)
    for i, (x, t) in enumerate(zip(cols[1:], ["O-", "A+"]), 2):
        blk(f, S, t, x, 150, f"p{i}")
        f.draw(S.arrow((x, 190), (x, 254), head=12), gid=f"a{i}")
    f.at(17, "模式")
    for i, x in enumerate(cols[1:], 2):
        blk(f, S, "AES", x, 300, f"aes{i}", w=200, h=84)
    f.at(18)
    f.write("ECB", 40, 40, 34, gid="ecb")
    for i, x in enumerate(cols[1:], 2):
        f.draw(S.arrow((x, 346), (x, 400), head=12), gid=f"b{i}")
    f.at(18, "单独")
    blk(f, S, "e91b", 690, 440, "c2")
    blk(f, S, "7f2c", 1000, 440, "c3")
    f.at(19, "明文")
    f.draw(S.circle(380, 150, 100, 52), gid="eq_p1")
    f.draw(S.circle(1000, 150, 100, 52), gid="eq_p3")
    f.at(19, "密文")
    f.draw(S.circle(380, 440, 100, 52), gid="eq_c1")
    f.draw(S.circle(1000, 440, 100, 52), gid="eq_c3")

    # ---- 4. CBC and the IV
    f.scene()
    cc = [560, 960]
    f.at(20)
    f.write("CBC", 40, 40, 34, gid="cbc")
    for i, x in enumerate(cc):
        f.write("A+", x, 96, 34, gid=f"q{i}", align="center")
    f.write("XOR：异或", 40, 100, 24, gid="xor_l", color=S.GRAY)
    for i, x in enumerate(cc):
        blk(f, S, "AES", x, 300, f"e{i}", w=190, h=80)
    f.at(20, "明文")
    for i, x in enumerate(cc):
        f.draw(S.arrow((x, 140), (x, 170), head=9), gid=f"qa{i}")
        f.draw(xor(S, x, 198, 26), gid=f"x{i}")
        f.draw(S.arrow((x, 226), (x, 256), head=9), gid=f"xa{i}")
    f.at(21)
    for i, (x, t) in enumerate(zip(cc, ["3d8a", "5c17"])):
        f.draw(S.arrow((x, 344), (x, 392), head=9), gid=f"ea{i}")
        f.write(t, x, 410, 34, gid=f"d{i}", align="center")
    f.at(21, "做异")
    f.draw(S.dot(cc[0], 370, 4), gid="tap0")
    f.draw(elbow(S, [(cc[0], 370), (760, 370), (760, 198), (cc[1] - 30, 198)], color=S.RED), gid="chain0")
    f.at(22, "初")
    blk(f, S, "IV", 330, 198, "iv", w=120, h=64)
    f.draw(S.arrow((394, 198), (530, 198), head=11, color=S.RED), gid="iv_arrow")
    f.at(22, "IV")
    f.write("初始向量", 330, 244, 26, gid="iv_l", color=S.GRAY, align="center")
    f.at(23)
    f.draw(S.eye(95, 530, 110), gid="iv_eye")
    f.write("IV：不必保密", 164, 516, 30, gid="r1")
    f.at(24)
    f.write("不能重复", 500, 516, 30, gid="r2")
    f.write("同一密钥下", 500, 562, 26, gid="r2_l", color=S.GRAY)
    f.at(24, "CBC")
    f.write("不可预测", 900, 516, 30, gid="r3")
    f.write("CBC 中", 900, 562, 26, gid="r3_l", color=S.GRAY)

    # ---- 5. padding, and this lab
    f.scene()
    f.at(25)
    f.write("16 字节", 640, 46, 28, gid="pad_l", color=S.GRAY, align="center")
    f.draw(S.box(260, 92, 760, 96), gid="block")
    f.write("12345", 290, 123, 34, gid="bytes")
    f.at(25, "填充")
    f.draw(S.box(428, 270, 576, 70, role="detail", color=S.RED), gid="pad_box")
    f.write("填充", 716, 288, 34, gid="pad_t", color=S.RED, align="center")
    f.at(25, "填满")
    f.drag(["pad_box", "pad_t"], to=(716, 140), dur=1.1)
    f.at(26)
    f.write("本实验", 140, 252, 34, gid="lab_title")
    f.draw(S.underline(136, 140 + f.tw("本实验", 34) + 8, 296, color=S.GRAY), gid="lab_line")
    ys = [336, 416, 496]
    f.at(26, "替换")
    f.write("1  频率分析", 140, ys[0], 30, gid="t1")
    f.at(27, "模式")
    f.write("2-6  模式、填充、IV", 140, ys[1], 30, gid="t2")
    f.at(27, "密钥")
    f.write("7  用 C 找密钥", 140, ys[2], 30, gid="t3")
    f.draw(S.person(1000, 600, 260, pose="wave", face="happy"), gid="you")
