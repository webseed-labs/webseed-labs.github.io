"""VPN Tunneling Lab: a VPN's two parts (this lab builds only the tunnel), virtual interfaces
(TUN and TAP, read and write), IP tunnelling inside UDP (outer header, 28 bytes), routing into the
tunnel (longest prefix), and IP forwarding at the far end.

Source: labs/vpn-tunnel/learn.md (concepts), intro.md and tasks/ (what the lab asks).
TLS, certificates and passwords are the VPN Lab's film.
"""
TITLE = "VPN Tunneling Lab"
POSTER = 3          # a private packet wrapped in UDP, the outer header, and its 28 bytes

LINES = [
    "In this lab you build a VPN's tunnel, from scratch.",                            # 0
    "A VPN is a private network",                                                     # 1
    "built on top of a public one, usually the Internet.",                            # 2
    "It has a tunnel, and protection that encrypts it.",                              # 3
    "This lab builds only the tunnel: nothing is encrypted.",                         # 4
    "An interface usually has hardware behind it.",                                   # 5
    "A virtual one has a program behind it instead.",                                 # 6
    "To the kernel, it is an interface like any other.",                              # 7
    "What the kernel sends out of it, the program reads,",                            # 8
    "and what the program writes, the kernel receives.",                              # 9
    "A TUN interface carries IP packets.",                                            # 10
    "A TAP interface carries Ethernet frames, with MAC headers.",                     # 11
    "Routers on the Internet do not route private addresses.",                       # 12
    "So the program sends each packet inside a UDP datagram",                         # 13
    "to the program at the other end.",                                               # 14
    "Routers read only the outer header: the tunnel's two ends.",                     # 15
    "Wrapping costs 28 bytes: 20 for IP, 8 for UDP.",                                 # 16
    "The kernel sends each packet where its routing table says.",                     # 17
    "Each entry names a destination network and an interface,",                       # 18
    "which can be a TUN interface.",                                                  # 19
    "If several match, the longest prefix wins.",                                     # 20
    "The far end writes the packet into its TUN interface.",                          # 21
    "Its kernel passes it on only if IP forwarding is on,",                           # 22
    "which makes the machine a router.",                                              # 23
    "In this lab you carry packets both ways through a tunnel.",                      # 24
    "Then you join two private networks,",                                            # 25
    "and try a TAP interface.",                                                       # 26
]


def tube(S, x0, x1, y0, y1, color=None):
    """A tunnel seen from the side: two long parallel lines with open ends."""
    c = color or S.INK
    return S.Shape([S.P([(x0, y0), (x1, y0 + 1)], "detail", c), S.P([(x0, y1), (x1, y1 - 1)], "detail", c)])


def nic(S, x, y, w=150, h=64):
    """A network card: a board with a chip and a row of contacts, top-left at (x, y)."""
    p = [S.P(S.rect_path(x, y, x + w, y + h, 4), "object"),
         S.P(S.rect_path(x + 0.14 * w, y + 0.2 * h, x + 0.44 * w, y + 0.62 * h, 3), "detail")]
    for i in range(5):
        cx = x + 0.56 * w + i * 0.08 * w
        p.append(S.P([(cx, y + h), (cx, y + h + 12)], "fine"))
    return S.Shape(p)


def screen(S, x, y, w):
    """A light monitor: screen and a stand, base centred at (x, y)."""
    sh = 0.62 * w
    top = y - 0.16 * w - sh
    return S.Shape([S.P(S.rect_path(x - w / 2, top, x + w / 2, top + sh, 6), "object"),
                    S.P([(x - 0.22 * w, y), (x, top + sh + 2), (x + 0.22 * w, y)], "object")])


