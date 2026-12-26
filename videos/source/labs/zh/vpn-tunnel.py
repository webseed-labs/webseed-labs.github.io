"""VPN Tunneling Lab, in Chinese: the English storyboard's layout (../vpn-tunnel.py), Chinese words.

Source: labs/vpn-tunnel/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "VPN 隧道实验"
POSTER = 3          # a private packet inside a UDP datagram between the tunnel's two programs

LINES = [
    "在这个实验里，你要从零开始，搭建 VPN 的隧道。",                   # 0
    "VPN 是一个私有网络，",                                            # 1
    "建立在公共网络之上，这个公共网络通常就是互联网。",                            # 2
    "它有一条隧道，还有给隧道加密的保护。",                            # 3
    "本实验只搭建隧道：什么都不加密。",                                # 4
    "网络接口背后，通常是硬件。",                                      # 5
    "虚拟接口背后，则是一个程序。",                                    # 6
    "对内核来说，它和其他接口没什么两样。",                            # 7
    "内核从它发出去的，由程序读取，",                                  # 8
    "程序写进去的，由内核接收。",                                      # 9
    "TUN 接口传送 IP 数据包。",                                        # 10
    "TAP 接口传送以太网的帧，带着 MAC 头部。",                           # 11
    "互联网上的路由器，不会为私有地址做路由。",                        # 12
    "所以程序把每个数据包，装进一个 UDP 数据报，",                     # 13
    "发给另一端的程序。",                                              # 14
    "路由器只读外层头部：也就是隧道的两端。",                          # 15
    "包装要多花 28 字节：IP 占 20，UDP 占 8。",                        # 16
    "内核会把每一个数据包，都发到路由表指定的地方。",                        # 17
    "每个表项写着一个目的网络和一个接口，",                            # 18
    "这个接口也可以是 TUN 接口。",                                     # 19
    "如果有多项匹配，最长前缀优先。",                                  # 20
    "远端把这个数据包，写进它的 TUN 接口。",                                 # 21
    "它的内核只有在 IP 转发打开时，才会把它转发出去，",                # 22
    "这会让这台机器变成路由器。",                                  # 23
    "在这个实验里，你要让数据包双向穿过隧道。",                        # 24
    "然后连通两个私有网络，",                                          # 25
    "再试一试 TAP 接口。",                                             # 26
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
    f.at(0, "搭建")
    f.draw(tube(S, 330, 950, 286, 380), gid="tunnel")
    f.at(1)
    f.draw(S.box(40, 140, 290, 320, role="detail") + S.box(950, 140, 290, 320, role="detail"), gid="lans")
    f.at(2, "之上")
    f.draw(screen(S, 185, 432, 150) + screen(S, 1095, 432, 150), gid="hosts")
    f.at(2, "通常")
    f.draw(S.cloud(640, 362, 540), gid="internet")
    f.at(3)
    f.write("隧道", 470, 502, 34, gid="tun_l", align="center")
    f.at(3, "保护")
    f.draw(S.lock(640, 342, 52), gid="lock")
    f.write("保护", 820, 502, 34, gid="prot_l", align="center")
    f.at(4, "隧道")
    f.draw(S.check(574, 524, 44), gid="yes")
    f.at(4, "什么")
    f.draw(S.cross(974, 524, 44), gid="no")

    # ---- 2. a virtual interface: a program behind it; TUN and TAP
    f.scene()
    f.at(5)
    f.card("eth0", 200, 120, 34, gid="eth0", align="center")
    f.at(5, "通常")
    f.draw(S.line((200, 180), (200, 330)), gid="eth_wire")
    f.draw(nic(S, 100, 330, 200, 84), gid="nic")
    f.at(6)
    f.card("tun0", 540, 120, 34, gid="tun0", align="center")
    f.at(6, "则")
    f.draw(S.gear(540, 470, 64), gid="prog")
    f.write("程序", 540, 552, 30, gid="prog_l", color=S.GRAY, align="center")
    f.at(7, "内核")
    f.draw(S.line((40, 222), (720, 222), color=S.GRAY), gid="k_line")
    f.write("内核", 40, 36, 34, gid="kernel")
    f.at(8, "发")
    f.draw(S.arrow((505, 186), (505, 396)), gid="down")
    f.at(8, "读取")
    f.write("read()", 488, 270, 30, gid="read", align="right")
    f.at(9, "写")
    f.draw(S.arrow((575, 396), (575, 186)), gid="up")
    f.write("write()", 592, 270, 30, gid="write")
    tun_x0, ip_w, mac_w, data_w = 925, 100, 124, 215       # the IP packet sits under the frame's IP part
    f.at(10)
    f.write("TUN", 800, 60, 34, gid="tun_l2")
    pk = f.draw(S.packet(tun_x0 + (ip_w + data_w) / 2, 180, ip_w + data_w, 96,
                         header=[ip_w / (ip_w + data_w), data_w / (ip_w + data_w)]), gid="ip_pkt")
    f.write("IP", pk["f0"][0], 165, 30, gid="ip1", align="center")
    f.write("第 3 层", 1240, 242, 26, gid="l3", color=S.GRAY, align="right")
    f.at(11)
    f.write("TAP", 800, 340, 34, gid="tap_l")
    w = mac_w + ip_w + data_w
    fr = f.draw(S.packet(tun_x0 - mac_w + w / 2, 460, w, 96, header=[mac_w / w, ip_w / w, data_w / w]), gid="frame")
    f.write("MAC", fr["f0"][0], 446, 28, gid="mac", align="center")
    f.write("IP", fr["f1"][0], 445, 30, gid="ip2", align="center")
    f.write("第 2 层", 1240, 522, 26, gid="l2", color=S.GRAY, align="right")

    # ---- 3. encapsulation: a private packet inside a UDP datagram
    f.scene()
    f.at(12)
    f.draw(S.router(1000, 246, 190), gid="router")
    req = f.draw(S.arrow((350, 166), (888, 210)), gid="req")
    f.at(12, "私有")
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
    f.at(13, "装")
    f.draw(S.box(dx0, py - H / 2, dx1 - dx0, H, role="detail"), gid="inner_box")
    f.draw(S.box(ux0, py - H / 2, dx0 - ux0, H, role="detail"), gid="udp_box")
    f.write("UDP", (ux0 + dx0) / 2, py - 16, 32, gid="udp", align="center")
    f.at(14, "发给")
    f.draw(S.arrow((dx1 + 14, py), (1122, py)), gid="to_end")
    f.draw(S.gear(1190, py, 58), gid="g_right")
    f.write("B", 1190, py + 76, 34, gid="end_b", align="center")
    f.at(15)
    f.draw(S.box(ox0, py - H / 2, ux0 - ox0, H, role="detail"), gid="outer_box")
    f.write("外层 IP", (ox0 + ux0) / 2, py - H / 2 - 50, 30, gid="outer_ip", color=S.GRAY, align="center")
    f.at(15, "也")
    f.draw(S.arrow((930, 264), (410, py - H / 2 - 36), bend=-0.1, color=S.GRAY), gid="reads")
    f.write("A 到 B", (ox0 + ux0) / 2, py - 18, 32, gid="a_to_b", align="center")
    f.at(16)
    f.draw(S.brace(ox0, dx0, py + H / 2 + 56, depth=16, down=True), gid="brace")
    f.write("28 字节", (ox0 + dx0) / 2, py + H / 2 + 88, 34, gid="n28", align="center")
    f.at(16, "20")
    f.write("20", (ox0 + ux0) / 2, py + H / 2 + 12, 30, gid="n20", color=S.GRAY, align="center")
    f.write("8", (ux0 + dx0) / 2, py + H / 2 + 12, 30, gid="n8", color=S.GRAY, align="center")

    # ---- 4. routing into the tunnel; forwarding at the far end
    f.scene()
    f.at(17)
    f.card("发往 172.16.8.20", 40, 440, 32, gid="dst")
    f.at(17, "到")
    f.draw(S.table(40, 110, cols=(480,), row_h=84, rows=2), gid="table")
    f.at(18)
    f.write("路由表", 40, 46, 30, gid="table_l", color=S.GRAY)
    f.write("172.16.8.0/24", 60, 136, 32, gid="d1")
    f.at(18, "接口")
    f.write("0.0.0.0/0", 60, 220, 32, gid="d2")
    f.write("eth0", 440, 220, 32, gid="i2", align="center")
    f.at(19, "TUN")
    f.write("tun0", 440, 136, 32, gid="i1", align="center")
    f.at(20)
    f.draw(S.arrow((330, 432), (536, 160), bend=0.25, color=S.GRAY) +
           S.arrow((360, 436), (536, 244), bend=0.2, color=S.GRAY), gid="matches")
    f.at(20, "最")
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
    kc = f.card("内核", fx, 380, 32, gid="far_kernel", align="center")
    f.at(22, "IP")
    f.draw(S.arrow((fx + 90, 404), (1060, 404)), gid="h_arrow")
    f.write("打开 IP 转发", 690, 480, 30, gid="fwd")
    f.at(23)
    kx0, ky0, kx1, ky1 = f.box(kc)
    f.write("路由器", kx0 - 18, ky0 + 10, 30, gid="router_l", color=S.GRAY, align="right")

    # ---- 5. this lab
    f.scene()
    f.at(24)
    f.draw(screen(S, 190, 400, 130) + screen(S, 1090, 400, 130), gid="hosts5")
    f.draw(S.gear(370, 300, 48) + S.gear(910, 300, 48), gid="ends")
    f.at(24, "双向")
    f.draw(tube(S, 420, 860, 262, 338), gid="tun")
    f.draw(S.arrow((450, 300), (830, 300), both=True), gid="both")
    f.at(25)
    f.draw(S.box(70, 135, 350, 330, role="detail") + S.box(860, 135, 350, 330, role="detail"), gid="nets")
    f.at(26, "接口")
    f.card("tap0", 640, 520, 34, gid="tap0", align="center")
