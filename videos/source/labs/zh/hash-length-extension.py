"""Hash Length Extension, in Chinese: the English storyboard's layout (../hash-length-extension.py), Chinese words.

Source: labs/hash-length-extension/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "哈希长度扩展攻击实验"
POSTER = 4          # the extension: load the digest as the state, hash one more block, forge a MAC

LINES = [
    "在这个实验里，你要攻击一台会检查 MAC 的服务器。",                   # 0
    ("SHA-256 把任意消息映射成很短的摘要：256 位。",
     "SHA 二五六 把任意消息映射成很短的摘要：二百五十六位。"),          # 1
    "它是单向的：无法从摘要反推出消息。",                                # 2
    "哈希没有密钥，所以任何人都能计算。",                                # 3
    "消息认证码 MAC，是用消息和共享密钥算出的标签。",                    # 4
    "这台服务器对密钥、冒号和请求一起做哈希。",                          # 5
    "服务器重新计算一遍，再进行比较。",                                  # 6
    "没有密钥，谁都不应该造出有效的标签。",                              # 7
    ("SHA-256 按 64 字节分块处理，从固定起点开始。",
     "SHA 二五六 按 64 字节分块处理，从固定起点开始。"),                # 8
    "压缩函数把每一块混入状态。",                                        # 9
    ("哈希之前要先填充：先加 0x80，再补零，",
     "哈希之前要先填充：先加十六进制八零，再补零，"),                    # 10
    "最后是消息的位数，用来填满最后一块。",                              # 11
    "所以，摘要就是最终的状态。",                                        # 12
    "任何人拿到摘要，都能把它载入为状态。",                              # 13
    "再哈希更多的块，就能得到有效的摘要，",                              # 14
    "对应原消息、它的填充，再加上额外数据。",                            # 15
    "你只需要原消息的长度，不需要它的内容。",                            # 16
    "所以，密钥放在前面时，只要知道它的长度，",                          # 17
    "就能给更长的请求伪造 MAC，",                                      # 18
    "而服务器会接受它。",                                                # 19
    ("解决办法是 HMAC：它从密钥派生出两个密钥。",
     "解决办法是 H MAC：它从密钥派生出两个密钥。"),                      # 20
    "先用第一个密钥对消息做哈希。",                                      # 21
    "再用第二个密钥对这个结果做哈希。",                                  # 22
    "在这个实验里，你会发送请求、构造填充，",                            # 23
    ("伪造请求，再用 HMAC 修复服务器。",
     "伪造请求，再用 H MAC 修复服务器。"),                               # 24
]


def blk(f, S, text, x, y, gid, w=150, h=70, size=34, color=None):
    """A box with its label centred in it."""
    f.draw(S.cbox(x, y, w, h), gid=gid + "_box")
    f.write(text, x, y - size * 0.49, size, gid=gid, align="center", color=color or S.INK)


def film(f, S):
    # ---- 1. a one-way hash, with no key
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    f.draw(S.document(140, 260, 130, 166), gid="msg")
    f.write("消息", 140, 356, 30, gid="msg_l", color=S.GRAY, align="center")
    f.draw(S.arrow((220, 260), (322, 260), head=13), gid="in_a")
    f.at(1, "任意")
    f.draw(S.cbox(450, 260, 240, 96), gid="sha")
    f.write("SHA-256", 450, 243, 34, gid="sha_t", align="center")
    f.at(1, "摘要")
    f.draw(S.arrow((582, 260), (662, 260), head=13), gid="out_a")
    f.write("7d5f750f...", 676, 243, 34, gid="dig")
    f.at(1, "二百")
    f.write("256 位", 676, 296, 30, gid="bits", color=S.GRAY)
    f.at(2, "无法")
    f.draw(S.arrow((850, 350), (252, 378), bend=-0.12, head=13, color=S.RED), gid="back")
    f.at(2, "反")
    f.draw(S.cross(550, 398, 56), gid="back_x")
    f.write("单向", 550, 440, 34, gid="oneway", color=S.RED, align="center")
    f.at(3)
    f.draw(S.key(450, 158, 160), gid="nokey")
    f.draw(S.cross(450, 158, 80), gid="nokey_x")
    f.at(3, "所以")
    f.draw(S.person(330, 600, 200, face="happy"), gid="p1")
    f.at(3, "任何")
    f.draw(S.person(1020, 600, 210, face="sly", hat="beanie"), gid="att1")
    f.write("攻击者", 1020, 346, 30, gid="att1_l", color=S.RED, align="center")

    # ---- 2. a MAC: a key in the hash
    f.scene()
    f.at(4)
    f.draw(S.person(140, 380, 230, pose="hold_r", face="happy"), gid="user")
    f.at(4, "MAC")
    mac = f.card("MAC", 490, 230, 34, gid="mac", box_color=S.RED)
    f.at(4, "用")
    msg = f.card("lstcmd=1", 250, 230, 34, gid="req")
    f.at(4, "共享")
    f.draw(S.key(140, 100, 150), gid="key_u")
    f.at(5)
    f.draw(S.server(1150, 380, 150, 240), gid="srv")
    f.draw(S.key(1150, 94, 150), gid="key_s")
    f.at(5, "密钥")
    f.write("MAC = SHA-256(", 100, 440, 34, gid="form1")
    x2 = 100 + f.tw("MAC = SHA-256(", 34) + 4
    f.write("密钥", x2, 440, 34, gid="form2", color=S.RED)
    f.write(":请求)", x2 + f.tw("密钥", 34) + 4, 440, 34, gid="form3")
    f.at(6)
    f.drag(msg + mac, by=(390, 0), dur=1.2)
    f.at(6, "比较")
    f.draw(S.check(1030, 252, 56), gid="ok")
    f.at(7)
    f.draw(S.person(1110, 600, 200, pose="think", face="sly", hat="beanie"), gid="att2")
    f.write("攻击者", 860, 452, 30, gid="att2_l", color=S.RED)
    f.at(7, "有效")
    f.write("MAC = ?", 860, 510, 34, gid="att2_q", color=S.RED)

    # ---- 3. SHA-256's blocks and padding
    f.scene()
    f.at(8)
    f.draw(S.box(100, 110, 1080, 76, role="detail"), gid="bar")
    f.draw(S.line((640, 113), (640, 183), role="detail"), gid="div")
    f.write("64 字节", 370, 64, 26, gid="b64", color=S.GRAY, align="center")
    f.write("消息", 470, 131, 30, gid="m_t", color=S.GRAY, align="center")
    f.write("...", 740, 133, 30, gid="m_more", color=S.GRAY, align="center")
    f.at(8, "固定")
    f.write("固定起点", 30, 317, 26, gid="iv", color=S.GRAY)
    f.draw(S.arrow((236, 330), (294, 330), head=11), gid="s0")
    f.at(9)
    for k, x in enumerate([370, 910]):
        f.draw(S.arrow((x, 194), (x, 284), head=11), gid=f"down{k}")
        f.draw(S.cbox(x, 330, 140, 84), gid=f"f{k}")
        f.write("f", x, 313, 34, gid=f"f{k}_t", align="center")
    f.at(9, "状态")
    f.draw(S.arrow((446, 330), (834, 330), head=11), gid="s1")
    f.write("状态", 640, 348, 28, gid="state_l", color=S.GRAY, align="center")
    f.draw(S.arrow((986, 330), (1058, 330), head=11), gid="s2")
    f.at(10, "填充")
    f.draw(S.line((840, 113), (840, 183), role="fine"), gid="pd0")
    f.at(10, "十六")
    f.write("80", 868, 134, 28, gid="p80", color=S.RED, align="center")
    f.draw(S.line((896, 113), (896, 183), role="fine"), gid="pd1")
    f.at(10, "补")
    f.write("00 ... 00", 990, 134, 28, gid="p00", color=S.RED, align="center")
    f.draw(S.line((1086, 113), (1086, 183), role="fine"), gid="pd2")
    f.at(11)
    f.write("长度", 1133, 132, 28, gid="plen", color=S.RED, align="center")
    f.write("消息位数", 1180, 64, 24, gid="plen_l", color=S.GRAY, align="right")
    f.at(12, "摘要")
    f.write("摘要", 1070, 315, 30, gid="dig_t", color=S.RED)
    f.at(12, "最终")
    f.write("摘要 = 最终状态", 640, 452, 34, gid="rule", color=S.RED, align="center")

    # ---- 4. length extension
    f.scene()
    f.at(13)
    blk(f, S, "7d5f...", 400, 352, "d0", w=190, h=70)
    f.draw(S.arrow((502, 352), (862, 352), head=11), gid="st_a")
    f.write("状态", 682, 310, 28, gid="st_l", color=S.GRAY, align="center")
    f.at(13, "状态")
    f.draw(S.cbox(940, 352, 140, 84), gid="fx")
    f.write("f", 940, 335, 34, gid="fx_t", align="center")
    f.at(14)
    f.draw(S.box(100, 120, 1080, 76, role="detail"), gid="bar")
    f.draw(S.line((700, 123), (700, 193), role="detail"), gid="bar_d")
    f.at(14, "更多")
    f.write("额外数据", 850, 141, 30, gid="ext_t", color=S.RED, align="center")
    f.draw(S.line((1000, 123), (1000, 193), role="fine"), gid="ext_d")
    f.write("填充", 1090, 142, 28, gid="ext_p", color=S.GRAY, align="center")
    f.draw(S.arrow((940, 204), (940, 306), head=11), gid="ext_a")
    f.at(14, "有效")
    f.draw(S.arrow((1016, 352), (1078, 352), head=11), gid="new_a")
    f.write("e2b9...", 1090, 337, 30, gid="d1", color=S.RED)
    f.at(15, "原")
    f.write("密钥", 192, 141, 30, gid="o_key", color=S.RED)
    f.write(":请求", 292, 141, 30, gid="o_req", color=S.GRAY)
    f.at(15, "填充")
    f.draw(S.line((560, 123), (560, 193), role="fine"), gid="o_d")
    f.write("填充", 630, 142, 28, gid="o_p", color=S.GRAY, align="center")
    f.at(16, "长度")
    f.draw(S.brace(104, 556, 104, down=False), gid="len_b")
    f.write("长度", 330, 42, 28, gid="len_l", align="center")
    f.at(16, "内容")
    f.draw(S.person(130, 600, 190, pose="point_r", face="sly", hat="beanie"), gid="att")
    f.write("攻击者", 130, 364, 30, gid="att_l", color=S.RED, align="center")
    f.at(17, "密钥")
    f.draw(S.circle(232, 158, 58, 40), gid="key_r")
    f.draw(S.server(1170, 600, 130, 190), gid="srv2")
    f.at(18, "请求")
    f.draw(S.arrow((240, 530), (1090, 530), head=13, color=S.RED), gid="fr_a")
    f.at(18, "MAC")
    f.write("请求 + MAC", 665, 478, 30, gid="fr_l", color=S.RED, align="center")
    f.at(19, "接受")
    f.draw(S.check(1046, 466, 60), gid="ok2")

    # ---- 5. HMAC, and this lab
    f.scene()
    r1, r2 = 130, 270
    f.at(20)
    f.draw(S.server(1180, 340, 130, 200), gid="srv3")
    f.draw(S.shield(1180, 82, 90), gid="shield")
    f.at(20, "从")
    f.draw(S.key(150, 200, 150), gid="sk")
    f.write("密钥", 150, 238, 26, gid="sk_l", color=S.GRAY, align="center")
    f.at(20, "派生")
    f.draw(S.vbrace(266, 90, 310, right=False), gid="sk_b")
    blk(f, S, "密钥 1", 360, r1, "k1", w=160)
    blk(f, S, "密钥 2", 360, r2, "k2", w=160)
    f.at(21)
    blk(f, S, "m", 495, r1, "m", w=80)
    f.at(21, "密钥")
    f.draw(S.arrow((540, r1), (590, r1), head=10), gid="h1_a")
    blk(f, S, "H", 640, r1, "h1", w=90, h=76)
    f.at(21, "哈希")
    f.draw(S.arrow((690, r1), (740, r1), head=10), gid="h1_b")
    blk(f, S, "内层", 820, r1, "inner")
    f.at(22)
    f.draw(S.arrow((820, r1 + 40), (820, r2 - 42), head=10), gid="in_down")
    f.at(22, "第二")
    f.draw(S.arrow((446, r2), (770, r2), head=10), gid="k2_a")
    f.at(22, "结果")
    blk(f, S, "H", 820, r2, "h2", w=90, h=76)
    f.at(22, "哈希")
    f.draw(S.arrow((870, r2), (924, r2), head=10), gid="h2_b")
    f.write("HMAC", 934, r2 - 17, 34, gid="hmac", color=S.RED)
    f.at(23)
    f.write("本实验", 120, 366, 34, gid="lab_t")
    f.draw(S.underline(116, 120 + f.tw("本实验", 34) + 8, 410, color=S.GRAY), gid="lab_u")
    f.at(23, "请求")
    f.write("1  发送请求", 120, 432, 28, gid="t1")
    f.at(23, "填充")
    f.write("2  构造填充", 120, 478, 28, gid="t2")
    f.at(24)
    f.write("3  伪造", 120, 524, 28, gid="t3")
    f.at(24, "修复")
    f.write("4  HMAC", 120, 568, 28, gid="t4")
    f.draw(S.person(760, 600, 230, pose="wave", face="happy"), gid="you")
