"""RSA: modular arithmetic, making a key pair, encrypting and decrypting, signing, certificates, factoring.

Source: labs/rsa/learn.md (concepts, and its toy key n = 33, e = 3, d = 7, so p = 3, q = 11, phi(n) = 20;
m = 4 encrypts to c = 31, and signs to s = 4^7 mod 33 = 16) and tasks/ (what the lab asks).
Captions spell formulas in words: the caption font has no ( ) = * ^ < >.
"""
TITLE = "RSA Public-Key Encryption and Signature Lab"
POSTER = 3          # Bob encrypts with the public key; only Alice's private key decrypts

LINES = [
    "RSA is one of the first public-key cryptosystems.",                 # 0
    "It is built on modular arithmetic:",                                # 1
    ("a mod n is the remainder after dividing a by n,",
     "A mod N is the remainder after dividing A by N,"),                 # 2
    ("so 15 mod 12 is 3, as on a clock.",
     "so fifteen mod twelve is three, as on a clock."),                  # 3
    "To make keys, choose two large random primes, p and q.",            # 4
    "Multiply them to get n,",                                           # 5
    ("and phi of n: p minus 1, times q minus 1.",
     "and phi of n: p minus one, times q minus one."),                   # 6
    "Choose e, and compute d",                                           # 7
    ("so that e times d, mod phi of n, is 1.",
     "so that e times d, mod phi of n, is one."),                        # 8
    "The public key, e and n, may go to anyone.",                        # 9
    "The private key, d, stays secret with its owner.",                  # 10
    "A message becomes a number m, smaller than n.",                     # 11
    "To encrypt with the public key, c is m to the e, mod n.",           # 12
    "Only the private key decrypts it: m is c to the d, mod n.",         # 13
    "A signature uses the keys the other way round.",                    # 14
    "The owner signs: s is m to the d, mod n.",                          # 15
    "Anyone with the public key computes s to the e, mod n.",            # 16
    "If that gives back m, the signature is valid.",                     # 17
    "A certificate is a name and its public key,",                       # 18
    "signed this way by a certificate authority.",                       # 19
    "Finding d from e and n is as hard as factoring n,",                 # 20
    "and no known method factors a large n quickly.",                    # 21
    "In this lab you derive d, encrypt and decrypt,",                    # 22
    "sign and verify, then check a certificate.",                        # 23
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


HOLD = 0.2         # the finished page stays a moment longer (more would cut the next caption)


def film(f, S):
    RED, GRAY = S.RED, S.GRAY

    # ---- 1. arithmetic mod n, on a clock
    f.scene()
    f.at(0)
    f.title()
    f.at(1, "modular")
    cx, cy, r = 940, 354, 190
    f.draw(clock_face(S, cx, cy, r), gid="clock", speed=1.4)
    f.write("12", cx, cy - r + 26, 34, gid="c12", align="center")
    f.write("3", cx + r - 42, cy - 17, 34, gid="c3", align="center")
    f.at(2)
    f.write("a mod n", 70, 214, 42, gid="amodn")
    f.at(2, "remainder")
    f.write("= remainder of a / n", 70, 294, 32, gid="amodn_def", color=GRAY)
    f.at(3)
    f.write("15 mod 12 = 3", 70, 430, 46, gid="ex15")
    f.at(3, "three")
    f.draw(S.arc_arrow(cx, cy, r + 46, -90, 360, color=RED), gid="turn", speed=1.4)
    f.draw(S.circle(cx + r - 42, cy, 32, color=RED), gid="c3_ring")

    # ---- 2. making a key pair (learn.md's toy key in grey)
    f.scene()
    f.at(4)
    f.draw(S.person(1140, 600, 230, pose="think", face="happy", facing=-1), gid="owner")
    f.at(4, "primes")
    f.write("p, q", 70, 70, 34, gid="r1")
    f.write("3, 11", 640, 72, 30, gid="r1_v", color=GRAY)
    f.at(5, "Multiply")
    f.write("n = p * q", 70, 160, 34, gid="r2")
    f.write("33", 640, 162, 30, gid="r2_v", color=GRAY)
    f.at(6, "phi")
    f.write("phi(n) = (p - 1)(q - 1)", 70, 250, 34, gid="r3")
    f.write("20", 640, 252, 30, gid="r3_v", color=GRAY)
    f.at(7)
    f.write("e = 3, d = 7", 640, 342, 30, gid="r4_v", color=GRAY)
    f.at(8)
    f.write("e * d mod phi(n) = 1", 70, 340, 34, gid="r4")
    f.at(9, "public")
    f.card("public key (e, n)", 84, 440, 30, gid="pub")
    f.at(9, "anyone")
    f.draw(S.arrow((84 + f.tw("public key (e, n)", 30) + 30, 458), (530, 458)), gid="pub_a")
    f.write("anyone", 548, 442, 30, gid="anyone", color=GRAY)
    f.at(10, "private")
    f.card("private key d", 84, 540, 30, gid="priv", box_color=RED)
    f.at(10, "secret")
    f.draw(S.lock(84 + f.tw("private key d", 30) + 64, 556, 46), gid="priv_lock")
    f.write("owner", 1140, 326, 30, gid="owner_l", align="center")

    # ---- 3. Bob encrypts with the public key; only Alice's private key decrypts
    f.scene()
    f.at(11)
    bob = S.person(120, 600, 330, pose="hold_r", face="happy")
    alice = S.person(1160, 600, 330, pose="hold_l", face="happy", facing=-1)
    f.draw(bob, gid="bob", speed=1.7)
    f.at(11, "number")
    f.write("m = 4", 250, 474, 40, gid="m1")
    f.at(11, "smaller")
    f.draw(alice, gid="alice", speed=1.7)
    f.at(12)
    f.write("c = m^e mod n", 430, 110, 38, gid="enc_f", align="center")
    bx, by = bob["hand_r"]
    f.draw(S.key(bx + 52, by, 104), gid="bob_key")
    f.at(12, "m")
    f.draw(S.arrow((250 + f.tw("m = 4", 40) + 18, 496), (488, 496)), gid="enc_a")
    f.at(12, "mod")
    c = f.card("c = 31", 512, 474, 40, gid="cval")
    f.at(13)
    ax, ay = alice["hand_l"]
    f.draw(S.key(ax - 52, ay, 104, color=RED), gid="alice_key")
    f.write("m = c^d mod n", 850, 110, 38, gid="dec_f", align="center")
    f.drag(c, to=(716, 496), dur=1.2)
    f.at(13, "mod")
    f.draw(S.arrow((830, 496), (904, 496)), gid="dec_a")
    f.write("m = 4", 920, 474, 40, gid="m2")

    # ---- 4. signatures and certificates
    f.scene()
    f.at(14)
    f.draw(S.person(110, 600, 260, pose="hold_r", face="happy"), gid="owner4", speed=1.7)
    f.write("owner", 110, 290, 32, gid="owner4_l", align="center")
    f.at(15)
    f.write("s = m^d mod n", 60, 92, 38, gid="sign_f")
    f.at(15, "to")
    sig = f.card("m = 4,  s = 16", 74, 196, 32, gid="signed", box_color=RED)
    f.at(16)
    f.drag(sig, to=(960, 214), dur=1.2)
    f.at(16, "computes")
    f.draw(S.person(1170, 600, 260, pose="think", face="neutral", facing=-1), gid="anyone4", speed=1.7)
    f.write("anyone", 1170, 290, 32, gid="anyone4_l", align="center")
    f.write("s^e mod n", 780, 92, 38, gid="chk_f")
    f.at(17, "back")
    f.write("= m", 780 + f.tw("s^e mod n", 38) + 18, 92, 38, gid="chk_m")
    f.draw(S.check(780 + f.tw("s^e mod n = m", 38) + 52, 108, 44), gid="valid_tick")

    f.at(18)
    f.draw(S.box(370, 316, 540, 266), gid="cert", speed=1.8)
    f.at(18, "name")
    f.write("www.example.org", 404, 392, 32, gid="cert_name")
    f.at(18, "public")
    f.write("public key", 404, 462, 32, gid="cert_key")
    f.at(19, "signed")
    f.draw(seal(S, 786, 494, 30), gid="cert_seal")
    f.at(19, "authority")
    f.write("CA", 832, 480, 30, gid="cert_ca", color=RED)

    # ---- 5. why factoring protects d; this lab
    f.scene()
    f.at(20)
    f.write("e, n", 70, 96, 40, gid="f_en")
    f.draw(S.arrow((70 + f.tw("e, n", 40) + 24, 120), (330, 120)), gid="f_a1")
    f.write("d ?", 352, 96, 40, gid="f_d", color=RED)
    f.at(20, "hard")
    f.write("as hard as", 70, 200, 30, gid="f_as", color=GRAY)
    f.at(20, "factoring")
    f.write("n", 70, 290, 40, gid="f_n")
    f.draw(S.arrow((118, 314), (330, 314)), gid="f_a2")
    f.write("p, q", 352, 290, 40, gid="f_pq")
    f.at(21, "known")
    f.draw(S.cross(224, 314, 40), gid="f_x")
    f.at(21, "large")
    f.write("2048 bits or more", 70, 420, 30, gid="f_2048", color=GRAY)

    f.at(22)
    f.write("This lab", 720, 60, 36, gid="lab_h")
    f.draw(S.underline(716, 720 + f.tw("This lab", 36) + 8, 106, color=GRAY), gid="lab_line")
    f.at(22, "derive")
    f.write("1  derive d", 720, 170, 32, gid="t1")
    f.at(22, "encrypt")
    f.write("2  encrypt, decrypt", 720, 275, 32, gid="t2")
    f.at(23)
    f.write("3  sign, verify", 720, 380, 32, gid="t3")
    f.at(23, "certificate")
    f.write("4  check a certificate", 720, 485, 32, gid="t4")
