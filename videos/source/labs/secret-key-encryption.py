"""Secret-Key Encryption: one shared key, substitution and frequency analysis, block ciphers, ECB, CBC, IVs, padding.

Source: labs/secret-key-encryption/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "Secret-Key Encryption Lab"
POSTER = 3          # the ECB page: equal plaintext blocks give equal ciphertext blocks

LINES = [
    "In this lab you work with secret-key encryption.",                     # 0
    "Sender and receiver share one key.",                                   # 1
    "The sender encrypts plaintext into ciphertext,",                       # 2
    "and the receiver decrypts it with the same key.",                      # 3
    "The algorithm is public: anyone can study AES.",                       # 4
    "An attacker may know everything but the key,",                         # 5
    "so keys must come from a set too large to search.",                    # 6
    "A substitution cipher replaces each letter",                           # 7
    "with another, always the same one.",                                   # 8
    "Its key is a shuffled alphabet,",                                      # 9
    ("one of 26 factorial, too many to try.",
     "one of twenty-six factorial, too many to try."),                  # 10
    "But it hides each letter, not how often it appears.",                  # 11
    "In English, about one letter in eight is an e.",                       # 12
    "Frequency analysis matches these counts to guess letters,",            # 13
    "and words that appear confirm the guesses.",                           # 14
    "AES is a block cipher: it encrypts 16-byte blocks.",                   # 15
    "For one key, a block always gives the same output.",                   # 16
    "A mode of operation handles longer messages.",                         # 17
    "ECB encrypts each block on its own,",                                  # 18
    "so equal plaintext blocks give equal ciphertext blocks.",              # 19
    ("In CBC, each plaintext block is first XORed",
     "In CBC, each plaintext block is first ex-ored"),                      # 20
    "with the ciphertext block before it,",                                 # 21
    "and the first with an initial vector, the IV.",                        # 22
    "The IV need not be secret, but it must never repeat",                  # 23
    "under one key, and in CBC it must be unpredictable.",                  # 24
    "Padding fills the last block before encryption.",                      # 25
    "In this lab you break a substitution cipher,",                         # 26
    "explore modes, padding and IVs, and find a key in C.",                 # 27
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
    f.at(0, "secret")
    f.draw(S.person(100, 430, 230, pose="hold_r", face="happy"), gid="sender")
    f.at(1)
    f.draw(S.person(1180, 430, 230, pose="hold_l", face="happy"), gid="receiver")
    f.at(1, "share")
    f.draw(S.key(425, 160, 150), gid="key1")
    f.draw(S.key(855, 160, 150), gid="key2")
    f.at(2)
    f.draw(S.document(290, 270, 110, 140), gid="plain1")
    f.at(2, "encrypts")
    f.draw(S.arrow((362, 270), (490, 270), head=13), gid="enc_arrow")
    f.at(2, "plaintext")
    f.write("plaintext", 290, 356, 28, gid="plain1_l", color=S.GRAY, align="center")
    f.at(2, "ciphertext")
    blk(f, S, "8f3a c19e", 640, 270, "ct", w=270, h=76)
    f.write("ciphertext", 640, 326, 28, gid="ct_l", color=S.GRAY, align="center")
    f.at(3, "decrypts")
    f.draw(S.arrow((790, 270), (918, 270), head=13), gid="dec_arrow")
    f.at(3, "same")
    f.draw(S.document(990, 270, 110, 140), gid="plain2")
    f.at(4)
    blk(f, S, "AES", 150, 530, "aes", w=190, h=84)
    f.at(4, "anyone")
    f.draw(S.eye(335, 530, 110), gid="eye")
    f.write("public", 400, 516, 30, gid="public", color=S.GRAY)
    f.at(5, "attacker")
    f.draw(S.person(630, 600, 200, pose="think", face="sly", hat="beanie"), gid="attacker")
    f.write("attacker", 690, 410, 30, gid="att_l", color=S.RED)
    f.at(5, "key")
    f.draw(S.circle(425, 160, 92, 46), gid="ring1")
    f.draw(S.circle(855, 160, 92, 46), gid="ring2")
    f.at(6, "keys")
    f.write("2^128 keys", 900, 474, 34, gid="nkeys")
    f.at(6, "too")
    f.write("too many to search", 900, 526, 26, gid="nkeys_l", color=S.GRAY)

    # ---- 2. substitution cipher and frequency analysis
    f.scene()
    xs = [190 + i * 62 for i in range(8)]
    f.at(7)
    f.write("plain", 40, 60, 26, gid="row_plain", color=S.GRAY)
    for i, ch in enumerate("abcdefgh"):
        f.write(ch, xs[i], 54, 34, gid=f"p_{ch}", align="center")
    f.write("...", 690, 54, 34, gid="p_more", align="center")
    f.at(8)
    f.write("cipher", 40, 148, 26, gid="row_cipher", color=S.GRAY)
    for i, ch in enumerate("kzmsnwjv"):
        f.write(ch, xs[i], 142, 34, gid=f"c_{ch}", align="center")
    f.write("...", 690, 142, 34, gid="c_more", align="center")
    f.at(9)
    f.draw(S.brace(166, 714, 206), gid="key_brace")
    f.write("key", 440, 232, 28, gid="key_l", align="center")
    f.at(10)
    f.write("26! keys", 830, 60, 34, gid="fact")
    f.at(10, "too")
    f.write("too many to try", 830, 112, 26, gid="fact_l", color=S.GRAY)

    f.at(11)
    f.draw(S.line((56, 552), (540, 552), role="object"), gid="axis")
    f.at(11, "hides")
    for i, ch in enumerate("nxvks"):
        f.write(ch, 114 + i * 92, 564, 28, gid=f"bl_{ch}", align="center", color=S.RED if i == 0 else S.INK)
    f.write("ciphertext counts", 180, 318, 26, gid="chart_t", color=S.GRAY)
    f.at(11, "often")
    heights = [200, 148, 118, 94, 72]
    for i, h in enumerate(heights):
        x = 84 + i * 92
        f.draw(S.Shape([S.P([(x, 550), (x, 552 - h), (x + 60, 552 - h), (x + 60, 550)], "object",
                            S.RED if i == 0 else S.INK)]), gid=f"bar{i}")
    f.at(12)
    f.write("In English,", 640, 310, 30, gid="eng")
    f.at(12, "about")
    f.write("1 letter in 8", 640, 362, 28, gid="eng2")
    f.at(12, "eight")
    f.write("is an e", 640, 406, 28, gid="eng3")
    f.at(13)
    e_card = f.card("e?", 660, 484, 34, gid="e_card", box_color=S.RED)
    f.at(13, "matches")
    f.drag(e_card, to=(114, 298), dur=1.2)
    f.at(14, "words")
    f.write("xvn", 1040, 330, 34, gid="w_cipher")
    f.draw(S.arrow((1075, 378), (1075, 438), head=11), gid="w_arrow")
    f.at(14, "confirm")
    f.write("the", 1040, 452, 34, gid="w_plain")
    f.draw(S.check(1150, 466, 50), gid="w_ok")

    # ---- 3. block cipher and ECB
    f.scene()
    cols = [380, 690, 1000]
    f.at(15)
    blk(f, S, "A+", 380, 150, "p1")
    f.write("16 bytes", 256, 136, 28, gid="p1_size", color=S.GRAY, align="right")
    f.at(15, "encrypts")
    f.draw(S.arrow((380, 190), (380, 254), head=12), gid="a1")
    blk(f, S, "AES", 380, 300, "aes1", w=200, h=84)
    f.draw(S.arrow((380, 346), (380, 400), head=12), gid="b1")
    blk(f, S, "7f2c", 380, 440, "c1")
    f.at(16)
    f.draw(S.key(165, 300, 120), gid="k1")
    f.draw(S.arrow((234, 300), (274, 300), head=10), gid="k1_arrow")
    f.write("K", 155, 336, 28, gid="k1_l", color=S.GRAY)
    f.at(16, "always")
    f.write("same in, same out", 380, 534, 28, gid="same_l", color=S.GRAY, align="center")
    f.at(17)
    for i, (x, t) in enumerate(zip(cols[1:], ["O-", "A+"]), 2):
        blk(f, S, t, x, 150, f"p{i}")
        f.draw(S.arrow((x, 190), (x, 254), head=12), gid=f"a{i}")
    f.at(17, "handles")
    for i, x in enumerate(cols[1:], 2):
        blk(f, S, "AES", x, 300, f"aes{i}", w=200, h=84)
    f.at(18)
    f.write("ECB", 40, 40, 34, gid="ecb")
    for i, x in enumerate(cols[1:], 2):
        f.draw(S.arrow((x, 346), (x, 400), head=12), gid=f"b{i}")
    f.at(18, "block")
    blk(f, S, "e91b", 690, 440, "c2")
    blk(f, S, "7f2c", 1000, 440, "c3")
    f.at(19, "equal")
    f.draw(S.circle(380, 150, 100, 52), gid="eq_p1")
    f.draw(S.circle(1000, 150, 100, 52), gid="eq_p3")
    f.at(19, "ciphertext")
    f.draw(S.circle(380, 440, 100, 52), gid="eq_c1")
    f.draw(S.circle(1000, 440, 100, 52), gid="eq_c3")

    # ---- 4. CBC and the IV
    f.scene()
    cc = [560, 960]
    f.at(20)
    f.write("CBC", 40, 40, 34, gid="cbc")
    for i, x in enumerate(cc):
        f.write("A+", x, 96, 34, gid=f"q{i}", align="center")
    f.write("XOR: exclusive or", 40, 100, 24, gid="xor_l", color=S.GRAY)
    for i, x in enumerate(cc):
        blk(f, S, "AES", x, 300, f"e{i}", w=190, h=80)
    f.at(20, "block")
    for i, x in enumerate(cc):
        f.draw(S.arrow((x, 140), (x, 170), head=9), gid=f"qa{i}")
        f.draw(xor(S, x, 198, 26), gid=f"x{i}")
        f.draw(S.arrow((x, 226), (x, 256), head=9), gid=f"xa{i}")
    f.at(21)
    for i, (x, t) in enumerate(zip(cc, ["3d8a", "5c17"])):
        f.draw(S.arrow((x, 344), (x, 392), head=9), gid=f"ea{i}")
        f.write(t, x, 410, 34, gid=f"d{i}", align="center")
    f.at(21, "before")
    f.draw(S.dot(cc[0], 370, 4), gid="tap0")
    f.draw(elbow(S, [(cc[0], 370), (760, 370), (760, 198), (cc[1] - 30, 198)], color=S.RED), gid="chain0")
    f.at(22)
    blk(f, S, "IV", 330, 198, "iv", w=120, h=64)
    f.draw(S.arrow((394, 198), (530, 198), head=11, color=S.RED), gid="iv_arrow")
    f.at(22, "initial")
    f.write("initial vector", 330, 244, 26, gid="iv_l", color=S.GRAY, align="center")
    f.at(23, "IV")
    f.draw(S.eye(95, 530, 110), gid="iv_eye")
    f.write("IV: not secret", 164, 516, 30, gid="r1")
    f.at(23, "must")
    f.write("never repeated", 500, 516, 30, gid="r2")
    f.at(24, "one")
    f.write("under one key", 500, 562, 26, gid="r2_l", color=S.GRAY)
    f.at(24, "CBC")
    f.write("unpredictable", 900, 516, 30, gid="r3")
    f.write("in CBC", 900, 562, 26, gid="r3_l", color=S.GRAY)

    # ---- 5. padding, and this lab
    f.scene()
    f.at(25)
    f.write("16 bytes", 640, 46, 28, gid="pad_l", color=S.GRAY, align="center")
    f.draw(S.box(260, 92, 760, 96), gid="block")
    f.write("12345", 290, 123, 34, gid="bytes")
    f.at(25, "fills")
    f.draw(S.box(428, 270, 576, 70, role="detail", color=S.RED), gid="pad_box")
    f.write("padding", 716, 288, 34, gid="pad_t", color=S.RED, align="center")
    f.at(25, "before")
    f.drag(["pad_box", "pad_t"], to=(716, 140), dur=1.1)
    f.at(26)
    f.write("This lab", 140, 252, 34, gid="lab_title")
    f.draw(S.underline(136, 140 + f.tw("This lab", 34) + 8, 296, color=S.GRAY), gid="lab_line")
    ys = [336, 416, 496]
    f.at(26, "substitution")
    f.write("1  frequency analysis", 140, ys[0], 30, gid="t1")
    f.at(27, "modes")
    f.write("2-6  modes, padding, IVs", 140, ys[1], 30, gid="t2")
    f.at(27, "key")
    f.write("7  a key, in C", 140, ys[2], 30, gid="t3")
    f.draw(S.person(1000, 600, 260, pose="wave", face="happy"), gid="you")
