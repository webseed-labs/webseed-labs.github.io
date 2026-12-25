"""Virtual Private Network (VPN) Lab: what a tunnel lacks, TLS handshake and records (encryption, MAC,
record count), authenticating the server with a certificate (three checks), authenticating the user
(password, salted hashes), and serving several clients (fork, a pipe, select()).

Source: labs/vpn/learn.md (concepts), intro.md and tasks/ (what the lab asks).
The tunnel's own mechanics (TUN, routing, encapsulation) are the VPN Tunneling Lab's film.
"""
TITLE = "Virtual Private Network (VPN) Lab"
POSTER = 3          # the certificate, the three checks, and the useless copy

LINES = [
    ("In this lab you build miniVPN, a TLS VPN.",
     "In this lab you build mini VPN, a TLS VPN."),                                     # 0
    "Its tunnel wraps a laptop's packets in outer packets.",                            # 1
    "A server at a private network's edge unwraps them.",                               # 2
    "A tunnel alone protects nothing:",                                                 # 3
    "anyone on the path can read, change, replay or inject them.",                      # 4
    "A VPN adds confidentiality, integrity and authentication.",                        # 5
    "In the TLS handshake, the server sends its certificate,",                          # 6
    "and both ends agree on keys for this session.",                                    # 7
    "Then everything travels in encrypted records,",                                    # 8
    "each with a MAC, which only the key holders can compute.",                         # 9
    "A record count goes into the check,",                                              # 10
    "so a changed, replayed or reordered record is rejected.",                          # 11
    ("A CA signs certificates binding names to public keys.",
     "A certificate authority signs certificates binding names to public keys."),       # 12
    "Anyone can copy one, so clients check three things:",                              # 13
    ("a trusted CA signed it, and it is in date,",
     "a trusted C A signed it, and it is in date,"),                                    # 14
    "the server uses the matching private key,",                                        # 15
    "and it has the name asked for.",                                                   # 16
    "The server must also check the user.",                                             # 17
    "The client sends a name and password inside TLS,",                                 # 18
    "but only after checking the server.",                                              # 19
    "Linux stores password hashes made with a random salt.",                            # 20
    "The server hashes the password with that salt, and compares.",                     # 21
    "Serving many clients,",                                                            # 22
    "the server forks a child process for each.",                                       # 23
    "Packets from inside all reach one TUN interface,",                                 # 24
    "so a pipe takes each to its tunnel's child.",                                      # 25
    "select waits on several inputs at once.",                                          # 26
    "In this lab you build each part, step by step.",                                   # 27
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
    f.at(1, "packets")
    f.draw(S.packet(380, 276, 104, 38, header=[0.3, 0.7]), gid="inner")
    f.at(1, "outer")
    f.draw(S.packet(364, 276, 190, 66, header=[0.3, 0.7]), gid="outer")
    f.draw(S.server(1000, 380, 110, 180), gid="vpn_server")
    f.at(2, "private")
    f.draw(S.line((1000, 92), (1000, 192), color=S.GRAY) + S.line((1000, 388), (1000, 404), color=S.GRAY),
           gid="edge")
    f.write("private", 1084, 244, 30, gid="lan1", color=S.GRAY)
    f.write("network", 1084, 290, 30, gid="lan2", color=S.GRAY)
    f.at(3)
    f.drag(["inner", "outer"], to=(770, 276), dur=0.8)
    f.at(3, "nothing")
    f.draw(S.person(320, 600, 200, pose="point_r", face="sly", hat="beanie"), gid="eve")
    f.at(4, "read")
    f.write("read, change,", 430, 436, 30, gid="threat1", color=S.RED)
    f.at(4, "replay")
    f.write("replay, inject", 430, 500, 30, gid="threat2", color=S.RED)
    f.at(5, "adds")
    f.write("confidentiality", 820, 436, 30, gid="conf")
    f.at(5, "integrity")
    f.write("integrity", 820, 494, 30, gid="integ")
    f.at(5, "authentication")
    f.write("authentication", 820, 552, 30, gid="auth")

    # ---- 2. TLS: the handshake, then protected records
    f.scene()
    f.at(6)
    f.write("client", 110, 36, 30, gid="c_label", align="center")
    f.write("server", 500, 36, 30, gid="s_label", align="center")
    f.draw(S.line((110, 90), (110, 560), color=S.GRAY) + S.line((500, 90), (500, 560), color=S.GRAY), gid="lifelines")
    f.at(6, "certificate")
    f.draw(S.arrow((500, 256), (110, 256)), gid="cert_arrow")
    f.draw(cert(S, 305, 176, 140, 100), gid="cert")
    f.at(7, "agree")
    f.draw(S.arrow((122, 404), (488, 404), both=True), gid="agree")
    f.draw(S.key(180, 492, 100) + S.key(430, 492, 100), gid="keys")
    f.at(8)
    f.draw(S.packet(940, 214, 560, 84, header=[0.26, 0.52, 0.22]), gid="record")
    f.at(8, "records")
    f.draw(hatch(S, 815, 176, 1106, 252, n=6), gid="enc")
    f.draw(S.lock(960, 120, 60), gid="lock")
    f.at(9, "MAC")
    f.write("MAC", 1158, 198, 30, gid="mac", align="center")
    f.at(9, "key")
    f.draw(S.key(1158, 126, 90), gid="mac_key")
    f.at(10)
    for i, x in enumerate((700, 850, 1000)):
        record(f, S, i + 1, x, 470, f"r{i + 1}")
    f.draw(S.arrow((1060, 432), (1160, 264), color=S.GRAY), gid="count_arrow")
    f.at(11, "replayed")
    record(f, S, 2, 1150, 470, "replay", color=S.RED)
    f.at(11, "reordered")
    f.draw(S.cross(1150, 470, 96), gid="rejected")

    # ---- 3. authenticating the server: a certificate, and three checks
    f.scene()
    f.at(12)
    f.draw(S.box(50, 60, 400, 230), gid="cert_box")
    f.draw(S.circle(390, 236, 38, color=S.INK), gid="seal")
    f.at(12, "certificates")
    f.write("CA", 266, 222, 30, gid="ca")
    f.write("vpn.example.com", 80, 92, 30, gid="name")
    f.at(12, "keys")
    f.draw(S.key(160, 210, 140), gid="pubkey")
    f.at(13)
    f.draw(S.person(110, 600, 200, pose="hold_r", face="sly", hat="beanie"), gid="eve")
    f.at(13, "so")
    f.draw(cert(S, 320, 490, 170, 124), gid="copy")
    rows = (110, 280, 450)
    f.at(14)
    f.write("trusted CA, in date", 760, rows[0], 30, gid="chk1")
    f.at(14, "date")
    f.draw(S.check(706, rows[0] + 14, 56), gid="ok1")
    f.at(15)
    f.write("private key", 760, rows[1], 30, gid="chk2")
    f.at(15, "private")
    f.draw(S.cross(320, 490, 110), gid="copy_x")
    f.draw(S.check(706, rows[1] + 14, 56), gid="ok2")
    f.at(16)
    f.write("name", 760, rows[2], 30, gid="chk3")
    f.draw(S.check(706, rows[2] + 14, 56), gid="ok3")

    # ---- 4. authenticating the user: a password inside TLS, salted hashes
    f.scene()
    f.at(17)
    f.draw(S.server(1100, 320, 120, 190), gid="srv")
    f.at(17, "user")
    f.draw(S.person(90, 320, 200, pose="stand"), gid="user")
    f.at(18, "sends")
    f.write("name, password", 580, 214, 28, gid="creds", align="center")
    f.at(18, "inside")
    f.draw(tube(S, 200, 1010, 190, 270), gid="tls_tube")
    f.draw(S.lock(870, 140, 60), gid="tls_lock")
    f.at(19, "checking")
    f.draw(cert(S, 1100, 74, 130, 88), gid="srv_cert")
    f.draw(S.check(1212, 80, 50), gid="srv_ok")
    f.at(20)
    f.draw(S.table(540, 360, cols=(180, 320), row_h=80, rows=1), gid="table")
    f.at(20, "hashes")
    f.write("hash", 880, 384, 32, gid="v_hash", align="center")
    f.at(20, "salt")
    f.write("salt", 630, 384, 32, gid="v_salt", align="center")
    f.at(21)
    f.write("password", 220, 526, 32, gid="pw")
    f.draw(S.arrow((434, 544), (566, 544)), gid="to_hash")
    f.draw(S.gear(630, 544, 56), gid="hash_fn")
    f.at(21, "salt")
    f.draw(S.arrow((630, 446), (630, 480)), gid="salt_in")
    f.draw(S.arrow((696, 530), (870, 450), color=S.GRAY), gid="compare")
    f.draw(S.check(960, 500, 64), gid="same")

    # ---- 5. several clients: a child each, a pipe, select()
    f.scene()
    ys = (190, 370)
    f.at(22)
    for i, y in enumerate(ys):
        f.draw(light_laptop(S, 130, y + 40, 130), gid=f"pc{i}")
    f.at(23, "server")
    f.draw(S.box(490, 80, 410, 380, role="detail"), gid="server_box")
    for i, y in enumerate(ys):
        f.write("child", 590, y - 16, 30, gid=f"child{i}", align="center")
    f.at(24)
    f.draw(S.monitor(1160, 440, 150), gid="host")
    f.draw(S.arrow((1076, 370), (890, 370)), gid="from_host")
    f.at(24, "TUN")
    f.card("tun0", 818, 356, 32, gid="tun0", align="center")
    f.at(25, "pipe")
    f.draw(pipe(S, 656, 746, 370, 26), gid="pipe")
    f.write("pipe", 701, 318, 26, gid="pipe_label", color=S.GRAY, align="center")
    f.at(25, "tunnel's")
    for i, y in enumerate(ys):
        f.draw(S.line((206, y), (536, y)), gid=f"tun{i}")
    f.at(26)
    f.write("select()", 590, 412, 30, gid="select", align="center")
    f.at(27)
    icons = [pipe(S, 110, 230, 556, 40), S.lock(380, 548, 64), cert(S, 620, 556, 110, 80),
             S.person(860, 604, 104), S.laptop(1090, 594, 130)]
    for i, ic in enumerate(icons):
        if i == 3:
            f.at(27, "step")
        f.draw(ic, gid=f"step{i}")
