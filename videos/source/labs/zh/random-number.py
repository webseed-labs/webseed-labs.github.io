"""Pseudo Random Number Generation, in Chinese: the English storyboard's layout (../random-number.py), Chinese words.

Source: labs/random-number/learn.md (concepts) and tasks/ (what the lab asks; Task 2's file time is
2018-04-17 23:08:49 New York time, Unix time 1524020929).
"""
TITLE = "伪随机数生成实验"
POSTER = 3          # the time-seeded key, guessed

LINES = [
    "生成加密密钥的程序需要随机数。",                                    # 0
    "如果攻击者能猜出这些随机数，",                                      # 1
    "攻击者也就能猜出密钥。",                                            # 2
    "真随机数来自物理事件，",                                            # 3
    "比如电子噪声，或按键的时间。",                                      # 4
    "光靠软件造不出真随机数，",                                          # 5
    "所以软件用伪随机数生成器，也就是 PRNG。",                           # 6
    "它根据一个状态算出每个数，再更新这个状态。",                        # 7
    "种子决定初始状态，",                                                # 8
    "所以同一个种子总是给出同样的数。",                                  # 9
    "于是，密钥只和它的种子一样难猜。",                                  # 10
    "16 个字节看起来像一个 128 位的密钥，",                              # 11
    "可一百万个种子最多只能给出一百万个密钥。",                          # 12
    "常见的种子是 Unix 时间，也就是从 1970 年起的秒数。",                # 13
    "可时间并不是秘密。",                                                # 14
    "只要大致知道密钥是什么时候生成的，",                                # 15
    "就能把种子缩小到一小批，挨个去试。",                                # 16
    "熵衡量一个值有多难猜，单位是比特：",                                # 17
    ("n 比特就和抛 n 次硬币一样难猜。",
     "N 比特就和抛 N 次硬币一样难猜。"),                                  # 18
    "Linux 从按键、中断",                                                # 19
    "和磁盘请求中收集熵，",                                              # 20
    "再把它们混进一个熵池。",                                            # 21
    ("/dev/random 和 /dev/urandom 输出由它生成的字节。",
     "dev random 和 dev U random 输出由它生成的字节。"),                  # 22
    "密钥需要密码学安全的 PRNG，",                                       # 23
    "它之前的输出，无助于预测下一个比特。",                              # 24
    "而用 rand 时，一段输出就能预测其余的输出。",                        # 25
    "在本实验中，你会破解一个用时钟做种子的密钥，",                      # 26
    "再研究内核的熵和它的随机设备。",                                    # 27
]


def bolt(S, x, y, s=64):
    """A lightning bolt: an interrupt."""
    pts = [(x + 0.16 * s, y - 0.5 * s), (x - 0.16 * s, y + 0.04 * s), (x + 0.10 * s, y + 0.02 * s), (x - 0.14 * s, y + 0.5 * s)]
    return S.Shape([S.P(pts, "object")])


def pool(S, cx, cy, rx, ry):
    """The entropy pool: a wide basin with a stir inside."""
    rim = S.P(S.circle_path(cx, cy, rx, ry, start=-90, sweep=364), "object")
    return S.Shape([rim]) + S.arc_arrow(cx, cy + 4, rx * 0.42, 200, 500, head=12, ry=ry * 0.40)


