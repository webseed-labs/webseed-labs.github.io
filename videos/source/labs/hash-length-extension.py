"""Hash Length Extension: one-way hashes, MACs, SHA-256's blocks and padding, length extension, HMAC.

Source: labs/hash-length-extension/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "Hash Length Extension Attack Lab"
POSTER = 4          # the extension: load the digest as the state, hash one more block, forge a MAC

LINES = [
    "In this lab you attack a server that checks MACs.",                    # 0
    ("SHA-256 maps any message to a short digest: 256 bits.",
     "S H A two fifty-six maps any message to a short digest: two hundred and fifty-six bits."),  # 1
    "It is one-way: you cannot find a message from its digest.",             # 2
    "A hash has no key, so anyone can compute one.",                         # 3
    "A MAC is a tag made from a message and a shared key.",                  # 4
    "This server hashes the key, a colon, and the request.",                 # 5
    "The server computes it again and compares.",                            # 6
    "Without the key, nobody should make a valid tag.",                      # 7
    ("SHA-256 works on 64-byte blocks, from a fixed start.",
     "S H A two fifty-six works on sixty-four-byte blocks, from a fixed start."),  # 8
    "A compression function mixes each block into the state.",               # 9
    ("Before hashing, it pads the message: 0x80, then zeros,",
     "Before hashing, it pads the message: hex eighty, then zeros,"),       # 10
    "then its length in bits, to fill the last block.",                      # 11
    "So the digest is the final state.",                                     # 12
    "Anyone with a digest can load it as the state.",                        # 13
    "Hashing more blocks gives a valid digest",                              # 14
    "of the original, its padding, then the extra data.",                    # 15
    "You need the original's length, not its content.",                      # 16
    "So with the key in front, knowing its length",                          # 17
    "is enough to forge a MAC for a longer request,",                        # 18
    "and the server accepts it.",                                            # 19
    ("The fix is HMAC: from the secret key, it derives two keys.",
     "The fix is H-MAC: from the secret key, it derives two keys."),            # 20
    "It hashes the message with the first.",                                 # 21
    "Then it hashes that result with the second.",                           # 22
    "In this lab you send requests, build the padding,",                     # 23
    ("forge a request, and fix the server with HMAC.",
     "forge a request, and fix the server with H-MAC."),                     # 24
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
    f.write("message", 140, 356, 30, gid="msg_l", color=S.GRAY, align="center")
    f.draw(S.arrow((220, 260), (322, 260), head=13), gid="in_a")
    f.at(1, "maps")
    f.draw(S.cbox(450, 260, 240, 96), gid="sha")
    f.write("SHA-256", 450, 243, 34, gid="sha_t", align="center")
    f.at(1, "digest")
    f.draw(S.arrow((582, 260), (662, 260), head=13), gid="out_a")
    f.write("7d5f750f...", 676, 243, 34, gid="dig")
    f.at(1, "bits")
    f.write("256 bits", 676, 296, 30, gid="bits", color=S.GRAY)
    f.at(2, "find")
    f.draw(S.arrow((850, 350), (252, 378), bend=-0.12, head=13, color=S.RED), gid="back")
    f.at(2, "digest")
    f.draw(S.cross(550, 398, 56), gid="back_x")
    f.write("one-way", 550, 440, 34, gid="oneway", color=S.RED, align="center")
    f.at(3)
    f.draw(S.key(450, 158, 160), gid="nokey")
    f.draw(S.cross(450, 158, 80), gid="nokey_x")
    f.at(3, "key")
    f.draw(S.person(330, 600, 200, face="happy"), gid="p1")
    f.at(3, "anyone")
    f.draw(S.person(1020, 600, 210, face="sly", hat="beanie"), gid="att1")
    f.write("attacker", 1020, 346, 30, gid="att1_l", color=S.RED, align="center")

    # ---- 2. a MAC: a key in the hash
    f.scene()
    f.at(4)
    f.draw(S.person(140, 380, 230, pose="hold_r", face="happy"), gid="user")
    f.at(4, "tag")
    mac = f.card("MAC", 490, 230, 34, gid="mac", box_color=S.RED)
    f.at(4, "message")
    msg = f.card("lstcmd=1", 250, 230, 34, gid="req")
    f.at(4, "shared")
    f.draw(S.key(140, 100, 150), gid="key_u")
    f.at(5)
    f.draw(S.server(1150, 380, 150, 240), gid="srv")
    f.draw(S.key(1150, 94, 150), gid="key_s")
    f.at(5, "hashes")
    f.write("MAC = SHA-256(", 100, 440, 34, gid="form1")
    f.write("key", 475, 440, 34, gid="form2", color=S.RED)
    f.write(":request)", 556, 440, 34, gid="form3")
    f.at(6)
    f.drag(msg + mac, by=(390, 0), dur=1.2)
    f.at(6, "compares")
    f.draw(S.check(1030, 252, 56), gid="ok")
    f.at(7)
    f.draw(S.person(1110, 600, 200, pose="think", face="sly", hat="beanie"), gid="att2")
    f.write("attacker", 860, 452, 30, gid="att2_l", color=S.RED)
    f.at(7, "valid")
    f.write("MAC = ?", 860, 510, 34, gid="att2_q", color=S.RED)

    # ---- 3. SHA-256's blocks and padding
    f.scene()
    f.at(8)
    f.draw(S.box(100, 110, 1080, 76, role="detail"), gid="bar")
    f.draw(S.line((640, 113), (640, 183), role="detail"), gid="div")
    f.write("64 bytes", 370, 64, 26, gid="b64", color=S.GRAY, align="center")
    f.write("message", 470, 133, 30, gid="m_t", color=S.GRAY, align="center")
    f.write("...", 740, 133, 30, gid="m_more", color=S.GRAY, align="center")
    f.at(8, "fixed")
    f.write("fixed start", 30, 317, 26, gid="iv", color=S.GRAY)
    f.draw(S.arrow((236, 330), (294, 330), head=11), gid="s0")
    f.at(9)
    for k, x in enumerate([370, 910]):
        f.draw(S.arrow((x, 194), (x, 284), head=11), gid=f"down{k}")
        f.draw(S.cbox(x, 330, 140, 84), gid=f"f{k}")
        f.write("f", x, 313, 34, gid=f"f{k}_t", align="center")
    f.at(9, "state")
    f.draw(S.arrow((446, 330), (834, 330), head=11), gid="s1")
    f.write("state", 640, 348, 28, gid="state_l", color=S.GRAY, align="center")
    f.draw(S.arrow((986, 330), (1058, 330), head=11), gid="s2")
    f.at(10, "pads")
    f.draw(S.line((840, 113), (840, 183), role="fine"), gid="pd0")
    f.at(10, "eighty")
    f.write("80", 868, 134, 28, gid="p80", color=S.RED, align="center")
    f.draw(S.line((896, 113), (896, 183), role="fine"), gid="pd1")
    f.at(10, "zeros")
    f.write("00 ... 00", 990, 134, 28, gid="p00", color=S.RED, align="center")
    f.draw(S.line((1086, 113), (1086, 183), role="fine"), gid="pd2")
    f.at(11)
    f.write("len", 1133, 134, 28, gid="plen", color=S.RED, align="center")
    f.write("length in bits", 1180, 64, 24, gid="plen_l", color=S.GRAY, align="right")
    f.at(12)
    f.write("digest", 1070, 315, 30, gid="dig_t", color=S.RED)
    f.at(12, "digest")
    f.write("digest = final state", 640, 452, 34, gid="rule", color=S.RED, align="center")

    # ---- 4. length extension
    f.scene()
    f.at(13)
    blk(f, S, "7d5f...", 400, 352, "d0", w=190, h=70)
    f.draw(S.arrow((502, 352), (862, 352), head=11), gid="st_a")
    f.write("state", 682, 310, 28, gid="st_l", color=S.GRAY, align="center")
    f.at(13, "state")
    f.draw(S.cbox(940, 352, 140, 84), gid="fx")
    f.write("f", 940, 335, 34, gid="fx_t", align="center")
    f.at(14)
    f.draw(S.box(100, 120, 1080, 76, role="detail"), gid="bar")
    f.draw(S.line((700, 123), (700, 193), role="detail"), gid="bar_d")
    f.at(14, "more")
    f.write("extra", 850, 143, 30, gid="ext_t", color=S.RED, align="center")
    f.draw(S.line((1000, 123), (1000, 193), role="fine"), gid="ext_d")
    f.write("pad", 1090, 144, 28, gid="ext_p", color=S.GRAY, align="center")
    f.draw(S.arrow((940, 204), (940, 306), head=11), gid="ext_a")
    f.at(14, "valid")
    f.draw(S.arrow((1016, 352), (1078, 352), head=11), gid="new_a")
    f.write("e2b9...", 1090, 337, 30, gid="d1", color=S.RED)
    f.at(15, "original")
    f.write("key", 196, 143, 30, gid="o_key", color=S.RED)
    f.write(":request", 292, 143, 30, gid="o_req", color=S.GRAY)
    f.at(15, "padding")
    f.draw(S.line((560, 123), (560, 193), role="fine"), gid="o_d")
    f.write("pad", 630, 144, 28, gid="o_p", color=S.GRAY, align="center")
    f.at(16, "length")
    f.draw(S.brace(104, 556, 104, down=False), gid="len_b")
    f.write("length", 330, 42, 28, gid="len_l", align="center")
    f.at(16, "content")
    f.draw(S.person(130, 600, 190, pose="point_r", face="sly", hat="beanie"), gid="att")
    f.write("attacker", 130, 364, 30, gid="att_l", color=S.RED, align="center")
    f.at(17, "key")
    f.draw(S.circle(232, 158, 58, 40), gid="key_r")
    f.draw(S.server(1170, 600, 130, 190), gid="srv2")
    f.at(18, "forge")
    f.draw(S.arrow((240, 530), (1090, 530), head=13, color=S.RED), gid="fr_a")
    f.at(18, "longer")
    f.write("request + MAC", 665, 480, 30, gid="fr_l", color=S.RED, align="center")
    f.at(19, "accepts")
    f.draw(S.check(1046, 466, 60), gid="ok2")

    # ---- 5. HMAC, and this lab
    f.scene()
    r1, r2 = 130, 270
    f.at(20)
    f.draw(S.server(1180, 340, 130, 200), gid="srv3")
    f.draw(S.shield(1180, 82, 90), gid="shield")
    f.at(20, "secret")
    f.draw(S.key(150, 200, 150), gid="sk")
    f.write("secret key", 150, 238, 26, gid="sk_l", color=S.GRAY, align="center")
    f.at(20, "two")
    f.draw(S.vbrace(266, 90, 310, right=False), gid="sk_b")
    blk(f, S, "key 1", 355, r1, "k1")
    blk(f, S, "key 2", 355, r2, "k2")
    f.at(21)
    blk(f, S, "m", 495, r1, "m", w=80)
    f.at(21, "hashes")
    f.draw(S.arrow((540, r1), (590, r1), head=10), gid="h1_a")
    blk(f, S, "H", 640, r1, "h1", w=90, h=76)
    f.at(21, "first")
    f.draw(S.arrow((690, r1), (740, r1), head=10), gid="h1_b")
    blk(f, S, "inner", 820, r1, "inner")
    f.at(22)
    f.draw(S.arrow((820, r1 + 40), (820, r2 - 42), head=10), gid="in_down")
    f.at(22, "result")
    f.draw(S.arrow((436, r2), (770, r2), head=10), gid="k2_a")
    blk(f, S, "H", 820, r2, "h2", w=90, h=76)
    f.at(22, "second")
    f.draw(S.arrow((870, r2), (924, r2), head=10), gid="h2_b")
    f.write("HMAC", 934, r2 - 17, 34, gid="hmac", color=S.RED)
    f.at(23)
    f.write("This lab", 120, 366, 34, gid="lab_t")
    f.draw(S.underline(116, 120 + f.tw("This lab", 34) + 8, 410, color=S.GRAY), gid="lab_u")
    f.at(23, "requests")
    f.write("1  requests", 120, 430, 28, gid="t1")
    f.at(23, "padding")
    f.write("2  padding", 120, 476, 28, gid="t2")
    f.at(24, "forge")
    f.write("3  forgery", 120, 522, 28, gid="t3")
    f.at(24, "fix")
    f.write("4  HMAC", 120, 568, 28, gid="t4")
    f.draw(S.person(760, 600, 230, pose="wave", face="happy"), gid="you")
