"""PKI, in Chinese: the English storyboard's layout (../pki.py), Chinese words.

Source: labs/pki/learn.md (concepts) and intro.md / tasks/ (www.bank32.com, what the lab asks).
The hash value on the board is only an example.
"""
TITLE = "公钥基础设施（PKI）实验"
POSTER = 4          # a CA signs the server's certificate; the chain ends at a root in the trust store

LINES = [
    "在公钥密码学里，每一方都有一个密钥对，",                            # 0
    "公钥可以给任何人，私钥则由自己保管。",                              # 1
    "可是密钥本身并不说明它属于谁。",                                    # 2
    "Alice 向服务器要它的公钥，",                                        # 3
    "而攻击者 Mallory 就在路径上，发来了她自己的公钥。",                 # 4
    "Mallory 读取 Alice 加密的内容，再把它转发出去。",                   # 5
    "双方都没有察觉。",                                                  # 6
    "数字签名把两把密钥的角色对调了过来。",                              # 7
    "签名者先算出文档的哈希，也就是一个简短的指纹，",                    # 8
    "再用私钥对它签名。",                                                # 9
    "任何人都能用公钥来验证它。",                                        # 10
    "只要改动一个比特，哈希就会改变，",                                  # 11
    "签名也就验证不通过了。",                                            # 12
    "证书把一个名字和一个公钥绑定在一起，",                              # 13
    "再由证书颁发机构，也就是 CA，来签名。",                             # 14
    "证书里有主体、主体的公钥、颁发者，",                                # 15
    "有效期、主机名，还有 CA 的签名。",                                  # 16
    "服务器用一个签名请求来申请证书，",                                  # 17
    "CA 核实它的身份，然后签名。",                                       # 18
    "证书链的终点是根 CA，它给自己的证书签名。",                         # 19
    "浏览器自带一个信任库，里面是它信任的根 CA。",                       # 20
    "所以，谁掌握了 CA 的私钥，",                                        # 21
    "谁就能给任何名字签发证书。",                                        # 22
    "客户端会检查签名、有效期和名字，",                                  # 23
    "只要有一项不通过，就会警告或拒绝。",                                # 24
    "在本实验中，你会成为 CA，为 Web 服务器签发证书，",                  # 25
    "再扮演中间人，先不用 CA 的私钥，再用上它。",                        # 26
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


def film(f, S):
    RED, GRAY = S.RED, S.GRAY

    # ---- 1. a public key does not say whose it is: Mallory in the middle
    f.scene()
    f.at(0)
    f.title()
    f.at(1, "公钥")
    f.draw(S.key(916, 160, 162), gid="pubkey")
    f.write("公钥", 1016, 142, 32, gid="pub_l", color=GRAY)
    f.at(1, "私钥")
    f.draw(S.key(916, 262, 162), gid="privkey")
    f.write("私钥", 1016, 244, 32, gid="priv_l", color=GRAY)
    f.at(2)
    f.draw(S.server(1150, 600, 140, 220), gid="server", speed=1.4)
    f.at(2, "属于")
    f.write("?", 1016 + f.tw("公钥", 32) + 14, 142, 32, gid="whose", color=GRAY)
    f.write("服务器", 1150, 330, 32, gid="server_l", align="center")

    alice = S.person(150, 600, 270, pose="hold_r", face="happy")
    f.at(3)
    f.draw(alice, gid="alice", speed=1.5)
    f.write("Alice", 150, 290, 32, gid="alice_l", align="center")
    f.at(3, "公钥")
    f.write("公钥？", 206, 334, 30, gid="ask", color=GRAY)
    mallory = S.person(640, 600, 260, pose="hold_l", face="sly", facing=-1, hat="beanie")
    f.at(4, "攻击者")
    f.draw(mallory, gid="mallory", speed=1.5)
    f.at(4, "Mallory")
    f.write("Mallory", 640, 270, 32, gid="mallory_l", color=RED, align="center")
    f.at(4, "路径")
    hx, hy = mallory["hand_l"]
    f.draw(S.key(hx - 60, hy - 18, 120, color=RED), gid="fake")
    f.at(4, "发")
    ax, ay = alice["hand_r"]
    f.drag("fake", to=(ax + 60, ay - 18), dur=1.1)
    f.at(5, "加密")
    f.draw(S.lock(410, 498, 90), gid="secret")
    f.draw(S.arrow((472, 500), (566, 500), color=RED), gid="to_m")
    f.at(5, "转发")
    f.draw(S.arrow((730, 500), (1060, 500)), gid="to_s")

    # ---- 2. digital signatures: the private key makes one, the public key checks it
    f.scene()
    f.at(7)
    f.draw(S.document(180, 300, 180, 240, lines=4), gid="doc", speed=1.3)
    f.at(7, "密钥")
    f.draw(S.key(704, 242, 162), gid="k_priv")
    f.write("私钥", 700, 168, 30, gid="k_priv_l", color=GRAY, align="center")
    f.at(8, "算出")
    f.draw(S.arrow((290, 300), (392, 300)), gid="h_a")
    f.write("哈希", 424, 208, 30, gid="hash_l", color=GRAY)
    f.card("9f3a71", 426, 278, 40, gid="hash")
    f.at(9)
    f.draw(S.arrow((626, 300), (792, 300)), gid="s_a")
    f.at(9, "私钥")
    f.draw(scrawl(S, 818, 302, 224), gid="sig")
    f.at(9, "签名")
    f.write("签名", 930, 366, 30, gid="sig_l", color=GRAY, align="center")
    f.at(10)
    f.draw(S.arrow((930, 416), (930, 494)), gid="c_a")
    f.at(10, "公钥")
    f.draw(S.key(790, 448, 162), gid="k_pub")
    f.write("公钥", 790, 496, 30, gid="k_pub_l", color=GRAY, align="center")
    f.at(10, "验证")
    f.draw(S.check(930, 552, 92), gid="ok")
    f.at(11, "比特")
    f.draw(S.circle(168, 302, 80, 28), gid="bit")
    f.at(11, "哈希")
    f.write("c27e04", 426, 366, 40, gid="hash2", color=RED)
    f.at(12, "验证")
    f.draw(S.cross(1070, 544, 100), gid="fail")

    # ---- 3. a certificate: a name bound to a public key, signed by a CA
    f.scene()
    f.at(13)
    f.draw(S.box(70, 60, 760, 525), gid="cert", speed=2.2)
    f.at(13, "名字")
    f.write("www.bank32.com", 320, 122, 32, gid="v_subj")
    f.at(13, "公钥")
    f.draw(S.key(401, 226, 162), gid="v_key")
    ca = S.person(1060, 600, 320, pose="hold_l", face="happy", facing=-1)
    f.at(14, "颁发")
    f.draw(ca, gid="ca", speed=1.9)
    f.at(14, "CA")
    f.write("CA", 1060, 238, 34, gid="ca_l", align="center")
    f.at(14, "签名")
    cx, cy = ca["hand_l"]
    f.draw(seal(S, cx - 40, cy - 30, 40), gid="seal")
    f.drag("seal", to=(748, 500), dur=1.0)
    f.at(15, "主体")
    f.write("主体", 110, 126, 28, gid="f_subj", color=GRAY)
    f.at(15, "公钥")
    f.write("公钥", 110, 214, 28, gid="f_key", color=GRAY)
    f.at(15, "颁发")
    f.write("颁发者", 110, 304, 28, gid="f_iss", color=GRAY)
    f.write("CA", 320, 300, 34, gid="v_iss")
    f.at(16)
    f.write("有效期", 110, 394, 28, gid="f_val", color=GRAY)
    f.write("起 - 止", 320, 392, 32, gid="v_val")
    f.at(16, "主机")
    f.write("主机名", 110, 484, 28, gid="f_names", color=GRAY)
    f.at(16, "还有")
    f.write("www.bank32.com", 320, 482, 32, gid="v_names")

    # ---- 4. getting a certificate; the chain to a root in the trust store; a CA's key in the wrong hands
    f.scene()
    f.at(17)
    f.draw(S.server(200, 600, 150, 240), gid="srv", speed=1.9)
    f.draw(S.certificate(620, 310, 170, 128), gid="c_ca", speed=1.8)
    f.write("CA", 722, 292, 34, gid="c_ca_l")
    f.at(17, "签名")
    csr = f.card("CSR", 124, 252, 44, gid="csr")
    f.at(17, "申请")
    f.drag(csr, to=(440, 312), dur=1.1)
    f.at(18, "核实")
    f.draw(S.check(440, 238, 64), gid="csr_ok")
    f.at(18, "签名")
    f.draw(S.arrow((620, 382), (620, 430)), gid="a_ca_srv")
    f.draw(S.certificate(620, 500, 170, 128, seed=2), gid="c_srv", speed=1.4)
    f.at(19)
    f.write("服务器", 722, 482, 32, gid="c_srv_l", color=GRAY)
    f.at(19, "根")
    f.draw(S.certificate(620, 118, 170, 128, seed=4), gid="c_root", speed=1.4)
    f.write("根 CA", 722, 100, 34, gid="c_root_l")
    f.draw(S.arrow((620, 190), (620, 238)), gid="a_root_ca")
    f.at(19, "自己")
    f.draw(S.arc_arrow(488, 118, 50, 30, 320), gid="self")
    f.at(20, "浏览器")
    f.draw(S.window(1090, 346, 280, 230, kind="plain"), gid="browser", speed=1.5)
    f.at(20, "信任库")
    f.write("信任库", 1090, 184, 32, gid="store_l", align="center")
    f.at(20, "根")
    f.draw(S.certificate(1090, 372, 150, 110, seed=6), gid="store_root", speed=1.4)
    f.at(21, "私钥")
    f.draw(S.key(834, 384, 160, color=RED), gid="stolen")
    f.at(22)
    f.draw(S.arrow((846, 420), (896, 512), color=RED), gid="a_fake")
    f.at(22, "任何")
    f.card("任何名字", 920, 530, 32, gid="any", color=RED, box_color=RED)

    # ---- 5. the client's checks; this lab
    f.scene()
    f.at(23)
    f.write("签名", 80, 130, 36, gid="k1")
    f.draw(S.check(80 + f.tw("签名", 36) + 50, 150, 58), gid="k1_ok")
    f.at(23, "有效期")
    f.write("有效期", 80, 240, 36, gid="k2")
    f.draw(S.check(80 + f.tw("有效期", 36) + 50, 260, 58), gid="k2_ok")
    f.at(23, "名字")
    f.write("名字", 80, 350, 36, gid="k3")
    f.draw(S.check(80 + f.tw("名字", 36) + 50, 370, 58), gid="k3_ok")
    f.at(24)
    f.draw(S.warning(136, 500, 104), gid="warn")
    f.at(24, "警告")
    f.write("警告或拒绝", 214, 482, 36, gid="warn_l", color=RED)

    f.at(25)
    f.write("本实验", 700, 76, 38, gid="lab_h")
    f.draw(S.underline(696, 700 + f.tw("本实验", 38) + 8, 124, color=GRAY), gid="lab_line")
    f.at(25, "成为")
    f.write("1  成为 CA", 700, 190, 34, gid="t1")
    f.at(25, "签发")
    f.write("2  签发服务器证书", 700, 296, 34, gid="t2")
    f.at(26, "中间人")
    f.write("3  扮演中间人", 700, 402, 34, gid="t3")
    f.at(26, "私钥")
    f.write("4  用上 CA 的私钥", 700, 508, 34, gid="t4")