def film(f, S):
    RED, GRAY = S.RED, S.GRAY

    # ---- 1. keys need random numbers; guess them and you have the key
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    f.draw(S.dice(230, 360, 230, n=5), gid="dice1", speed=1.6)
    f.draw(S.arrow((372, 360), (520, 360)), gid="a1")
    f.draw(S.key(690, 356, 340), gid="key1", speed=1.6)
    f.at(1, "攻击者")
    f.draw(S.person(1130, 600, 320, pose="hold_l", face="sly", hat="beanie", facing=-1), gid="att", speed=1.5)
    f.at(1, "随机数")
    f.draw(S.circle(230, 360, 156, 150), gid="guess_ring", speed=1.5)
    f.at(2)
    f.write("攻击者", 1130, 214, 34, gid="att_l", color=RED, align="center")
    f.at(2, "密钥")
    f.draw(S.key(980, 410, 150, color=RED), gid="key2")

    # ---- 2. physical randomness vs a PRNG: state, update, seed
    f.scene()
    f.at(3)
    f.write("物理", 60, 46, 32, gid="phys")
    f.at(3, "事件")
    f.draw(S.wave(60, 300, 168, amp=32, periods=5), gid="noise")
    f.at(4, "按键")
    f.draw(S.cbox(400, 168, 100, 92), gid="keycap")
    f.write("A", 400, 152, 36, gid="keycap_a", align="center")
    f.at(4, "时间")
    f.draw(S.clock(540, 168, 52), gid="kclock")
    f.at(5)
    f.write("软件", 740, 46, 32, gid="sw")
    f.draw(S.gear(796, 170, 62), gid="sw_gear")
    f.at(5, "造")
    f.draw(S.arrow((876, 170), (966, 170)), gid="sw_arrow")
    d = f.draw(S.dice(1054, 170, 100, n=3), gid="sw_dice")
    f.draw(S.strike(d, pad=8), gid="sw_x")

    f.at(6, "伪")
    f.draw(S.box(390, 290, 500, 290), gid="prng", speed=1.4)
    f.at(6, "PRNG")
    f.write("PRNG", 640, 310, 36, gid="prng_t", align="center")
    f.at(7, "状态")
    f.card("状态", 640, 430, 32, gid="state", align="center")
    f.at(7, "算出")
    f.draw(S.arrow((902, 404), (980, 388)), gid="out1_a")
    f.write("41  7  93", 1000, 368, 34, gid="out1")
    f.at(7, "更新")
    f.draw(S.arc_arrow(640, 448, 124, 200, 520, ry=66), gid="update")
    f.at(8, "种子")
    c1 = f.card("种子 42", 70, 378, 32, gid="seed1")
    f.draw(S.arrow((f.box(c1)[2] + 12, 396), (376, 410)), gid="seed1_a")
    f.at(9, "同")
    c2 = f.card("种子 42", 70, 492, 32, gid="seed2")
    f.draw(S.arrow((f.box(c2)[2] + 12, 508), (376, 480)), gid="seed2_a")
    f.at(9, "给出")
    f.draw(S.arrow((902, 476), (980, 500)), gid="out2_a")
    f.write("41  7  93", 1000, 484, 34, gid="out2", color=RED)

    # ---- 3. a key is only as strong as its seed; the time is a guessable seed
    f.scene()
    f.at(10)
    f.write("种子", 240, 60, 30, gid="slot_l", color=GRAY, align="center")
    f.draw(S.box(80, 108, 320, 88), gid="slot", speed=1.5)
    f.at(10, "密钥")
    f.draw(S.arrow((414, 152), (488, 152)), gid="s_a1")
    f.draw(S.cbox(610, 152, 230, 120), gid="g3", speed=1.4)
    f.write("PRNG", 610, 136, 36, gid="g3_t", align="center")
    f.draw(S.arrow((734, 152), (820, 152)), gid="s_a2")
    f.draw(S.key(950, 146, 220), gid="key3", speed=1.2)
    f.at(11, "128")
    f.write("128 位？", 1074, 112, 30, gid="k128", color=GRAY)
    f.at(12, "一百万")
    f.write("100 万个种子", 240, 228, 30, gid="m_seeds", color=RED, align="center")
    f.at(12, "最多")
    f.write("100 万个密钥", 950, 228, 30, gid="m_keys", color=RED, align="center")

    f.at(13)
    f.draw(S.clock(120, 446, 74), gid="clock3", speed=1.3)
    f.at(13, "Unix")
    f.write("Unix 时间", 230, 346, 34, gid="unix_l")
    f.at(13, "也")
    tcard = f.card("1524020929", 244, 418, 32, gid="tval")
    f.at(13, "秒数")
    f.write("从 1970 年起", 230, 488, 28, gid="since", color=GRAY)
    f.at(14)
    f.draw(S.arrow((600, 486), (1236, 486), head=14), gid="timeline", speed=1.6)
    f.draw(S.line((1140, 468), (1140, 504), role="detail"), gid="tick")
    f.draw(S.document(1140, 552, 76, 96, lines=2), gid="file")
    f.at(14, "秘密")
    f.write("不是秘密", 230, 544, 32, gid="notsecret", color=RED)
    f.at(15)
    f.draw(S.brace(750, 1138, 452), gid="window", speed=1.4)
    f.write("2 小时 = 7200 个种子", 944, 396, 30, gid="w_l", color=RED, align="center")
    f.at(16, "种子")
    f.drag(tcard, to=(240, 152), dur=1.2)
    f.draw(S.check(950, 64, 40), gid="found")

    # ---- 4. entropy, and where the kernel gets it
    f.scene()
    f.at(17)
    f.write("熵", 60, 44, 36, gid="ent_h")
    f.at(17, "难")
    for i, side in enumerate("正反正"):
        cx = 340 + i * 92
        f.draw(S.ring(cx, 66, 36, seed=i), gid=f"coin{i}")
        f.write(side, cx, 50, 28, gid=f"coin{i}_s", align="center")
    f.at(18)
    f.write("n 比特 = 抛 n 次硬币", 630, 50, 30, gid="ent_n", color=GRAY)

    f.at(19)
    f.draw(S.cbox(110, 232, 96, 88), gid="src_key", speed=1.3)
    f.write("A", 110, 216, 34, gid="src_key_a", align="center")
    f.at(19, "按键")
    f.write("按键", 186, 216, 32, gid="src_key_l", color=GRAY)
    f.at(19, "中断")
    f.draw(bolt(S, 110, 380, 110), gid="src_irq")
    f.write("中断", 186, 364, 32, gid="src_irq_l", color=GRAY)
    f.at(20, "磁盘")
    f.draw(S.database(110, 530, 90, 104), gid="src_disk", speed=1.3)
    f.write("磁盘", 186, 514, 32, gid="src_disk_l", color=GRAY)
    f.at(20, "收")
    f.draw(S.vbrace(440, 180, 580, depth=28), gid="in_brace", speed=1.5)
    f.at(21)
    f.draw(S.arrow((484, 380), (560, 380)), gid="in_a")
    f.draw(pool(S, 740, 384, 170, 84), gid="pool", speed=1.5)
    f.at(21, "熵池")
    f.write("熵池", 740, 494, 34, gid="pool_l", align="center")
    f.at(22)
    f.draw(S.arrow((914, 352), (980, 284), bend=0.08), gid="out_r")
    f.write("/dev/random", 966, 236, 34, gid="dr")
    f.at(22, "U")
    f.draw(S.arrow((914, 416), (980, 484), bend=-0.08), gid="out_u")
    f.write("/dev/urandom", 950, 490, 32, gid="du")

    # ---- 5. generators for keys, and this lab
    f.scene()
    f.at(23)
    f.draw(S.shield(740, 196, 170), gid="cs_icon", speed=1.6)
    f.write("CSPRNG", 864, 116, 40, gid="cs")
    f.at(24, "之前")
    f.write("0 1 1 0 1", 864, 206, 40, gid="cs_bits")
    f.at(24, "预测")
    f.write("?", 864 + f.tw("0 1 1 0 1", 40) + 28, 206, 40, gid="cs_next", color=RED)
    f.at(25, "rand")
    f.draw(S.eye(740, 470, 170), gid="rand_icon", speed=1.6)
    f.write("rand", 864, 396, 40, gid="rand")
    f.at(25, "一段")
    f.write("0 1 1 0 1", 864, 486, 40, gid="r_bits")
    f.at(25, "预测")
    f.write("1 0 0", 864 + f.tw("0 1 1 0 1", 40) + 28, 486, 40, gid="r_next", color=RED)

    f.at(26)
    f.write("本实验", 60, 64, 38, gid="lab_h")
    f.draw(S.underline(56, 60 + f.tw("本实验", 38) + 8, 114, color=GRAY), gid="lab_line")
    f.at(26, "破解")
    f.write("1  破解时钟种子密钥", 60, 206, 36, gid="t1")
    f.at(27, "内核")
    f.write("2  内核的熵", 60, 346, 36, gid="t2")
    f.at(27, "随机")
    f.write("3  随机设备", 60, 486, 36, gid="t3")
