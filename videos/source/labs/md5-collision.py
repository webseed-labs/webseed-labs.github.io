"""MD5 Collision Attack: hashes, why collisions are the easy target, MD5's chained blocks, md5collgen, signatures.

Source: labs/md5-collision/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "MD5 Collision Attack Lab"
POSTER = 4          # md5collgen: one prefix, two files ending in P or Q, the same state, the same hash

LINES = [
    "In this lab you make real MD5 collisions.",                             # 0
    "A hash function maps any input to a short hash:",                       # 1
    "for MD5, 128 bits.",                                                    # 2
    "Change one bit, and the hash looks unrelated.",                         # 3
    "So a signature can sign a document's hash instead.",                    # 4
    "There are far more inputs than hashes,",                                # 6
    "so collisions must exist:",                                             # 7
    "different inputs with the same hash.",                                  # 8
    "They are easiest to find, since the attacker picks both.",              # 9
    "Among 23 people, two probably share a birthday.",                       # 10
    ("Likewise, about 2 to the 64 tries give an MD5 collision,",
     "Likewise, about two to the sixty-four tries give an MD5 collision,"),  # 11
    ("but matching a given hash takes about 2 to the 128.",
     "but matching a given hash takes about two to the one hundred and twenty-eight."),  # 12
    "MD5 pads the message and reads it in 64-byte blocks.",                  # 13
    "A compression function mixes each block into a state,",                 # 14
    "the intermediate hash value, or IHV.",                                  # 15
    "The last IHV is the hash.",                                             # 16
    "Each state depends only on the last one and the block.",              # 17
    "In 2004, Xiaoyun Wang's team",                              # 18
    "found MD5 collisions in practice.",                                     # 19
    ("md5collgen takes a prefix and writes two files,",
     "M D 5 coll-gen takes a prefix and writes two files,"),                 # 20
    "each ending in 128 computed bytes, P or Q.",                            # 21
    "The files differ, but reach the same state,",                           # 22
    "so even with the same suffix, their hashes match.",                     # 23
    "A signature on a hash covers every input with that hash.",              # 24
    "Get the harmless file signed, and it fits the other.",                  # 25
    "In this lab you make two files with the same MD5,",                     # 26
    "then two programs with one hash but different behaviour.",              # 27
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
    f.at(0, "collisions")
    f.card("pay $10", 100, 150, 34, gid="in1")
    f.at(1, "function")
    f.draw(S.arrow((300, 192), (462, 252), head=13), gid="in1_a")
    f.draw(S.cbox(560, 280, 180, 90), gid="md5box")
    f.write("hash function", 560, 342, 28, gid="md5box_l", color=S.GRAY, align="center")
    f.at(1, "short")
    f.draw(S.arrow((660, 256), (780, 182), head=13), gid="out1_a")
    f.write("abfdd834...", 796, 158, 34, gid="h1")
    f.at(2, "MD5")
    f.write("MD5", 560, 263, 34, gid="md5box_t", align="center")
    f.card("pay $11", 100, 382, 34, gid="in2")
    f.at(2, "bits")
    f.write("128 bits", 796, 212, 30, gid="bits", color=S.GRAY)
    f.at(3)
    f.draw(S.arrow((300, 392), (462, 310), head=13), gid="in2_a")
    f.at(3, "bit")
    bx = 100 + f.tw("pay $1", 34) + f.tw("1", 34) / 2
    f.draw(S.circle(bx, 399, 24, 30), gid="bit_ring")
    f.at(3, "hash")
    f.draw(S.arrow((660, 306), (780, 380), head=13), gid="out2_a")
    f.write("f62481ef...", 796, 362, 34, gid="h2")
    f.at(4)
    f.draw(S.certificate(780, 528, 170, 120), gid="cert")
    f.write("signature", 888, 514, 30, gid="cert_l", color=S.GRAY)
    f.at(4, "hash")
    f.card("hash", 440, 512, 34, gid="doc_h")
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
    f.write("inputs", cx, 348, 26, gid="ins_l", color=S.GRAY, align="center")
    f.at(5, "hashes")
    f.draw(ellipse(S, hx, hy, 80, 66), gid="hs")
    for k, (dx, dy) in enumerate(hs):
        f.draw(S.dot(hx + dx, hy + dy, 4.5), gid=f"h{k}")
    f.write("hashes", hx, 292, 26, gid="hs_l", color=S.GRAY, align="center")
    f.at(6, "collisions")
    tx, ty = hx - 22, hy + 28
    f.draw(S.arrow((cx - 70, cy + 5), (tx - 8, ty - 2), bend=-0.06, head=12, color=S.RED), gid="col0")
    f.draw(S.arrow((cx + 55, cy + 70), (tx - 8, ty + 4), bend=0.04, head=12, color=S.RED), gid="col1")
    f.at(7)
    f.write("collision", 1012, 214, 28, gid="col_l", color=S.RED)
    f.at(8)
    f.draw(S.person(120, 430, 190, pose="point_r", face="sly", hat="beanie"), gid="att")
    f.at(8, "attacker")
    f.write("attacker", 40, 166, 28, gid="att_l", color=S.RED)
    f.at(8, "both")
    f.draw(S.circle(cx - 70, cy + 5, 18, 18), gid="pick0")
    f.draw(S.circle(cx + 55, cy + 70, 18, 18), gid="pick1")
    f.at(9)
    for k in range(3):
        f.draw(S.person(80 + 70 * k, 592, 80, face="dots", seed=k), gid=f"bp{k}")
    f.write("...", 290, 560, 30, gid="bp_more")
    f.write("23 people", 452, 486, 28, gid="bp_l", color=S.GRAY)
    f.at(9, "share")
    f.draw(S.arrow((80, 488), (220, 488), bend=-0.32, head=10, color=S.RED, both=True), gid="bday")
    f.write("same birthday", 452, 536, 28, gid="bday_l", color=S.RED)
    f.at(10, "two")
    f.write("collision: 2^64 tries", 780, 470, 28, gid="n64")
    f.at(11, "given")
    f.write("given hash: 2^128 tries", 780, 530, 28, gid="n128")

    # ---- 3. how MD5 reads a message
    f.scene()
    fx = [280, 640, 1000]
    f.at(12)
    f.draw(S.box(100, 100, 1080, 76, role="detail"), gid="bar")
    f.at(12, "pads")
    f.draw(S.line((1108, 103), (1108, 173), role="fine"), gid="pad_div")
    f.write("pad", 1144, 126, 24, gid="pad_t", color=S.GRAY, align="center")
    f.at(12, "reads")
    f.draw(S.line((460, 103), (460, 173), role="detail"), gid="div1")
    f.draw(S.line((820, 103), (820, 173), role="detail"), gid="div2")
    f.write("64 bytes", 280, 124, 28, gid="b64", color=S.GRAY, align="center")
    f.at(13)
    for k, x in enumerate(fx):
        f.draw(S.arrow((x, 184), (x, 284), head=11), gid=f"down{k}")
        f.draw(S.cbox(x, 330, 130, 80), gid=f"f{k}")
        f.write("f", x, 314, 34, gid=f"f{k}_t", align="center")
    f.at(13, "state")
    f.draw(S.arrow((140, 330), (208, 330), head=11), gid="s0")
    f.draw(S.arrow((352, 330), (568, 330), head=11), gid="s1")
    f.draw(S.arrow((712, 330), (928, 330), head=11), gid="s2")
    f.draw(S.arrow((1072, 330), (1176, 330), head=11), gid="s3")
    f.at(14)
    f.write("IHV0", 36, 316, 30, gid="ihv0")
    f.write("IHV1", 460, 350, 30, gid="ihv1", align="center")
    f.write("IHV2", 820, 350, 30, gid="ihv2", align="center")
    f.at(15, "hash")
    f.write("hash", 1128, 346, 30, gid="hash", color=S.RED, align="center")
    f.at(16, "depends")
    f.draw(S.circle(640, 330, 92, 62), gid="f1_ring")
    f.at(16, "last")
    f.write("new IHV = f(IHV, block)", 640, 470, 34, gid="rule", color=S.RED, align="center")

    # ---- 4. md5collgen: identical prefix, P or Q, the same state
    f.scene()
    r1, r2 = 270, 450
    f.at(17)
    f.write("2004", 60, 40, 34, gid="y2004")
    f.at(17, "team")
    f.write("Xiaoyun Wang et al.", 60, 94, 28, gid="wang", color=S.GRAY)
    f.at(18, "collisions")
    f.write("MD5 collisions", 186, 40, 34, gid="practical", color=S.RED)
    f.at(19)
    gear_label(f, S, 360, 494)
    f.at(19, "prefix")
    f.card("prefix", 50, 477, 34, gid="src")
    f.draw(S.arrow((216, 494), (296, 494), head=12), gid="src_a")
    f.at(19, "two")
    f.draw(S.arrow((398, 448), (526, r1 + 4), head=13), gid="g_a1")
    f.draw(S.arrow((414, 480), (526, r2 + 8), head=13), gid="g_a2")
    f.card("prefix", 552, r1 - 17, 34, gid="pre1")
    f.card("prefix", 552, r2 - 17, 34, gid="pre2")
    px = 552 + f.tw("prefix", 34) + 44
    f.at(20, "128")
    f.card("P", px, r1 - 17, 34, gid="P", box_color=S.RED)
    f.card("Q", px, r2 - 17, 34, gid="Q", box_color=S.RED)
    pc = px + f.tw("P", 34) / 2
    f.write("128 bytes", pc, r1 - 80, 28, gid="b128", color=S.GRAY, align="center")
    f.at(21)
    f.draw(S.arrow((pc, r1 + 38), (pc, r2 - 38), head=10, color=S.RED, both=True), gid="same_a")
    f.write("same state", pc + 30, (r1 + r2) // 2 - 15, 30, gid="same_l", color=S.RED)
    sx = px + f.tw("Q", 34) + 44
    f.at(21, "state")
    f.card("suffix", sx, r1 - 17, 34, gid="suf1", color=S.GRAY)
    f.card("suffix", sx, r2 - 17, 34, gid="suf2", color=S.GRAY)
    f.at(22, "suffix")
    x1 = sx + f.tw("suffix", 34) + 38
    f.write("= 9b2e", x1, r1 - 17, 34, gid="hash1")
    f.write("= 9b2e", x1, r2 - 17, 34, gid="hash2")
    hx2 = x1 + f.tw("= ", 34) + f.tw("9b2e", 34) / 2
    f.draw(S.arrow((hx2, r1 + 38), (hx2, r2 - 38), head=10, color=S.RED, both=True), gid="same_h")

    # ---- 5. signatures, and this lab
    f.scene()
    f.at(23)
    f.draw(S.document(170, 250, 150, 190, lines=0), gid="good")
    f.write("harmless", 170, 362, 30, gid="good_l", color=S.GRAY, align="center")
    f.at(23, "signature")
    f.draw(S.certificate(170, 506, 180, 130), gid="cert5")
    f.at(23, "covers")
    f.draw(S.document(520, 250, 150, 190, lines=0), gid="bad")
    f.draw(S.bug(520, 258, 96), gid="bad_bug")
    f.write("harmful", 520, 362, 30, gid="bad_l", color=S.RED, align="center")
    f.at(24)
    f.write("same MD5", 345, 98, 30, gid="same5", color=S.RED, align="center")
    f.draw(S.arrow((262, 250), (428, 250), head=11, color=S.RED, both=True), gid="same5_a")
    f.at(24, "signed")
    f.drag(["cert5"], to=(520, 506), dur=1.2)
    f.at(25)
    f.write("This lab", 720, 50, 34, gid="lab_title")
    f.draw(S.underline(716, 720 + f.tw("This lab", 34) + 8, 94, color=S.GRAY), gid="lab_line")
    ys = [150, 250, 350, 450]
    f.at(25, "files")
    f.write("1  colliding files", 720, ys[0], 30, gid="t1")
    f.at(25, "MD5")
    f.write("2  same suffix", 720, ys[1], 30, gid="t2")
    f.at(26, "programs")
    f.write("3  colliding programs", 720, ys[2], 30, gid="t3")
    f.at(26, "behaviour")
    f.write("4  different behaviour", 720, ys[3], 30, gid="t4")