def film(f, S):
    # ---- 1. a VPN: a private network on a public one; tunnel and protection
    f.scene()
    f.at(0)
    f.title()
    f.at(0, "tunnel")
    f.draw(tube(S, 330, 950, 286, 380), gid="tunnel")
    f.at(1)
    f.draw(S.box(40, 140, 290, 320, role="detail") + S.box(950, 140, 290, 320, role="detail"), gid="lans")
    f.at(2, "top")
    f.draw(screen(S, 185, 432, 150) + screen(S, 1095, 432, 150), gid="hosts")
    f.at(2, "usually")
    f.draw(S.cloud(640, 362, 540), gid="internet")
    f.at(3)
    f.write("tunnel", 470, 506, 34, gid="tun_l", align="center")
    f.at(3, "protection")
    f.draw(S.lock(640, 342, 52), gid="lock")
    f.write("protection", 820, 506, 34, gid="prot_l", align="center")
    f.at(4, "tunnel")
    f.draw(S.check(574, 524, 44), gid="yes")
    f.at(4, "nothing")
    f.draw(S.cross(974, 524, 44), gid="no")

    # ---- 2. a virtual interface: a program behind it; TUN and TAP
    f.scene()
    f.at(5)
    f.card("eth0", 200, 120, 34, gid="eth0", align="center")
    f.at(5, "hardware")
    f.draw(S.line((200, 180), (200, 330)), gid="eth_wire")
    f.draw(nic(S, 100, 330, 200, 84), gid="nic")
    f.at(6)
    f.card("tun0", 540, 120, 34, gid="tun0", align="center")
    f.at(6, "program")
    f.draw(S.gear(540, 470, 64), gid="prog")
    f.write("program", 540, 556, 30, gid="prog_l", color=S.GRAY, align="center")
    f.at(7, "kernel")
    f.draw(S.line((40, 222), (720, 222), color=S.GRAY), gid="k_line")
    f.write("kernel", 40, 40, 34, gid="kernel")
    f.at(8, "sends")
    f.draw(S.arrow((505, 186), (505, 396)), gid="down")
    f.at(8, "reads")
    f.write("read()", 488, 270, 30, gid="read", align="right")
    f.at(9, "writes")
    f.draw(S.arrow((575, 396), (575, 186)), gid="up")
    f.write("write()", 592, 270, 30, gid="write")
    tun_x0, ip_w, mac_w, data_w = 925, 100, 124, 215       # the IP packet sits under the frame's IP part
    f.at(10)
    f.write("TUN", 800, 60, 34, gid="tun_l2")
    pk = f.draw(S.packet(tun_x0 + (ip_w + data_w) / 2, 180, ip_w + data_w, 96,
                         header=[ip_w / (ip_w + data_w), data_w / (ip_w + data_w)]), gid="ip_pkt")
    f.write("IP", pk["f0"][0], 165, 30, gid="ip1", align="center")
    f.write("layer 3", 1240, 246, 26, gid="l3", color=S.GRAY, align="right")
    f.at(11)
    f.write("TAP", 800, 340, 34, gid="tap_l")
    w = mac_w + ip_w + data_w
    fr = f.draw(S.packet(tun_x0 - mac_w + w / 2, 460, w, 96, header=[mac_w / w, ip_w / w, data_w / w]), gid="frame")
    f.write("MAC", fr["f0"][0], 446, 28, gid="mac", align="center")
    f.write("IP", fr["f1"][0], 445, 30, gid="ip2", align="center")
    f.write("layer 2", 1240, 526, 26, gid="l2", color=S.GRAY, align="right")

    # ---- 3. encapsulation: a private packet inside a UDP datagram
    f.scene()
    f.at(12)
    f.draw(S.router(1000, 246, 190), gid="router")
    req = f.draw(S.arrow((350, 166), (888, 210)), gid="req")
    f.at(12, "route")
    f.write("192.168.1.20", 60, 146, 34, gid="inner")
    f.draw(S.cross(req["mid"][0], req["mid"][1], 40), gid="no_route")
    tw = f.tw("192.168.1.20", 34)
    py, H, pad = 426, 72, 16                  # the datagram's row: outer IP | UDP | the packet itself
    ox0, ux0, dx0 = 170, 440, 620
    dx1 = dx0 + tw + 2 * pad
    f.at(13)
    f.draw(S.gear(94, py, 58), gid="g_left")
    f.write("A", 94, py + 76, 34, gid="end_a", align="center")
    f.drag("inner", to=((dx0 + dx1) / 2, py), dur=0.5)
    f.at(13, "UDP")
    f.draw(S.box(dx0, py - H / 2, dx1 - dx0, H, role="detail"), gid="inner_box")
    f.draw(S.box(ux0, py - H / 2, dx0 - ux0, H, role="detail"), gid="udp_box")
    f.write("UDP", (ux0 + dx0) / 2, py - 16, 32, gid="udp", align="center")
    f.at(14, "program")
    f.draw(S.arrow((dx1 + 14, py), (1122, py)), gid="to_end")
    f.draw(S.gear(1190, py, 58), gid="g_right")
    f.write("B", 1190, py + 76, 34, gid="end_b", align="center")
    f.at(15)
    f.draw(S.box(ox0, py - H / 2, ux0 - ox0, H, role="detail"), gid="outer_box")
    f.write("outer IP", (ox0 + ux0) / 2, py - H / 2 - 48, 30, gid="outer_ip", color=S.GRAY, align="center")
    f.at(15, "header")
    f.draw(S.arrow((930, 264), (410, py - H / 2 - 36), bend=-0.1, color=S.GRAY), gid="reads")
    f.at(15, "two")
    f.write("A to B", (ox0 + ux0) / 2, py - 16, 32, gid="a_to_b", align="center")
    f.at(16)
    f.draw(S.brace(ox0, dx0, py + H / 2 + 56, depth=16, down=True), gid="brace")
    f.write("28 bytes", (ox0 + dx0) / 2, py + H / 2 + 90, 34, gid="n28", align="center")
    f.at(16, "20")
    f.write("20", (ox0 + ux0) / 2, py + H / 2 + 12, 30, gid="n20", color=S.GRAY, align="center")
    f.write("8", (ux0 + dx0) / 2, py + H / 2 + 12, 30, gid="n8", color=S.GRAY, align="center")

    # ---- 4. routing into the tunnel; forwarding at the far end
    f.scene()
    f.at(17)
    f.card("to 172.16.8.20", 40, 440, 32, gid="dst")
    f.at(17, "where")
    f.draw(S.table(40, 110, cols=(480,), row_h=84, rows=2), gid="table")
    f.at(18)
    f.write("routing table", 40, 50, 30, gid="table_l", color=S.GRAY)
    f.write("172.16.8.0/24", 60, 136, 32, gid="d1")
    f.at(18, "interface")
    f.write("0.0.0.0/0", 60, 220, 32, gid="d2")
    f.write("eth0", 440, 220, 32, gid="i2", align="center")
    f.at(19, "TUN")
    f.write("tun0", 440, 136, 32, gid="i1", align="center")
    f.at(20)
    f.draw(S.arrow((330, 432), (536, 160), bend=0.25, color=S.GRAY) +
           S.arrow((360, 436), (536, 244), bend=0.2, color=S.GRAY), gid="matches")
    f.at(20, "longest")
    x24 = 60 + f.tw("172.16.8.0", 32)
    f.draw(S.underline(x24, x24 + f.tw("/24", 32), 178, color=S.INK), gid="prefix")
    f.draw(S.check(580, 152, 40), gid="wins")
    fx = 820
    f.at(21)
    f.draw(S.gear(fx, 110, 52), gid="far_prog")
    f.draw(screen(S, 1150, 470, 160), gid="far_host")
    f.draw(S.arrow((fx, 172), (fx, 226)), gid="w_arrow")
    f.at(21, "TUN")
    f.card("tun0", fx, 240, 32, gid="far_tun", align="center")
    f.at(22)
    f.draw(S.arrow((fx, 302), (fx, 366)), gid="k_arrow")
    kc = f.card("kernel", fx, 382, 32, gid="far_kernel", align="center")
    f.at(22, "if")
    f.draw(S.arrow((fx + 90, 404), (1060, 404)), gid="h_arrow")
    f.write("IP forwarding on", 690, 482, 30, gid="fwd")
    f.at(23)
    kx0, ky0, kx1, ky1 = f.box(kc)
    f.write("router", kx0 - 18, ky0 + 12, 30, gid="router_l", color=S.GRAY, align="right")

    # ---- 5. this lab
    f.scene()
    f.at(24)
    f.draw(screen(S, 190, 400, 130) + screen(S, 1090, 400, 130), gid="hosts5")
    f.draw(S.gear(370, 300, 48) + S.gear(910, 300, 48), gid="ends")
    f.at(24, "both")
    f.draw(tube(S, 420, 860, 262, 338), gid="tun")
    f.draw(S.arrow((450, 300), (830, 300), both=True), gid="both")
    f.at(25)
    f.draw(S.box(70, 135, 350, 330, role="detail") + S.box(860, 135, 350, 330, role="detail"), gid="nets")
    f.at(26, "interface")
    f.card("tap0", 640, 520, 34, gid="tap0", align="center")
