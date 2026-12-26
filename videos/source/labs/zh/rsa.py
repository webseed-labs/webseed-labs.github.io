"""RSA, in Chinese: the English storyboard's layout (../rsa.py), Chinese words.

Source: labs/rsa/learn.md (concepts, and its toy key n = 33, e = 3, d = 7, so p = 3, q = 11, phi(n) = 20;
m = 4 encrypts to c = 31, and signs to s = 4^7 mod 33 = 16) and tasks/ (what the lab asks).
Captions say formulas in words; the board writes them.
"""
TITLE = "RSA 公钥加密与签名实验"
POSTER = 3          # Bob encrypts with the public key; only Alice's private key decrypts

LINES = [
    "RSA 是最早出现的公钥密码系统之一。",                                    # 0
    "它建立在模运算之上：",                                              # 1
    ("a mod n，就是用 a 除以 n 得到的余数，",
     "a 模 n，就是用 a 除以 n 得到的余数，"),                                    # 2
    ("所以 15 mod 12 等于 3，就像钟表上那样。",
     "所以 15 模 12 等于 3，就像钟表上那样。"),                             # 3
    "要生成密钥，先选两个随机的大素数，p 和 q。",                         # 4
    "把它们相乘，得到 n，",                                                # 5
    "再算出 n 的 phi 值：p 减 1，乘以 q 减 1。",                         # 6
    "选定 e，再算出 d，",                                                # 7
    "让 e 乘以 d，再模 n 的 phi 值，结果等于 1。",                       # 8
    "公钥是 e 和 n，可以交给任何人。",                                   # 9
    "私钥是 d，由它的持有者秘密保管。",                                      # 10
    "一条消息先要变成一个数 m，它比 n 小。",                                     # 11
    "要用公钥加密，就算 c 等于 m 的 e 次方模 n。",                              # 12
    "只有私钥才能解密：m 等于 c 的 d 次方模 n。",                          # 13
    "签名则是把这两把密钥反过来用。",                                        # 14
    "由持有者来签名：s 等于 m 的 d 次方模 n。",                              # 15
    "任何拥有公钥的人，都能算出 s 的 e 次方模 n。",                      # 16
    "如果算出来的结果是 m，签名就有效。",                                        # 17
    "证书，就是一个名字加上它的公钥，",                                      # 18
    "再由证书颁发机构用这种方式签名。",                                    # 19
    "只凭 e 和 n 求出 d，就和分解 n 一样难，",                               # 20
    "而目前还没有已知的方法，能快速分解很大的 n。",                          # 21
    "在本实验中，你会推导出 d，进行加密和解密，",                        # 22
    "签名和验证，最后再检查一张证书。",                                    # 23
]


def clock_face(S, cx, cy, r):
    """A round clock with 12, 3, 6, 9 and one hand on 3."""
    return S.Shape([S.P(S.circle_path(cx, cy, r, r, start=-90, sweep=364), "object"),
                    S.P([(cx, cy), (cx + 0.52 * r, cy + 2)], "detail")])


def seal(S, x, y, r=22):
    """A red wax seal with two ribbons: the issuer's signature."""
    RED = S.RED
    return S.Shape([S.P(S.circle_path(x, y, r, r, start=-90, sweep=362), "detail", RED),
                    S.P([(x - 0.45 * r, y + 0.9 * r), (x - 0.8 * r, y + 2.0 * r)], "detail", RED),
                    S.P([(x + 0.45 * r, y + 0.9 * r), (x + 0.8 * r, y + 2.0 * r)], "detail", RED)])


