"""MD5 Collision Attack, in Chinese: the English storyboard's layout (../md5-collision.py), Chinese words.

Source: labs/md5-collision/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "MD5 碰撞攻击实验"
POSTER = 4          # md5collgen: one prefix, two files ending in P or Q, the same state, the same hash

LINES = [
    "在这个实验里，你会亲手制造真正的 MD5 碰撞。",                       # 0
    "哈希函数把任意输入映射成很短的哈希值：",                            # 1
    "MD5 的哈希值是 128 位。",                                           # 2
    "只改动一位，哈希值就变得毫不相干。",                                # 3
    "所以签名时，只需对文档的哈希值签名。",                                # 4
    "输入的数量远远多于哈希值，",                                        # 5
    "所以碰撞一定存在：",                                                # 6
    "也就是哈希值相同的不同输入。",                                      # 7
    "这种碰撞最容易找，因为两个输入都由攻击者挑选。",                    # 8
    "23 个人里，很可能有两个人生日相同。",                               # 9
    ("同理，MD5 碰撞大约要试 2 的 64 次方次，",
     "同理，MD5 碰撞大约要试二的六十四次方次，"),                        # 10
    ("但要对上指定的哈希值，大约要 2 的 128 次方次。",
     "但要对上指定的哈希值，大约要二的一百二十八次方次。"),              # 11
    "MD5 先填充消息，再按每块 64 字节读入。",                            # 12
    "压缩函数把每一块混入一个状态，",                                    # 13
    "也就是中间哈希值，简称 IHV。",                                      # 14
    "最后一个 IHV 就是哈希值。",                                         # 15
    "每个状态只取决于上一个状态和当前这一块。",                          # 16
    "2004 年，王小云的团队",                                             # 17
    "在实际中找到了 MD5 碰撞。",                                         # 18
    ("md5collgen 接收一个前缀，生成两个文件，",
     "MD5 coll gen 接收一个前缀，生成两个文件，"),                       # 19
    "末尾分别是 128 个算出的字节 P 和 Q。",                              # 20
    "两个文件不同，却到达了同一个状态，",                                # 21
    "所以即使加上相同的后缀，哈希值也一样。",                            # 22
    "对一个哈希值的签名，对所有同哈希的输入都有效。",                    # 23
    "先让无害的文件被签名，签名就同样适用于另一个。",                    # 24
    "在这个实验里，你会先做出两个 MD5 相同的文件，",                     # 25
    "再做出两个哈希相同、行为却不同的程序。",                            # 26
]


def ellipse(S, cx, cy, rx, ry, color=None):
    return S.Shape([S.P(S.circle_path(cx, cy, rx, ry, start=-100, sweep=366), "object", color or S.INK)])


def gear_label(f, S, x, y):
    f.draw(S.gear(x, y, 50, 9), gid="gear")
    f.write("md5collgen", x, y + 64, 28, gid="gear_l", color=S.GRAY, align="center")


def film(f, S):
    # ---- 1. a hash, one bit, signatures
    f.scene()
    f.at(0)
    f.title()
    f.at(0, "MD")
    f.card("pay $10", 100, 150, 34, gid="in1")
    f.at(1, "哈希")
    f.draw(S.arrow((300, 192), (462, 252), head=13), gid="in1_a")
    f.draw(S.cbox(560, 280, 180, 90), gid="md5box")
    f.write("哈希函数", 560, 342, 28, gid="md5box_l", color=S.GRAY, align="center")
    f.at(1, "很")
    f.draw(S.arrow((660, 256), (780, 182), head=13), gid="out1_a")
    f.write("abfdd834...", 796, 158, 34, gid="h1")
    f.at(2)
    f.write("MD5", 560, 263, 34, gid="md5box_t", align="center")
    f.card("pay $11", 100, 382, 34, gid="in2")
    f.at(2, "128")
    f.write("128 位", 796, 212, 30, gid="bits", color=S.GRAY)
    f.at(3)
    f.draw(S.arrow((300, 392), (462, 310), head=13), gid="in2_a")
    f.at(3, "位")
    bx = 100 + f.tw("pay $1", 34) + f.tw("1", 34) / 2
    f.draw(S.circle(bx, 399, 24, 30), gid="bit_ring")
    f.at(3, "哈希")
    f.draw(S.arrow((660, 306), (780, 380), head=13), gid="out2_a")
    f.write("f62481ef...", 796, 362, 34, gid="h2")
    f.at(4)
    f.draw(S.certificate(780, 528, 170, 120), gid="cert")
    f.write("签名", 888, 514, 30, gid="cert_l", color=S.GRAY)
    f.at(4, "文档")
    f.card("哈希", 450, 512, 34, gid="doc_h")
    f.draw(S.arrow((560, 530), (680, 530), head=13), gid="sig_a")

    # ---- 2. collisions must exist; the birthday effect
    f.scene()
    cx, cy, rx, ry = 470, 210, 175, 122
    ins = [(-110, -45), (-20, -80), (95, -55), (-130, 30), (-70, 5), (30, -10),
           (120, 35), (55, 70), (-40, 75)]
    hx, hy = 920, 210
    hs = [(-30, -26), (32, -20), (-22, 28)]
    f.at(5)
    f.draw(ellipse(S, cx, cy, rx, ry), gid="ins")
    for k, (dx, dy) in enumerate(ins):
        f.draw(S.dot(cx + dx, cy + dy, 4.5), gid=f"in{k}")
    f.write("输入", cx, 348, 26, gid="ins_l", color=S.GRAY, align="center")
    f.at(5, "多")
    f.draw(ellipse(S, hx, hy, 80, 66), gid="hs")
    for k, (dx, dy) in enumerate(hs):
        f.draw(S.dot(hx + dx, hy + dy, 4.5), gid=f"h{k}")
    f.write("哈希值", hx, 292, 26, gid="hs_l", color=S.GRAY, align="center")
    f.at(6, "碰撞")
    tx, ty = hx - 22, hy + 28
    f.draw(S.arrow((cx - 70, cy + 5), (tx - 8, ty - 2), bend=-0.06, head=12, color=S.RED), gid="col0")
    f.draw(S.arrow((cx + 55, cy + 70), (tx - 8, ty + 4), bend=0.04, head=12, color=S.RED), gid="col1")
    f.at(7)
    f.write("碰撞", 1012, 214, 28, gid="col_l", color=S.RED)
    f.at(8)
    f.draw(S.person(120, 430, 190, pose="point_r", face="sly", hat="beanie"), gid="att")
    f.at(8, "攻击")
    f.write("攻击者", 40, 166, 28, gid="att_l", color=S.RED)
    f.at(8, "挑选")
    f.draw(S.circle(cx - 70, cy + 5, 18, 18), gid="pick0")
    f.draw(S.circle(cx + 55, cy + 70, 18, 18), gid="pick1")
    f.at(9)
    for k in range(3):
        f.draw(S.person(80 + 70 * k, 592, 80, face="dots", seed=k), gid=f"bp{k}")
    f.write("...", 290, 560, 30, gid="bp_more")
    f.write("23 个人", 452, 486, 28, gid="bp_l", color=S.GRAY)
    f.at(9, "生日")
    f.draw(S.arrow((80, 488), (220, 488), bend=-0.32, head=10, color=S.RED, both=True), gid="bday")
    f.write("同一天生日", 452, 536, 28, gid="bday_l", color=S.RED)
    f.at(10, "试")
    f.write("碰撞：2^64 次", 780, 470, 28, gid="n64")
    f.at(11, "指定")
    f.write("指定哈希：2^128 次", 780, 530, 28, gid="n128")

    # ---- 3. how MD5 reads a message
    f.scene()
    fx = [280, 640, 1000]
    f.at(12)
    f.draw(S.box(100, 100, 1080, 76, role="detail"), gid="bar")
    f.at(12, "填充")
    f.draw(S.line((1108, 103), (1108, 173), role="fine"), gid="pad_div")
    f.write("填充", 1144, 122, 24, gid="pad_t", color=S.GRAY, align="center")
    f.at(12, "64")
    f.draw(S.line((460, 103), (460, 173), role="detail"), gid="div1")
    f.draw(S.line((820, 103), (820, 173), role="detail"), gid="div2")
    f.write("64 字节", 280, 124, 28, gid="b64", color=S.GRAY, align="center")
    f.at(13)
    for k, x in enumerate(fx):
        f.draw(S.arrow((x, 184), (x, 284), head=11), gid=f"down{k}")
        f.draw(S.cbox(x, 330, 130, 80), gid=f"f{k}")
        f.write("f", x, 314, 34, gid=f"f{k}_t", align="center")
    f.at(13, "状态")
    f.draw(S.arrow((140, 330), (208, 330), head=11), gid="s0")
    f.draw(S.arrow((352, 330), (568, 330), head=11), gid="s1")
    f.draw(S.arrow((712, 330), (928, 330), head=11), gid="s2")
    f.draw(S.arrow((1072, 330), (1176, 330), head=11), gid="s3")
    f.at(14)
    f.write("IHV0", 36, 316, 30, gid="ihv0")
    f.write("IHV1", 460, 350, 30, gid="ihv1", align="center")
    f.write("IHV2", 820, 350, 30, gid="ihv2", align="center")
    f.at(15, "哈希")
    f.write("哈希", 1128, 346, 30, gid="hash", color=S.RED, align="center")
    f.at(16, "取决")
    f.draw(S.circle(640, 330, 92, 62), gid="f1_ring")
    f.at(16, "当前")
    f.write("新 IHV = f(IHV, 块)", 640, 470, 34, gid="rule", color=S.RED, align="center")

    # ---- 4. md5collgen: identical prefix, P or Q, the same state
    f.scene()
    r1, r2 = 270, 450
    f.at(17)
    f.write("2004", 60, 40, 34, gid="y2004")
    f.at(17, "王小云")
    f.write("王小云等", 60, 98, 28, gid="wang", color=S.GRAY)
    f.at(18, "碰撞")
    f.write("MD5 碰撞", 186, 40, 34, gid="practical", color=S.RED)
    f.at(19)
    gear_label(f, S, 360, 494)
    f.at(19, "前缀")
    f.card("前缀", 70, 477, 34, gid="src")
    f.draw(S.arrow((70 + f.tw("前缀", 34) + 30, 494), (296, 494), head=12), gid="src_a")
    f.at(19, "两个")
    f.draw(S.arrow((398, 448), (526, r1 + 4), head=13), gid="g_a1")
    f.draw(S.arrow((414, 480), (526, r2 + 8), head=13), gid="g_a2")
    f.card("前缀", 552, r1 - 17, 34, gid="pre1")
    f.card("前缀", 552, r2 - 17, 34, gid="pre2")
    px = 552 + f.tw("前缀", 34) + 44
    f.at(20, "128")
    f.card("P", px, r1 - 17, 34, gid="P", box_color=S.RED)
    f.card("Q", px, r2 - 17, 34, gid="Q", box_color=S.RED)
    pc = px + f.tw("P", 34) / 2
    f.write("128 字节", pc, r1 - 84, 28, gid="b128", color=S.GRAY, align="center")
    f.at(21)
    f.draw(S.arrow((pc, r1 + 38), (pc, r2 - 38), head=10, color=S.RED, both=True), gid="same_a")
    f.write("同一状态", pc + 30, (r1 + r2) // 2 - 15, 30, gid="same_l", color=S.RED)
    sx = px + f.tw("Q", 34) + 44
    f.at(21, "状态")
    f.card("后缀", sx, r1 - 17, 34, gid="suf1", color=S.GRAY)
    f.card("后缀", sx, r2 - 17, 34, gid="suf2", color=S.GRAY)
    f.at(22, "后缀")
    x1 = sx + f.tw("后缀", 34) + 38
    f.write("= 9b2e", x1, r1 - 17, 34, gid="hash1")
    f.write("= 9b2e", x1, r2 - 17, 34, gid="hash2")
    hx2 = x1 + f.tw("= ", 34) + f.tw("9b2e", 34) / 2
    f.draw(S.arrow((hx2, r1 + 38), (hx2, r2 - 38), head=10, color=S.RED, both=True), gid="same_h")

    # ---- 5. signatures, and this lab
    f.scene()
    f.at(23)
    f.draw(S.document(170, 250, 150, 190, lines=0), gid="good")
    f.write("无害", 170, 362, 30, gid="good_l", color=S.GRAY, align="center")
    f.at(23, "签名")
    f.draw(S.certificate(170, 506, 180, 130), gid="cert5")
    f.at(23, "所有")
    f.draw(S.document(520, 250, 150, 190, lines=0), gid="bad")
    f.draw(S.bug(520, 258, 96), gid="bad_bug")
    f.write("有害", 520, 362, 30, gid="bad_l", color=S.RED, align="center")
    f.at(24)
    f.write("MD5 相同", 345, 98, 30, gid="same5", color=S.RED, align="center")
    f.draw(S.arrow((262, 250), (428, 250), head=11, color=S.RED, both=True), gid="same5_a")
    f.at(24, "签名")
    f.drag(["cert5"], to=(520, 506), dur=1.2)
    f.at(25)
    f.write("本实验", 720, 50, 34, gid="lab_title")
    f.draw(S.underline(716, 720 + f.tw("本实验", 34) + 8, 94, color=S.GRAY), gid="lab_line")
    ys = [156, 266, 376, 486]
    f.at(25, "MD")
    f.write("1  碰撞文件", 720, ys[0], 34, gid="t1")
    f.at(25, "文件")
    f.write("2  相同后缀", 720, ys[1], 34, gid="t2")
    f.at(26, "哈希")
    f.write("3  碰撞程序", 720, ys[2], 34, gid="t3")
    f.at(26, "行为")
    f.write("4  不同行为", 720, ys[3], 34, gid="t4")
