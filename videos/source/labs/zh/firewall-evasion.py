"""Firewall Evasion Lab, in Chinese: the English storyboard's layout (../firewall-evasion.py), Chinese words.

Source: labs/firewall-evasion/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "防火墙绕过实验"
POSTER = 1          # the blocked site, and the same request carried through the tunnel

LINES = [
    "在这个实验里，你要借助隧道绕过防火墙。",                          # 0
    "防火墙的入站过滤，控制什么能进来，",                              # 1
    "出站过滤，控制什么能出去：",                                      # 2
    "公司或学校可能会屏蔽一些网站。",                                  # 3
    "隧道把流量当作另一个连接的数据来传送。",                          # 4
    "一端把每个数据包，都包装起来，",                                      # 5
    "另一端把它拆开，再转发出去。",                                    # 6
    "这就是封装：一个连接套在另一个连接里。",                          # 7
    "防火墙能看到的，只有外层连接的头部：",                                  # 8
    "它的两端、协议和端口。",                                          # 9
    "如果隧道是加密的，比如 SSH，",                                    # 10
    "防火墙便无法读取里面的内容。",                                      # 11
    "它仍然能看到数据量、时间，以及谁在和谁通信。",                    # 12
    "SSH 可以在自己的连接里，承载其他 TCP 连接。",                     # 13
    "用静态端口转发，客户端在一个端口上监听，",                        # 14
    "服务器再把连接转给一个固定的目标。",                              # 15
    "动态转发把客户端变成一个 SOCKS 代理。",                           # 16
    "这样，一条隧道就能到达任何目的地，",                              # 17
    "前提是程序支持 SOCKS：",                                          # 18
    "telnet 不行，curl 和浏览器可以。",                                # 19
    "VPN 通过 TUN 接口，传送整个 IP 数据包：",                         # 20
    "这是一个虚拟网络接口，背后是一个程序。",                          # 21
    "内核会把数据包，路由进这个接口，",                                    # 22
    "程序再把它们送进隧道。",                                          # 23
    "在远端，它们从另一个 TUN 接口出来，",                             # 24
    "那台机器再把它们路由出去。",                                      # 25
    "在这个实验里，你要用 SSH 做端口转发，搭建 VPN。",                 # 26
    "然后比较 SOCKS 代理和 VPN。",                                     # 27
]


def wall(S, x0, y0, w, h, rows=5):
    """A brick wall (the firewall), top-left at (x0, y0)."""
    paths = [S.P(S.rect_path(x0, y0, x0 + w, y0 + h, 4), "object")]
    rh = h / rows
    for i in range(1, rows):
        paths.append(S.P([(x0 + 2, y0 + i * rh), (x0 + w - 2, y0 + i * rh + 0.6)], "detail"))
    for i in range(rows):
        for j in ([0.5] if i % 2 == 0 else [0.25, 0.75]):
            jx = x0 + j * w
            paths.append(S.P([(jx, y0 + i * rh + 2), (jx + 0.5, y0 + (i + 1) * rh - 2)], "fine"))
    return S.Shape(paths)


def pipe(S, x0, x1, yc, h, color=None):
    """A tunnel: a long tube from x0 to x1, seen from the side."""
    c = color or S.INK
    r = h / 2
    return S.Shape([S.P(S.circle_path(x0, yc, 12, r, start=-90, sweep=362), "object", c),
                    S.P([(x0, yc - r), (x1, yc - r + 1)], "object", c),
                    S.P([(x0, yc + r), (x1, yc + r - 1)], "object", c),
                    S.P(S.arc(x1, yc, 12, r, -90, 90, 10), "object", c)],
                   {"left": (x0, yc), "right": (x1 + 12, yc)})


def hatch(S, x0, y0, x1, y1, n=7, color=None):
    """Grey diagonal hatching over a box: hidden, unreadable."""
    c = color or S.GRAY
    paths = []
    for i in range(n):
        t = (i + 0.5) / n
        xa = x0 + t * (x1 - x0)
        paths.append(S.P([(xa - 0.18 * (x1 - x0) / 1, y1), (xa + 0.18 * (x1 - x0) / 1, y0)], "fine", c))
    return S.Shape(paths)


def light_laptop(S, x, y, w):
    """A laptop without the inner screen frame: lighter ink."""
    sw, sh = 0.78 * w, 0.52 * w
    top = y - 0.07 * w - sh
    return S.Shape([S.P(S.rect_path(x - sw / 2, top, x + sw / 2, y - 0.07 * w, 5), "object"),
                    S.P([(x - sw / 2 - 0.02 * w, y - 0.07 * w), (x - 0.5 * w, y), (x + 0.5 * w, y),
                         (x + sw / 2 + 0.02 * w, y - 0.07 * w)], "object")])


def light_server(S, x, y, w, h):
    """A server (bottom-centre at x, y) with three slots and no lights."""
    p = [S.P(S.rect_path(x - w / 2, y - h, x + w / 2, y, 6), "object")]
    for i in range(3):
        sy = y - h + (i + 0.62) * h / 3.4
        p.append(S.P([(x - 0.3 * w, sy), (x + 0.3 * w, sy)], "detail"))
    return S.Shape(p)


def film(f, S):
    # ---- 1. ingress and egress filtering; a blocked site; the tunnel around it
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    f.draw(wall(S, 598, 124, 64, 400, rows=3), gid="wall")
    f.at(1, "控制")
    f.draw(S.arrow((760, 160), (500, 160)), gid="in_arrow")
    f.write("入站", 484, 140, 28, gid="ingress", align="right")
    f.at(2)
    f.draw(S.arrow((500, 222), (760, 222)), gid="out_arrow")
    f.write("出站", 484, 202, 28, gid="egress", align="right")
    f.at(2, "出去")
    f.draw(light_laptop(S, 280, 420, 186), gid="laptop")
    f.draw(S.window(1100, 210, 210, 130, kind="plain"), gid="site")
    f.at(3, "屏蔽")
    f.draw(S.arrow((392, 340), (962, 260)), gid="request")
    f.draw(S.cross(780, 286, 30), gid="blocked")
    f.at(4, "隧道")
    f.draw(pipe(S, 392, 980, 470, 76), gid="tunnel")
    f.at(4, "连接")
    f.draw(S.server(1040, 560, 100, 150), gid="relay")
    f.at(5)
    f.draw(S.packet(200, 470, 110, 44, header=[0.35, 0.65]), gid="inner")
    f.at(5, "数据包")
    f.drag(["inner"], to=(800, 470), dur=0.9)
    f.at(6, "拆")
    f.draw(S.arrow((1094, 420), (1178, 336)), gid="sent_on")
    f.draw(S.check(1196, 396, 28), gid="sent_ok")
    f.at(7, "封装")
    f.write("封装", 684, 536, 30, gid="encap", color=S.RED)

    # ---- 2. what the firewall still sees
    xs = [60, 236, 412, 580, 700, 1080]          # field edges: from, to, protocol, port, data
    cx = [(xs[i] + xs[i + 1]) / 2 for i in range(5)]
    py = 380
    f.scene()
    f.at(8)
    f.draw(S.packet((xs[0] + xs[-1]) / 2, py, xs[-1] - xs[0], 90,
                    header=[(xs[i + 1] - xs[i]) / (xs[-1] - xs[0]) for i in range(5)]), gid="outer")
    f.at(8, "头部")
    f.draw(S.eye(330, 150, 150), gid="eye")
    f.at(9)
    f.write("你", cx[0], py - 17, 30, gid="v_from", align="center")
    f.write("中继", cx[1], py - 17, 30, gid="v_to", align="center")
    f.at(9, "协议")
    f.write("TCP", cx[2], py - 15, 30, gid="v_proto", align="center")
    f.at(9, "端口")
    f.write("22", cx[3], py - 15, 30, gid="v_port", align="center")
    f.at(10)
    f.draw(S.packet(cx[4], py, 150, 50, header=[0.35, 0.65]), gid="inner2")
    f.at(10, "加密")
    f.draw(S.lock(1172, 386, 56), gid="lock")
    f.draw(hatch(S, cx[4] - 150, py - 30, cx[4] + 150, py + 30, n=6), gid="hatch")
    f.at(10, "SSH")
    f.write("SSH", 1148, 302, 26, gid="ssh_label", color=S.GRAY)
    f.at(11)
    gaze = f.draw(S.arrow((440, 180), (860, 310), bend=0, color=S.GRAY), gid="gaze")
    f.at(11, "读取")
    f.draw(S.cross(gaze["mid"][0], gaze["mid"][1], 30), gid="gaze_x")
    f.at(12)
    for i, (bx, bh) in enumerate(((880, 44), (950, 80), (1020, 120))):
        f.draw(S.box(bx, 580 - bh, 52, bh, role="detail", color=S.GRAY), gid=f"vol{i}")
    f.at(12, "时间")
    f.draw(S.clock(1190, 536, 40, color=S.GRAY), gid="when")
    f.at(12, "谁")
    f.draw(S.underline(cx[0] - 40, cx[0] + 40, 444, color=S.GRAY) + S.underline(cx[1] - 44, cx[1] + 44, 444, color=S.GRAY),
           gid="who")

    # ---- 3. SSH port forwarding: static, dynamic (SOCKS)
    f.scene()
    f.at(13)
    f.draw(light_laptop(S, 190, 262, 170), gid="a1")
    f.at(13, "自己")
    f.draw(pipe(S, 285, 650, 215, 60), gid="pipe1")
    f.at(13, "其他")
    f.draw(S.line((310, 205), (630, 205), color=S.GRAY), gid="ch1")
    f.draw(S.line((310, 226), (630, 226), color=S.GRAY), gid="ch2")
    f.at(14)
    f.write("静态", 40, 46, 30, gid="static")
    f.draw(light_server(S, 700, 270, 84, 130), gid="b1")
    f.at(14, "监听")
    f.draw(S.ring(286, 215, 10), gid="portx_dot")
    f.write("端口 X", 190, 276, 26, gid="portx", color=S.GRAY, align="center")
    f.at(15, "服务器")
    f.draw(S.arrow((752, 205), (1028, 205)), gid="to_t1")
    f.draw(light_server(S, 1080, 270, 84, 130), gid="t1")
    f.at(15, "固定")
    f.write("目标", 1080, 284, 26, gid="fixed", align="center")
    f.at(16)
    f.write("动态", 40, 326, 30, gid="dynamic")
    f.draw(light_laptop(S, 190, 560, 170), gid="a2")
    f.at(16, "SOCKS")
    f.write("SOCKS 代理", 106, 412, 26, gid="socks")
    f.at(17)
    f.draw(pipe(S, 285, 640, 512, 56), gid="pipe2")
    f.draw(light_server(S, 700, 568, 84, 130), gid="b2")
    f.at(17, "目的地")
    for i, y in enumerate((392, 478, 564)):
        f.draw(S.arrow((752, 500), (1000, y), head=13), gid=f"fan{i}")
        f.draw(S.box(1014, y - 26, 110, 52), gid=f"site{i}")
    f.at(19)
    tx = 690
    f.write("telnet", tx, 318, 28, gid="telnet")
    tx += f.tw("telnet", 28) + 28
    f.draw(S.cross(tx, 334, 24), gid="telnet_x")
    f.at(19, "curl")
    tx += 50
    f.write("curl", tx, 318, 28, gid="curl")
    tx += f.tw("curl", 28) + 30
    f.draw(S.check(tx, 330, 28), gid="curl_ok")

    # ---- 4. a VPN over SSH: TUN interfaces at both ends
    f.scene()
    f.at(20)
    f.draw(wall(S, 580, 150, 60, 400, rows=3), gid="wall4")
    f.at(20, "接口")
    f.draw(S.box(60, 280, 200, 66), gid="tun_l")
    f.write("tun0", 160, 299, 28, gid="tun_l_t", align="center")
    f.at(20, "IP")
    pkt = f.card("IP 数据包", 300, 122, 28, gid="ip")
    f.at(21, "程序")
    f.draw(S.arrow((160, 358), (160, 424)), gid="a_tun_prog")
    f.draw(S.gear(160, 474, 42), gid="prog_l")
    f.at(22)
    f.draw(S.box(60, 110, 200, 66), gid="kern_l")
    f.write("内核", 160, 126, 28, gid="kern_l_t", align="center")
    f.draw(S.arrow((160, 186), (160, 268)), gid="a_kern_tun")
    f.at(22, "路由")
    f.drag(pkt, to=(330, 228), dur=0.8)
    f.at(23, "再")
    f.draw(pipe(S, 214, 872, 474, 66), gid="pipe4")
    f.at(24, "远端")
    f.draw(S.gear(930, 474, 42), gid="prog_r")
    f.draw(S.arrow((930, 424), (930, 358)), gid="a_prog_tun")
    f.at(24, "另")
    f.draw(S.box(830, 280, 200, 66), gid="tun_r")
    f.write("tun0", 930, 299, 28, gid="tun_r_t", align="center")
    f.at(25)
    f.draw(S.arrow((1042, 313), (1136, 313)), gid="a_on")
    f.draw(light_server(S, 1190, 380, 84, 140), gid="h1")

    # ---- 5. this lab
    f.scene()
    f.at(26)
    f.draw(S.person(960, 560, 280, pose="wave", face="happy"), gid="you")
    f.at(26, "SSH")
    f.write("端口转发", 110, 136, 34, gid="l1")
    f.at(26, "搭建")
    f.write("基于 SSH 的 VPN", 110, 286, 34, gid="l2")
    f.at(27)
    f.write("SOCKS 代理  vs  VPN", 110, 436, 34, gid="l3")