def film(f, S):
    RED, GRAY = S.RED, S.GRAY

    # ---- 1. arithmetic mod n, on a clock
    f.scene()
    f.at(0)
    f.title()
    f.at(1, "模")
    cx, cy, r = 940, 354, 190
    f.draw(clock_face(S, cx, cy, r), gid="clock", speed=1.4)
    f.write("12", cx, cy - r + 26, 34, gid="c12", align="center")
    f.write("3", cx + r - 42, cy - 17, 34, gid="c3", align="center")
    f.at(2)
    f.write("a mod n", 70, 214, 42, gid="amodn")
    f.at(2, "余数")
    f.write("= a / n 的余数", 70, 294, 32, gid="amodn_def", color=GRAY)
    f.at(3)
    f.write("15 mod 12 = 3", 70, 430, 46, gid="ex15")
    f.at(3, "等于")
    f.draw(S.arc_arrow(cx, cy, r + 46, -90, 360, color=RED), gid="turn", speed=1.4)
    f.at(3, "钟表")
    f.draw(S.circle(cx + r - 42, cy, 32, color=RED), gid="c3_ring")

    # ---- 2. making a key pair (learn.md's toy key in grey)
    f.scene()
    f.at(4)
    f.draw(S.person(1140, 600, 230, pose="think", face="happy", facing=-1), gid="owner")
    f.at(4, "素数")
    f.write("p, q", 70, 70, 34, gid="r1")
    f.write("3, 11", 640, 72, 30, gid="r1_v", color=GRAY)
    f.at(5, "相乘")
    f.write("n = p * q", 70, 160, 34, gid="r2")
    f.write("33", 640, 162, 30, gid="r2_v", color=GRAY)
    f.at(6, "phi")
    f.write("phi(n) = (p - 1)(q - 1)", 70, 250, 34, gid="r3")
    f.write("20", 640, 252, 30, gid="r3_v", color=GRAY)
    f.at(7)
    f.write("e = 3, d = 7", 640, 342, 30, gid="r4_v", color=GRAY)
    f.at(8)
    f.write("e * d mod phi(n) = 1", 70, 340, 34, gid="r4")
    f.at(9, "公钥")
    f.card("公钥 (e, n)", 84, 440, 30, gid="pub")
    f.at(9, "任何")
    f.draw(S.arrow((84 + f.tw("公钥 (e, n)", 30) + 30, 458), (530, 458)), gid="pub_a")
    f.write("任何人", 548, 442, 30, gid="anyone", color=GRAY)
    f.at(10, "私钥")
    f.card("私钥 d", 84, 540, 30, gid="priv", box_color=RED)
    f.at(10, "持有者")
    f.write("持有者", 1140, 326, 30, gid="owner_l", align="center")
    f.at(10, "秘密")
    f.draw(S.lock(84 + f.tw("私钥 d", 30) + 64, 556, 46), gid="priv_lock")

    # ---- 3. Bob encrypts with the public key; only Alice's private key decrypts
    f.scene()
    f.at(11)
    bob = S.person(120, 600, 330, pose="hold_r", face="happy")
    alice = S.person(1160, 600, 330, pose="hold_l", face="happy", facing=-1)
    f.draw(bob, gid="bob", speed=1.7)
    f.at(11, "m")
    f.write("m = 4", 250, 474, 40, gid="m1")
    f.at(11, "比")
    f.draw(alice, gid="alice", speed=1.7)
    f.at(12)
    f.write("c = m^e mod n", 430, 110, 38, gid="enc_f", align="center")
    bx, by = bob["hand_r"]
    f.draw(S.key(bx + 52, by, 104), gid="bob_key")
    f.at(12, "m")
    f.draw(S.arrow((250 + f.tw("m = 4", 40) + 18, 496), (488, 496)), gid="enc_a")
    f.at(12, "模")
    c = f.card("c = 31", 512, 474, 40, gid="cval")
    f.at(13)
    ax, ay = alice["hand_l"]
    f.draw(S.key(ax - 52, ay, 104, color=RED), gid="alice_key")
    f.write("m = c^d mod n", 850, 110, 38, gid="dec_f", align="center")
    f.at(13, "解密")
    f.drag(c, to=(716, 496), dur=1.2)
    f.at(13, "模")
    f.draw(S.arrow((830, 496), (904, 496)), gid="dec_a")
    f.write("m = 4", 920, 474, 40, gid="m2")

    # ---- 4. signatures and certificates
    f.scene()
    f.at(14)
    f.draw(S.person(110, 600, 260, pose="hold_r", face="happy"), gid="owner4", speed=1.7)
    f.write("持有者", 110, 290, 32, gid="owner4_l", align="center")
    f.at(15)
    f.write("s = m^d mod n", 60, 92, 38, gid="sign_f")
    f.at(15, "次方")
    sig = f.card("m = 4,  s = 16", 74, 196, 32, gid="signed", box_color=RED)
    f.at(16)
    f.drag(sig, to=(960, 214), dur=1.2)
    f.at(16, "算出")
    f.draw(S.person(1170, 600, 260, pose="think", face="neutral", facing=-1), gid="anyone4", speed=1.7)
    f.write("任何人", 1170, 290, 32, gid="anyone4_l", align="center")
    f.write("s^e mod n", 780, 92, 38, gid="chk_f")
    f.at(17, "m")
    f.write("= m", 780 + f.tw("s^e mod n", 38) + 18, 92, 38, gid="chk_m")
    f.draw(S.check(780 + f.tw("s^e mod n = m", 38) + 52, 108, 44), gid="valid_tick")

    f.at(18)
    f.draw(S.box(370, 316, 540, 266), gid="cert", speed=1.8)
    f.at(18, "名字")
    f.write("www.example.org", 404, 392, 32, gid="cert_name")
    f.at(18, "公钥")
    f.write("公钥", 404, 462, 32, gid="cert_key")
    f.at(19, "机构")
    f.write("CA", 832, 480, 30, gid="cert_ca", color=RED)
    f.at(19, "签名")
    f.draw(seal(S, 786, 494, 30), gid="cert_seal")

    # ---- 5. why factoring protects d; this lab
    f.scene()
    f.at(20)
    f.write("e, n", 70, 96, 40, gid="f_en")
    f.draw(S.arrow((70 + f.tw("e, n", 40) + 24, 120), (330, 120)), gid="f_a1")
    f.write("d ?", 352, 96, 40, gid="f_d", color=RED)
    f.at(20, "分解")
    f.write("n", 70, 290, 40, gid="f_n")
    f.draw(S.arrow((118, 314), (330, 314)), gid="f_a2")
    f.write("p, q", 352, 290, 40, gid="f_pq")
    f.at(20, "难")
    f.write("一样难", 70, 200, 30, gid="f_as", color=GRAY)
    f.at(21, "没有")
    f.draw(S.cross(224, 314, 40), gid="f_x")
    f.at(21, "很")
    f.write("2048 位或更多", 70, 420, 30, gid="f_2048", color=GRAY)

    f.at(22)
    f.write("本实验", 720, 60, 36, gid="lab_h")
    f.draw(S.underline(716, 720 + f.tw("本实验", 36) + 8, 106, color=GRAY), gid="lab_line")
    f.at(22, "推导")
    f.write("1  推导 d", 720, 170, 32, gid="t1")
    f.at(22, "加密")
    f.write("2  加密、解密", 720, 275, 32, gid="t2")
    f.at(23)
    f.write("3  签名、验证", 720, 380, 32, gid="t3")
    f.at(23, "证书")
    f.write("4  检查证书", 720, 485, 32, gid="t4")
