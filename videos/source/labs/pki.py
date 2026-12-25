"""PKI: the man in the middle, digital signatures, certificates, CAs and the trust store, the client's checks.

Source: labs/pki/learn.md (concepts) and intro.md / tasks/ (www.bank32.com, what the lab asks).
The hash value on the board is only an example.
"""
TITLE = "Public-Key Infrastructure (PKI) Lab"
POSTER = 4          # a CA signs the server's certificate; the chain ends at a root in the trust store

LINES = [
    "In public-key cryptography, each party has a key pair,",           # 0
    "a public key for anyone, and a private key it keeps.",             # 1
    "But a key does not say whose it is.",                              # 2
    "Alice asks a server for its key,",                                 # 3
    "and Mallory, an attacker on the path, sends her own.",             # 4
    "Mallory reads what Alice encrypts, then passes it on.",            # 5
    "Neither side notices.",                                            # 6
    "A digital signature swaps the keys' roles.",                       # 7
    "The signer computes the document's hash, a short fingerprint,",    # 8
    "and signs it with the private key.",                               # 9
    "Anyone checks it with the public key.",                            # 10
    "Change one bit and the hash changes,",                             # 11
    "so the signature no longer verifies.",                             # 12
    "A certificate binds a name to a public key,",                      # 13
    "and a certificate authority, or CA, signs it.",                    # 14
    "It holds the subject, its public key, the issuer,",                # 15
    "the valid dates, its host names, and the CA's signature.",         # 16
    "The server asks for one with a signing request,",                  # 17
    "and the CA checks its identity, then signs.",                      # 18
    "The chain ends at a root CA, which signs its own certificate.",    # 19
    "Browsers come with a trust store of roots they trust.",            # 20
    "So whoever holds a CA's private key",                              # 21
    "can sign a certificate for any name.",                             # 22
    "A client checks the signatures, dates and name,",                  # 23
    "and warns or refuses if one fails.",                               # 24
    "In this lab you become a CA, certify a web server,",               # 25
    "then play the man in the middle, without and with the CA's key.",  # 26
]


def scrawl(S, x, y, w=170, color=None):
    """A handwritten signature: a looping line from (x, y)."""
    h = 0.22 * w
    pts = [(x, y + 0.2 * h), (x + 0.08 * w, y - 0.6 * h), (x + 0.14 * w, y + 0.5 * h), (x + 0.22 * w, y - 0.3 * h),
           (x + 0.30 * w, y + 0.4 * h), (x + 0.40 * w, y - 0.7 * h), (x + 0.46 * w, y + 0.45 * h),
           (x + 0.58 * w, y - 0.2 * h), (x + 0.66 * w, y + 0.35 * h), (x + 0.78 * w, y - 0.45 * h),
           (x + 0.86 * w, y + 0.3 * h), (x + w, y + 0.05 * h)]
    return S.Shape([S.P(S.smooth(pts, 6), "object", color or S.INK)])


def seal(S, x, y, r=24):
    """A red wax seal with two ribbons: the issuer's signature."""
    RED = S.RED
    return S.Shape([S.P(S.circle_path(x, y, r, r, start=-90, sweep=362), "detail", RED),
                    S.P([(x - 0.45 * r, y + 0.9 * r), (x - 0.8 * r, y + 2.0 * r)], "detail", RED),
                    S.P([(x + 0.45 * r, y + 0.9 * r), (x + 0.8 * r, y + 2.0 * r)], "detail", RED)])


HOLD = 0.2         # the finished page stays a moment longer (more would cut the next caption)


