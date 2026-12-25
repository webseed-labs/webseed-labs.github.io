"""Padding Oracle: CBC decryption, padding and its check, padding oracles, steering the plaintext, the fix.

Source: labs/padding-oracle/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "Padding Oracle Attack Lab"
POSTER = 4          # your block in front of C2: one byte of it steers one byte of P2

LINES = [
    "In this lab you attack a padding oracle.",                             # 0
    "It holds a secret message, encrypted with AES in CBC mode.",            # 1
    ("To decrypt, AES with the key turns block C2 into D2,",
     "To decrypt, AES with the key turns block C two into D two,"),          # 2
    ("and D2 XOR C1, the block before, gives P2.",
     "and D two ex-or C one, the block before, gives P two."),               # 3
    ("Only AES needs the key: anyone can see C1.",
     "Only AES needs the key: anyone can see C one."),                       # 4
    "CBC encrypts whole blocks, so padding fills the last one.",             # 5
    "Before removing it, the receiver checks it is well formed,",            # 6
    "and if not, reports an error.",                                         # 7
    "A padding oracle answers one question:",                                # 8
    "does this ciphertext decrypt to well-formed padding?",                  # 9
    "A server leaks this with a different error or speed.",                  # 10
    "Each answer is one bit, but the attacker can ask again and again.",     # 11
    ("D2 depends only on C2 and the key.",
     "D two depends only on C two and the key."),                            # 12
    ("Put a block of your own in front of C2, in place of C1.",
     "Put a block of your own in front of C two, in place of C one."),                          # 13
    ("Now P2 is D2 XOR your block.",
     "Now P two is D two ex-or your block."),                                # 14
    ("Change one byte, and only that byte of P2 changes.",
     "Change one byte, and only that byte of P two changes."),               # 15
    "So CBC alone does not protect integrity: it is malleable.",             # 16
    ("Ask the oracle about all 256 values of one byte.",
     "Ask the oracle about all two hundred and fifty-six values of one byte."),  # 17
    ("The valid one reveals that byte of D2, and so of P2.",
     "The valid one reveals that byte of D two, and so of P two."),          # 18
    "The fix is to check a MAC before decrypting,",                          # 19
    "so a changed ciphertext never reaches the padding check.",              # 20
    ("In this lab you look at padding, find D2 byte by byte,",
     "In this lab you look at padding, find D two byte by byte,"),           # 21
    "then automate the attack to recover the whole secret.",                 # 22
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
    f.at(1, "encrypted")
    block(f, S, "IV", 190, 160, "iv", w=150, h=64, size=34)
    block(f, S, "C1", 440, 160, "c1", w=150, h=64, size=34)
    block(f, S, "C2", 760, 160, "c2", w=150, h=64, size=34)
    f.at(2, "AES")
    f.draw(S.arrow((760, 198), (760, 248), head=11), gid="a1")
    f.draw(S.cbox(760, 286, 180, 70), gid="aes")
    f.write("AES", 760, 269, 34, gid="aes_t", align="center")
    f.at(2, "key")
    f.draw(S.key(990, 286, 110), gid="key")
    f.draw(S.arrow((926, 286), (858, 286), head=11), gid="key_a")
    f.at(2, "turns")
    f.draw(S.arrow((760, 326), (760, 362), head=11), gid="a2")
    f.write("D2", 760, 368, 34, gid="d2", align="center")
    f.at(3)
    f.draw(S.arrow((760, 410), (760, 430), head=9), gid="a3")
    f.draw(xor(S, 760, 456, 24), gid="x")
    f.at(3, "block")
    f.draw(elbow(S, [(440, 198), (440, 456), (732, 456)]), gid="c1_a")
    f.at(3, "gives")
    f.draw(S.arrow((760, 484), (760, 512), head=10), gid="a4")
    f.card("P2", 760 - f.tw("P2", 34) / 2, 526, 34, gid="p2")
    f.write("P2 = D2 XOR C1", 880, 440, 34, gid="rule")
    f.at(4, "key")
    f.draw(S.circle(990, 286, 72, 38), gid="key_r")
    f.at(4, "anyone")
    f.draw(S.eye(300, 296, 100), gid="eye")
    f.write("public", 300, 340, 30, gid="eye_l", color=S.GRAY, align="center")

    # ---- 2. padding, and its check
    f.scene()
    f.at(5)
    f.write("last block", 640, 60, 28, gid="last", color=S.GRAY, align="center")
    f.draw(S.box(120, 104, 1040, 92), gid="blk")
    f.write("secret message", 470, 133, 34, gid="msg", color=S.GRAY, align="center")
    f.at(5, "padding")
    f.draw(S.line((820, 107), (820, 193), role="detail"), gid="blk_d")
    f.write("padding", 990, 133, 34, gid="pad", color=S.RED, align="center")
    f.at(6)
    f.draw(S.arrow((640, 204), (640, 268), head=12), gid="chk_a")
    f.draw(S.cbox(640, 316, 400, 84), gid="chk")
    f.write("padding check", 640, 299, 34, gid="chk_t", align="center")
    f.at(6, "well")
    f.draw(S.arrow((520, 362), (340, 444), head=12), gid="ok_a")
    f.draw(S.check(300, 494, 76), gid="ok")
    f.write("remove it", 300, 548, 30, gid="ok_l", color=S.GRAY, align="center")
    f.draw(S.arrow((760, 362), (940, 444), head=12), gid="bad_a")
    f.at(7)
    f.draw(S.cross(980, 494, 64), gid="bad")
    f.at(7, "error")
    f.write("error", 980, 548, 34, gid="bad_l", color=S.RED, align="center")

    # ---- 3. a padding oracle
    f.scene()
    f.at(8)
    f.draw(S.person(170, 500, 300, pose="point_r", face="sly", hat="beanie"), gid="att")
    f.write("attacker", 170, 150, 30, gid="att_l", color=S.RED, align="center")
    f.at(8, "oracle")
    f.draw(S.server(1100, 500, 160, 300), gid="srv")
    f.write("oracle", 1100, 146, 34, gid="srv_l", align="center")
    f.at(9, "ciphertext")
    f.draw(S.arrow((300, 290), (1004, 290), head=14), gid="ask")
    f.at(9, "padding")
    f.write("valid padding?", 650, 234, 34, gid="ask_l", align="center")
    f.at(10, "leaks")
    f.draw(S.arrow((1004, 390), (300, 390), head=14), gid="ans")
    f.at(10, "error")
    f.write("Valid / Invalid", 650, 408, 34, gid="ans_l", align="center")
    f.at(11)
    f.write("1 bit", 650, 464, 34, gid="bit", color=S.RED, align="center")
    f.at(11, "bit")
    f.draw(S.arc_arrow(560, 548, 34, head=12), gid="loop")
    f.write("ask again", 612, 532, 30, gid="loop_l", color=S.GRAY)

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
    f.at(12, "key")
    f.draw(S.key(1004, 215, 110), gid="s_key")
    f.draw(S.arrow((942, 215), (902, 215), head=10), gid="s_key_a")
    f.at(13)
    f.draw(S.packet(520, 540, 280, 48, fields=8, color=S.RED), gid="cc1")
    f.write("CC1", 368, 525, 30, gid="cc1_l", color=S.RED, align="right")
    f.at(13, "front")
    f.drag(["cc1", "cc1_l"], by=(-20, -430), dur=1.2)
    f.at(14)
    f.draw(elbow(S, [(500, 142), (500, 410), (796, 410)], color=S.RED), gid="s_el")
    f.draw(S.arrow((820, 350), (820, 386), head=9), gid="s_a3")
    f.draw(xor(S, 820, 410), gid="s_x")
    f.at(14, "your")
    f.draw(S.arrow((820, 434), (820, 470), head=10), gid="s_a4")
    f.draw(S.packet(820, 498, 280, 48, fields=8), gid="s_p2")
    f.write("P2", 660, 483, 30, gid="s_p2_l", align="right")
    f.at(15)
    f.draw(S.person(150, 600, 200, pose="point_r", face="sly", hat="beanie"), gid="att4")
    f.write("attacker", 150, 358, 30, gid="att4_l", color=S.RED, align="center")
    f.at(15, "only")
    f.draw(S.circle(622, 110, 24, 32), gid="r_cc1")
    f.at(15, "changes")
    f.draw(S.circle(942, 498, 24, 32), gid="r_p2")
    f.at(16, "CBC")
    f.write("CBC alone:", 1010, 340, 28, gid="cbc_a")
    f.at(16, "malleable")
    f.write("malleable", 1010, 392, 34, gid="mall", color=S.RED)
    f.at(17, "values")
    f.write("00 ... ff", 622, 40, 24, gid="try", color=S.GRAY, align="center")
    f.at(18, "valid")
    f.draw(S.arrow((978, 498), (1046, 498), head=10), gid="s_a5")
    f.write("Valid", 1060, 483, 30, gid="valid")
    f.draw(S.check(1192, 496, 48), gid="valid_ok")
    f.at(18, "byte")
    f.draw(S.circle(942, 320, 24, 32), gid="r_d2")
    f.at(18, "so")
    f.draw(S.arrow((942, 358), (942, 460), head=10, color=S.RED), gid="d2p2")

    # ---- 5. the fix, and this lab
    f.scene()
    f.at(19)
    f.card("IV C1 C2", 60, 132, 34, gid="ct")
    f.card("MAC", 306, 132, 34, gid="mac", box_color=S.RED)
    f.at(19, "check")
    f.draw(S.arrow((436, 151), (496, 151), head=11), gid="f_a1")
    f.draw(S.cbox(650, 151, 300, 80), gid="mchk")
    f.write("MAC check", 650, 134, 34, gid="mchk_t", align="center")
    f.at(19, "decrypting")
    f.draw(S.arrow((808, 151), (878, 151), head=11), gid="f_a2")
    f.write("decrypt", 894, 134, 34, gid="dec_t")
    f.at(20, "changed")
    f.card("IV CC1 C2", 60, 282, 34, gid="ct2", color=S.RED)
    f.draw(S.arrow((316, 296), (548, 198), head=11, color=S.RED), gid="f_a3")
    f.at(20, "never")
    f.draw(S.arrow((650, 198), (650, 262), head=11, color=S.RED), gid="f_a4")
    f.write("rejected", 650, 276, 30, gid="rej", color=S.RED, align="center")
    f.at(21)
    f.write("This lab", 100, 370, 34, gid="lab_t")
    f.draw(S.underline(96, 100 + f.tw("This lab", 34) + 8, 414, color=S.GRAY), gid="lab_u")
    f.at(21, "padding")
    f.write("1  padding", 100, 436, 30, gid="t1")
    f.at(21, "find")
    f.write("2  D2, byte by byte", 100, 490, 30, gid="t2")
    f.at(22, "automate")
    f.write("3  every block, automated", 100, 544, 30, gid="t3")
    f.draw(S.person(960, 600, 270, pose="wave", face="happy"), gid="you")
