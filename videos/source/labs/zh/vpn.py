"""Virtual Private Network (VPN) Lab, in Chinese: the English storyboard's layout (../vpn.py), Chinese words.

Source: labs/vpn/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "虚拟专用网络（VPN）实验"
POSTER = 3          # the certificate, the three checks, and the useless copy

LINES = [
    ("在这个实验里，你要搭建 miniVPN，一个 TLS VPN。",
     "在这个实验里，你要搭建 mini VPN，一个 TLS VPN。"),               # 0
    "它的隧道把笔记本的数据包，装进外层数据包里。",              # 1
    "私有网络边缘的一台服务器，再把它们拆开。",                        # 2
    "光有隧道，什么也保护不了：",                                      # 3
    "路径上的任何人，都能读取、篡改、重放或注入它们。",                # 4
    "VPN 加上了机密性、完整性和认证。",                                # 5
    "在 TLS 握手中，服务器发送它的证书，",                             # 6
    "双方再商定这次会话的密钥。",                                      # 7
    "之后，一切都在加密的记录里传送，",                                # 8
    "每条记录都带一个 MAC，只有持有密钥的双方能算出它。",              # 9
    "记录的编号也参与校验，",                                          # 10
    "所以被篡改、重放或打乱顺序的记录，都会被拒绝。",                  # 11
    ("证书颁发机构（CA）给证书签名，", "证书颁发机构给证书签名，"),     # 12
    "把名字和公钥绑定在一起。",                                        # 12b
    "证书谁都能复制，所以客户端要检查三点：",                  # 13
    "它由受信任的 CA 签发，并且在有效期内，",                          # 14
    "服务器持有对应的私钥，",                                          # 15
    "而且证书上的名字，就是要访问的名字。",                      # 16
    "服务器也必须检查用户。",                                          # 17
    "客户端在 TLS 里面发送用户名和密码，",                             # 18
    "但要先检查完服务器。",                                            # 19
    "Linux 存储的密码哈希，是用随机盐值生成的。",                      # 20
    "服务器用同一个盐值对密码求哈希，再进行比较。",                    # 21
    "为了服务多个客户端，",                                            # 22
    "服务器为每个客户端，派生一个专门的子进程。",                              # 23
    "来自内网的数据包，都到达同一个 TUN 接口，",                       # 24
    "于是由管道把每个数据包，交给对应隧道的子进程。",                  # 25
    "select 可以同时等待多个输入。",                                   # 26
    "在这个实验里，你会一步一步地搭建每个部分。",                      # 27
]


def tube(S, x0, x1, y0, y1, color=None):
    """A tunnel seen from the side: two long parallel lines."""
    c = color or S.INK
    return S.Shape([S.P([(x0, y0), (x1, y0 + 1)], "detail", c), S.P([(x0, y1), (x1, y1 - 1)], "detail", c)])


def pipe(S, x0, x1, yc, h, color=None):
    """A short pipe (the inter-process kind), seen from the side."""
    c = color or S.INK
    r = h / 2
    return S.Shape([S.P(S.circle_path(x0, yc, 6, r, start=-90, sweep=362), "detail", c),
                    S.P([(x0, yc - r), (x1, yc - r)], "detail", c),
                    S.P([(x0, yc + r), (x1, yc + r)], "detail", c),
                    S.P(S.arc(x1, yc, 6, r, -90, 90, 8), "detail", c)])


def hatch(S, x0, y0, x1, y1, n=8, color=None):
    """Grey diagonal hatching over a box: unreadable, encrypted."""
    c = color or S.GRAY
    dx = 0.5 * (y1 - y0)
    return S.Shape([S.P([(x0 + (i + 0.5) / n * (x1 - x0) - dx / 2, y1 - 3),
                         (x0 + (i + 0.5) / n * (x1 - x0) + dx / 2, y0 + 3)], "fine", c) for i in range(n)])


def cert(S, x, y, w, h, color=None):
    """A small certificate: a card with text lines and a seal."""
    c = color or S.INK
    p = [S.P(S.rect_path(x - w / 2, y - h / 2, x + w / 2, y + h / 2, 5), "object", c)]
    for i in range(2):
        ly = y - h / 2 + (0.28 + 0.2 * i) * h
        p.append(S.P([(x - 0.36 * w, ly), (x + (0.2 if i else 0.3) * w, ly)], "fine", c))
    p.append(S.P(S.circle_path(x + 0.26 * w, y + 0.2 * h, 0.12 * w, 0.12 * w, start=-90, sweep=362), "detail", c))
    return S.Shape(p)


def light_laptop(S, x, y, w):
    """A laptop without the inner screen frame: lighter ink."""
    sw, sh = 0.78 * w, 0.52 * w
    top = y - 0.07 * w - sh
    return S.Shape([S.P(S.rect_path(x - sw / 2, top, x + sw / 2, y - 0.07 * w, 5), "object"),
                    S.P([(x - sw / 2 - 0.02 * w, y - 0.07 * w), (x - 0.5 * w, y), (x + 0.5 * w, y),
                         (x + sw / 2 + 0.02 * w, y - 0.07 * w)], "object")])


def record(f, S, n, x, y, gid, color=None):
    """A numbered record: a box with its sequence number."""
    c = color or S.INK
    f.draw(S.Shape([S.P(S.rect_path(x - 56, y - 34, x + 56, y + 34, 6), "object", c)]), gid=gid + "_box")
    f.write(str(n), x, y - 16, 34, gid=gid, color=c, align="center")
    return [gid, gid + "_box"]


def film(f, S):
    # ---- 1. a tunnel to a private network, and what it does not protect
    f.scene()
    f.at(0)
    f.title()
    f.at(0, "TLS")
    f.draw(S.laptop(150, 330, 170), gid="laptop")
    f.at(1)
    f.draw(tube(S, 262, 880, 236, 316), gid="tunnel")
    f.at(1, "数据包")
    f.draw(S.packet(380, 276, 104, 38, header=[0.3, 0.7]), gid="inner")
    f.at(1, "外层")
    f.draw(S.packet(364, 276, 190, 66, header=[0.3, 0.7]), gid="outer")
    f.at(2, "私有")
    f.draw(S.server(1000, 380, 110, 180), gid="vpn_server")
    f.draw(S.line((1000, 92), (1000, 192), color=S.GRAY) + S.line((1000, 388), (1000, 404), color=S.GRAY),
           gid="edge")
    f.write("私有", 1084, 240, 30, gid="lan1", color=S.GRAY)
    f.write("网络", 1084, 286, 30, gid="lan2", color=S.GRAY)
    f.at(3)
    f.drag(["inner", "outer"], to=(770, 276), dur=0.8)
    f.at(3, "不了")
    f.draw(S.person(320, 600, 200, pose="point_r", face="sly", hat="beanie"), gid="eve")
    f.at(4, "读取")
    f.write("读取、篡改、", 430, 432, 30, gid="threat1", color=S.RED)
    f.at(4, "重放")
    f.write("重放、注入", 430, 496, 30, gid="threat2", color=S.RED)
    f.at(5)
    f.write("机密性", 820, 432, 30, gid="conf")
    f.at(5, "机密")
    f.write("完整性", 820, 490, 30, gid="integ")
    f.write("认证", 820, 548, 30, gid="auth")

    # ---- 2. TLS: the handshake, then protected records
    f.scene()
    f.at(6)
    f.write("客户端", 110, 32, 30, gid="c_label", align="center")
    f.write("服务器", 500, 32, 30, gid="s_label", align="center")
    f.draw(S.line((110, 90), (110, 560), color=S.GRAY) + S.line((500, 90), (500, 560), color=S.GRAY), gid="lifelines")
    f.at(6, "证书")
    f.draw(S.arrow((500, 256), (110, 256)), gid="cert_arrow")
    f.draw(cert(S, 305, 176, 140, 100), gid="cert")
    f.at(7, "商定")
    f.draw(S.arrow((122, 404), (488, 404), both=True), gid="agree")
    f.draw(S.key(180, 492, 100) + S.key(430, 492, 100), gid="keys")
    f.at(8)
    f.draw(S.packet(940, 214, 560, 84, header=[0.26, 0.52, 0.22]), gid="record")
    f.at(8, "记录")
    f.draw(hatch(S, 815, 176, 1106, 252, n=6), gid="enc")
    f.draw(S.lock(960, 120, 60), gid="lock")
    f.at(9, "MAC")
    f.write("MAC", 1158, 198, 30, gid="mac", align="center")
    f.at(9, "密钥")
    f.draw(S.key(1158, 126, 90), gid="mac_key")
    f.at(10)
    for i, x in enumerate((700, 850, 1000)):
        record(f, S, i + 1, x, 470, f"r{i + 1}")
    f.draw(S.arrow((1060, 432), (1160, 264), color=S.GRAY), gid="count_arrow")
    f.at(11, "重放")
    record(f, S, 2, 1150, 470, "replay", color=S.RED)
    f.at(11, "打乱")
    f.draw(S.cross(1150, 470, 96), gid="rejected")

    # ---- 3. authenticating the server: a certificate, and three checks
    f.scene()
    f.at(12)
    f.draw(S.box(50, 60, 400, 230), gid="cert_box")
    f.at(12, "签名")
    f.draw(S.circle(390, 236, 38, color=S.INK), gid="seal")
    f.write("CA", 266, 222, 30, gid="ca")
    f.at(13)
    f.write("vpn.example.com", 80, 92, 30, gid="name")
    f.draw(S.key(160, 210, 140), gid="pubkey")
    f.at(14)
    f.draw(S.person(110, 600, 200, pose="hold_r", face="sly", hat="beanie"), gid="eve")
    f.at(14, "所以")
    f.draw(cert(S, 320, 490, 170, 124), gid="copy")
    rows = (110, 280, 450)
    f.at(15)
    f.write("受信任的 CA，在有效期内", 760, rows[0] - 4, 30, gid="chk1")
    f.at(15, "有效期")
    f.draw(S.check(706, rows[0] + 14, 56), gid="ok1")
    f.at(16)
    f.write("私钥", 760, rows[1] - 4, 30, gid="chk2")
    f.at(16, "对应")
    f.draw(S.cross(320, 490, 110), gid="copy_x")
    f.draw(S.check(706, rows[1] + 14, 56), gid="ok2")
    f.at(17)
    f.write("名字", 760, rows[2] - 4, 30, gid="chk3")
    f.draw(S.check(706, rows[2] + 14, 56), gid="ok3")

    # ---- 4. authenticating the user: a password inside TLS, salted hashes
    f.scene()
    f.at(18)
    f.draw(S.server(1100, 320, 120, 190), gid="srv")
    f.draw(S.person(90, 320, 200, pose="stand"), gid="user")
    f.at(19)
    f.draw(tube(S, 200, 1010, 190, 270), gid="tls_tube")
    f.draw(S.lock(870, 140, 60), gid="tls_lock")
    f.at(19, "用户名")
    f.write("用户名、密码", 580, 210, 28, gid="creds", align="center")
    f.at(20, "检查")
    f.draw(cert(S, 1100, 74, 130, 88), gid="srv_cert")
    f.draw(S.check(1212, 80, 50), gid="srv_ok")
    f.at(21)
    f.draw(S.table(540, 360, cols=(180, 320), row_h=80, rows=1), gid="table")
    f.at(21, "哈希")
    f.write("哈希", 880, 380, 32, gid="v_hash", align="center")
    f.at(21, "盐值")
    f.write("盐值", 630, 380, 32, gid="v_salt", align="center")
    f.at(22)
    f.write("密码", 330, 524, 32, gid="pw")
    f.draw(S.arrow((434, 544), (566, 544)), gid="to_hash")
    f.draw(S.gear(630, 544, 56), gid="hash_fn")
    f.at(22, "对")
    f.draw(S.arrow((630, 446), (630, 480)), gid="salt_in")
    f.draw(S.arrow((696, 530), (870, 450), color=S.GRAY), gid="compare")
    f.draw(S.check(960, 500, 64), gid="same")

    # ---- 5. several clients: a child each, a pipe, select()
    f.scene()
    ys = (190, 370)
    f.at(23)
    for i, y in enumerate(ys):
        f.draw(light_laptop(S, 130, y + 40, 130), gid=f"pc{i}")
    f.at(24)
    f.draw(S.box(490, 80, 410, 380, role="detail"), gid="server_box")
    f.at(24, "专门")
    for i, y in enumerate(ys):
        f.write("子进程", 572, y - 58, 28, gid=f"child{i}", align="center")
    f.at(25)
    f.draw(S.monitor(1160, 440, 150), gid="host")
    f.draw(S.arrow((1076, 370), (890, 370)), gid="from_host")
    f.at(25, "TUN")
    f.card("tun0", 818, 356, 32, gid="tun0", align="center")
    f.at(26, "管道")
    f.draw(pipe(S, 656, 746, 370, 26), gid="pipe")
    f.write("管道", 701, 314, 26, gid="pipe_label", color=S.GRAY, align="center")
    f.at(26, "隧道")
    for i, y in enumerate(ys):
        f.draw(S.line((206, y), (536, y)), gid=f"tun{i}")
    f.at(27)
    f.write("select()", 590, 412, 30, gid="select", align="center")
    f.at(28)
    icons = [pipe(S, 110, 230, 556, 40), S.lock(380, 548, 64), cert(S, 620, 556, 110, 80),
             S.person(860, 604, 104), S.laptop(1090, 594, 130)]
    for i, ic in enumerate(icons):
        if i == 3:
            f.at(28, "步")
        f.draw(ic, gid=f"step{i}")