def film(f, S):
    RED, GRAY = S.RED, S.GRAY

    # ---- 1. a public key does not say whose it is: Mallory in the middle
    f.scene()
    f.at(0)
    f.title()
    f.at(1, "public")
    f.draw(S.key(916, 160, 162), gid="pubkey")
    f.write("public", 1016, 142, 32, gid="pub_l", color=GRAY)
    f.at(1, "private")
    f.draw(S.key(916, 262, 162), gid="privkey")
    f.write("private", 1016, 244, 32, gid="priv_l", color=GRAY)
    f.at(2)
    f.draw(S.server(1150, 600, 140, 220), gid="server", speed=1.4)
    f.at(2, "whose")
    f.write("?", 1016 + f.tw("public", 32) + 14, 142, 32, gid="whose", color=GRAY)
    f.write("server", 1150, 330, 32, gid="server_l", align="center")

    alice = S.person(150, 600, 270, pose="hold_r", face="happy")
    f.at(3)
    f.draw(alice, gid="alice", speed=1.5)
    f.write("Alice", 150, 290, 32, gid="alice_l", align="center")
    f.at(3, "key")
    f.write("key?", 206, 334, 30, gid="ask", color=GRAY)
    mallory = S.person(640, 600, 260, pose="hold_l", face="sly", facing=-1, hat="beanie")
    f.at(4, "Mallory")
    f.draw(mallory, gid="mallory", speed=1.5)
    f.write("Mallory", 640, 270, 32, gid="mallory_l", color=RED, align="center")
    f.at(4, "path")
    hx, hy = mallory["hand_l"]
    f.draw(S.key(hx - 60, hy - 18, 120, color=RED), gid="fake")
    f.at(4, "sends")
    ax, ay = alice["hand_r"]
    f.drag("fake", to=(ax + 60, ay - 18), dur=1.1)
    f.at(5, "encrypts")
    f.draw(S.lock(410, 498, 90), gid="secret")
    f.draw(S.arrow((472, 500), (566, 500), color=RED), gid="to_m")
    f.at(5, "passes")
    f.draw(S.arrow((730, 500), (1060, 500)), gid="to_s")

    # ---- 2. digital signatures: the private key makes one, the public key checks it
    f.scene()
    f.at(7)          # no hold here: the long pen move to the new page would cut this caption
    f.draw(S.document(180, 300, 180, 240, lines=4), gid="doc", speed=1.3)
    f.at(7, "keys")
    f.draw(S.key(704, 242, 162), gid="k_priv")
    f.write("private", 700, 168, 30, gid="k_priv_l", color=GRAY, align="center")
    f.at(8, "computes")
    f.draw(S.arrow((290, 300), (392, 300)), gid="h_a")
    f.write("hash", 424, 208, 30, gid="hash_l", color=GRAY)
    f.card("9f3a71", 426, 278, 40, gid="hash")
    f.at(9)
    f.draw(S.arrow((626, 300), (792, 300)), gid="s_a")
    f.at(9, "signs")
    f.draw(scrawl(S, 818, 302, 224), gid="sig")
    f.at(9, "private")
    f.write("signature", 930, 366, 30, gid="sig_l", color=GRAY, align="center")
    f.at(10)
    f.draw(S.arrow((930, 416), (930, 494)), gid="c_a")
    f.at(10, "checks")
    f.draw(S.key(790, 448, 162), gid="k_pub")
    f.write("public", 790, 496, 30, gid="k_pub_l", color=GRAY, align="center")
    f.at(10, "public")
    f.draw(S.check(930, 552, 92), gid="ok")
    f.at(11, "bit")
    f.draw(S.circle(168, 302, 80, 28), gid="bit")
    f.at(11, "hash")
    f.write("c27e04", 426, 366, 40, gid="hash2", color=RED)
    f.at(12, "signature")
    f.draw(S.cross(1070, 544, 100), gid="fail")

    # ---- 3. a certificate: a name bound to a public key, signed by a CA
    f.scene()
    f.at(13)
    f.draw(S.box(70, 60, 760, 525), gid="cert", speed=2.2)
    f.at(13, "name")
    f.write("www.bank32.com", 320, 122, 32, gid="v_subj")
    f.at(14)
    f.draw(S.key(401, 226, 162), gid="v_key")
    ca = S.person(1060, 600, 320, pose="hold_l", face="happy", facing=-1)
    f.at(14, "CA")
    f.draw(ca, gid="ca", speed=1.9)
    f.write("CA", 1060, 238, 34, gid="ca_l", align="center")
    f.at(14, "signs")
    cx, cy = ca["hand_l"]
    f.draw(seal(S, cx - 40, cy - 30, 40), gid="seal")
    f.drag("seal", to=(748, 500), dur=1.0)
    f.at(15, "holds")
    f.write("subject", 110, 126, 28, gid="f_subj", color=GRAY)
    f.at(15, "public")
    f.write("key", 110, 214, 28, gid="f_key", color=GRAY)
    f.write("issuer", 110, 304, 28, gid="f_iss", color=GRAY)
    f.at(15, "issuer")
    f.write("CA", 320, 300, 34, gid="v_iss")
    f.at(16, "valid")
    f.write("valid", 110, 394, 28, gid="f_val", color=GRAY)
    f.write("from - to", 320, 392, 32, gid="v_val")
    f.at(16, "host")
    f.write("names", 110, 484, 28, gid="f_names", color=GRAY)
    f.at(16, "names")
    f.write("www.bank32.com", 320, 482, 32, gid="v_names")

    # ---- 4. getting a certificate; the chain to a root in the trust store; a CA's key in the wrong hands
    f.scene()
    f.at(17)
    f.draw(S.server(200, 600, 150, 240), gid="srv", speed=1.9)
    f.draw(S.certificate(620, 310, 170, 128), gid="c_ca", speed=1.8)
    f.write("CA", 722, 292, 34, gid="c_ca_l")
    f.at(17, "asks")
    csr = f.card("CSR", 124, 252, 44, gid="csr")
    f.at(17, "signing")
    f.drag(csr, to=(440, 312), dur=1.1)
    f.at(18, "checks")
    f.draw(S.check(440, 238, 64), gid="csr_ok")
    f.at(18, "signs")
    f.draw(S.arrow((620, 382), (620, 430)), gid="a_ca_srv")
    f.draw(S.certificate(620, 500, 170, 128, seed=2), gid="c_srv", speed=1.4)
    f.at(19, "chain")
    f.write("server", 722, 482, 32, gid="c_srv_l", color=GRAY)
    f.at(19, "root")
    f.draw(S.certificate(620, 118, 170, 128, seed=4), gid="c_root", speed=1.4)
    f.write("root CA", 722, 100, 34, gid="c_root_l")
    f.draw(S.arrow((620, 190), (620, 238)), gid="a_root_ca")
    f.at(19, "own")
    f.draw(S.arc_arrow(488, 118, 50, 30, 320), gid="self")
    f.at(20, "Browsers")
    f.draw(S.window(1090, 346, 280, 230, kind="plain"), gid="browser", speed=1.5)
    f.at(20, "trust")
    f.write("trust store", 1090, 184, 32, gid="store_l", align="center")
    f.at(20, "roots")
    f.draw(S.certificate(1090, 372, 150, 110, seed=6), gid="store_root", speed=1.4)
    f.at(21, "holds")
    f.draw(S.key(834, 384, 160, color=RED), gid="stolen")
    f.at(22)
    f.draw(S.arrow((846, 420), (896, 512), color=RED), gid="a_fake")
    f.at(22, "certificate")
    f.card("any name", 920, 530, 32, gid="any", color=RED, box_color=RED)

    # ---- 5. the client's checks; this lab
    f.scene()
    f.at(23)
    f.write("signatures", 80, 130, 36, gid="k1")
    f.draw(S.check(80 + f.tw("signatures", 36) + 50, 150, 58), gid="k1_ok")
    f.at(23, "dates")
    f.write("dates", 80, 240, 36, gid="k2")
    f.draw(S.check(80 + f.tw("dates", 36) + 50, 260, 58), gid="k2_ok")
    f.at(23, "name")
    f.write("name", 80, 350, 36, gid="k3")
    f.draw(S.check(80 + f.tw("name", 36) + 50, 370, 58), gid="k3_ok")
    f.at(24)
    f.draw(S.warning(136, 500, 104), gid="warn")
    f.write("warn or refuse", 214, 482, 36, gid="warn_l", color=RED)

    f.at(25)
    f.write("This lab", 700, 76, 38, gid="lab_h")
    f.draw(S.underline(696, 700 + f.tw("This lab", 38) + 8, 124, color=GRAY), gid="lab_line")
    f.at(25, "become")
    f.write("1  become a CA", 700, 190, 34, gid="t1")
    f.at(25, "certify")
    f.write("2  certify a web server", 700, 296, 34, gid="t2")
    f.at(26, "man")
    f.write("3  man in the middle", 700, 402, 34, gid="t3")
    f.at(26, "and")
    f.write("4  with the CA's key", 700, 508, 34, gid="t4")
