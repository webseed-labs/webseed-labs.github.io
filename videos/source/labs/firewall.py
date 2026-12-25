"""Firewall Exploration Lab: what a firewall and a packet filter do, the Netfilter hooks,
chains of rules with a default-deny policy, stateful filtering with conntrack.

Source: labs/firewall/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "Firewall Exploration Lab"
POSTER = 3          # the chain of rules, and the packet that falls through to the DROP policy

LINES = [
    ("In this lab you build firewalls with iptables.", "In this lab you build firewalls with I P tables."),  # 0
    "A firewall sits between networks.",                                           # 1
    "It lets through only what its policy allows:",                                # 2
    "outside machines may reach a few chosen services.",                           # 3
    "The simplest kind is a packet filter:",                                       # 4
    "it reads each packet's addresses, protocol and ports,",                       # 5
    "then passes it or drops it.",                                                 # 6
    "Netfilter puts hooks on the kernel's packet path.",                           # 7
    ("A packet coming in first meets PREROUTING.", "A packet coming in first meets pre-routing."),   # 8
    "Then the routing decision reads its destination.",                            # 9
    "A packet for this machine meets INPUT,",                                      # 10
    "then goes to a local process.",                                               # 11
    "One for another machine meets FORWARD instead.",                              # 12
    "Packets from local processes meet OUTPUT,",                                   # 13
    ("and all outgoing packets meet POSTROUTING last.",
     "and all outgoing packets meet post-routing last."),                          # 14
    "Each hook runs a chain: a list of rules, checked in order.",                  # 15
    "A rule has a match, such as TCP to port 22,",                                 # 16
    "and a target: ACCEPT lets it on, DROP discards it.",                          # 17
    "A packet that no rule decides gets the chain's policy.",                      # 18
    "With a policy of DROP, a forgotten case is blocked.",                         # 19
    "A stateless filter judges each packet on its own.",                           # 20
    ("A stateful one tracks connections in a table, conntrack:",
     "A stateful one tracks connections in a table, con track:"),                  # 21
    "their protocol, addresses and ports.",                                        # 22
    "The first packet of a connection is NEW.",                                    # 23
    "Once replies come back, it is ESTABLISHED.",                                  # 24
    "An ICMP error about it is RELATED.",                                          # 25
    "In this lab you build stateless, then stateful filters.",                     # 26
    "Then you limit traffic, and share load among three servers.",                 # 27
]


def wall(S, x0, y0, w, h, rows=5, color=None):
    """A brick wall (the firewall), top-left at (x0, y0)."""
    c = color or S.INK
    paths = [S.P(S.rect_path(x0, y0, x0 + w, y0 + h, 4), "object", c)]
    rh = h / rows
    for i in range(1, rows):
        paths.append(S.P([(x0 + 2, y0 + i * rh), (x0 + w - 2, y0 + i * rh + 0.6)], "detail", c))
    for i in range(rows):
        for j in ([0.5] if i % 2 == 0 else [0.25, 0.75]):
            jx = x0 + j * w
            paths.append(S.P([(jx, y0 + i * rh + 2), (jx + 0.5, y0 + (i + 1) * rh - 2)], "fine", c))
    return S.Shape(paths)


def diamond(S, cx, cy, hw, hh):
    return S.Shape([S.P([(cx, cy - hh), (cx + hw, cy), (cx, cy + hh), (cx - hw, cy), (cx + 2, cy - hh + 1)], "object")])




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


def gauge(S, cx, cy, r):
    """A speed gauge: a half dial with a needle near the top of its range."""
    return S.Shape([S.P(S.arc(cx, cy, r, r, 180, 360, 24), "object"),
                    S.P([(cx - r - 4, cy), (cx + r + 4, cy)], "object"),
                    S.P([(cx, cy), (cx + 0.55 * r, cy - 0.62 * r)], "detail"),
                    S.P(S.circle_path(cx, cy, 6, 6, start=0, sweep=360), "fine")])


def film(f, S):
    # ---- 1. a firewall between networks; a packet filter reads headers
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    f.draw(wall(S, 584, 130, 80, 190, rows=3), gid="wall")
    f.write("firewall", 624, 336, 28, gid="wall_label", align="center")
    f.at(2)
    f.draw(S.server(980, 320, 90, 150), gid="srv0")
    f.draw(S.server(1120, 320, 90, 150), gid="srv1")
    f.at(3)
    f.draw(S.laptop(190, 310, 190), gid="out_laptop")
    f.at(3, "reach")
    f.draw(S.arrow((316, 286), (566, 286)), gid="blocked")
    f.draw(S.cross(530, 250, 28), gid="blocked_x")
    f.at(3, "chosen")
    f.draw(S.arrow((316, 214), (924, 214)), gid="allowed_in")
    f.draw(S.check(760, 184, 34), gid="allowed_in_ok")
    f.at(4)
    f.write("packet filter", 60, 394, 30, gid="pf_label")
    fields = [("from", 150), ("to", 150), ("protocol", 210), ("port", 140)]
    total = sum(w for _, w in fields)
    f.draw(S.packet(60 + total / 2, 524, total, 84, header=[w / total for _, w in fields]), gid="pkt")
    x = 60
    for i, (name, w) in enumerate(fields):
        if i == 0:
            f.at(5, "each")
        if i == 2:
            f.at(5, "protocol")
        if i == 3:
            f.at(5, "ports")
        f.write(name, x + w / 2, 510, 28, gid=f"field{i}", align="center")
        x += w
    f.draw(S.magnifier(800, 516, 96), gid="magnifier")
    f.at(6, "passes")
    f.draw(S.check(1010, 524, 60), gid="pass_ok")
    f.draw(S.cross(1150, 524, 56), gid="drop_x")

    # ---- 2. the Netfilter hooks on the packet path
    f.scene()
    f.at(7)
    f.write("Netfilter hooks", 40, 40, 34, gid="nf_title")
    f.at(7, "path")
    f.draw(S.arrow((320, 584), (320, 498)), gid="in_arrow")
    f.write("in", 338, 530, 26, gid="in_word", color=S.GRAY)
    f.at(8)
    f.draw(S.envelope(200, 548, 84, 54), gid="env")
    f.at(8, "first")
    f.draw(S.box(90, 415, 270, 70), gid="pre_box")
    f.at(8, "PREROUTING")
    f.write("PREROUTING", 225, 436, 28, gid="pre", align="center")
    f.at(9, "routing")
    f.draw(S.arrow((370, 450), (418, 450)), gid="a_pre_rt")
    f.draw(diamond(S, 480, 450, 58, 48), gid="route")
    f.write("routing", 480, 512, 26, gid="route_label", align="center")
    f.at(9, "destination")
    f.write("?", 480, 437, 28, gid="route_q", align="center")
    f.draw(S.arrow((480, 394), (480, 238)), gid="a_rt_in")
    f.draw(S.box(401, 155, 158, 70), gid="in_box")
    f.draw(S.arrow((544, 450), (598, 450)), gid="a_rt_fw")
    f.draw(S.box(610, 415, 220, 70), gid="fw_box")
    f.at(10, "INPUT")
    f.write("INPUT", 480, 176, 28, gid="input", align="center")
    f.draw(S.arrow((571, 190), (704, 188)), gid="a_in_lp")
    f.at(11)
    f.draw(S.gear(760, 186, 42), gid="gear")
    f.at(11, "local")
    f.write("local process", 760, 244, 26, gid="lp", align="center")
    f.at(12)
    f.drag("env", to=(720, 548), dur=0.8)
    f.at(12, "FORWARD")
    f.write("FORWARD", 720, 436, 28, gid="forward", align="center")
    f.at(13)
    f.draw(S.arrow((816, 188), (938, 190)), gid="a_lp_out")
    f.draw(S.box(950, 155, 200, 70), gid="out_box")
    f.at(13, "OUTPUT")
    f.write("OUTPUT", 1050, 176, 28, gid="output", align="center")
    f.draw(S.arrow((1050, 237), (1050, 402)), gid="a_out_post")
    f.at(14, "outgoing")
    f.draw(S.arrow((842, 450), (884, 450)), gid="a_fw_post")
    f.draw(S.box(896, 415, 310, 70), gid="post_box")
    f.write("POSTROUTING", 1051, 436, 28, gid="post", align="center")
    f.draw(S.arrow((1051, 498), (1051, 584)), gid="out_arrow")

    # ---- 3. a chain of rules, checked in order; the policy; default-deny
    rh, tx, ty, tw = 92, 584, 150, 740
    f.scene()
    f.at(15)
    f.draw(S.table(70, ty, cols=(490, 250), row_h=rh, rows=2), gid="rules")
    f.at(15, "checked")
    for r in range(2):
        f.write(str(r + 1), 34, ty + r * rh + 28, 32, gid=f"num{r}", color=S.GRAY)
    f.at(16, "match")
    f.write("match", 86, 104, 28, gid="h_match", color=S.GRAY)
    f.at(16, "TCP")
    f.write("TCP to port 22", 96, ty + 28, 34, gid="match0")
    f.write("TCP to port 23", 96, ty + rh + 28, 34, gid="match1")
    f.at(17, "target")
    f.write("target", tx - 4, 104, 28, gid="h_target", color=S.GRAY)
    f.at(17, "ACCEPT")
    f.write("ACCEPT", tx, ty + 28, 34, gid="t0")
    f.at(17, "DROP")
    f.write("DROP", tx, ty + rh + 28, 34, gid="t1")
    f.at(18)
    f.card("port 80", 930, ty + 28, 34, gid="p80")
    f.draw(S.arrow((1010, 240), (1010, 420), color=S.GRAY), gid="fell")
    f.at(18, "gets")
    f.draw(S.box(70, 420, tw, rh), gid="policy_box")
    f.write("policy", 96, 420 + 28, 34, gid="policy", color=S.GRAY)
    f.at(19, "DROP")
    f.write("DROP", tx, 420 + 28, 34, gid="policy_drop")
    f.draw(S.underline(tx - 6, tx + f.tw("DROP", 34) + 8, 420 + 74), gid="drop_ul")
    f.at(19, "forgotten")
    f.draw(S.cross(1010, 470, 50), gid="p80_x")
    f.write("blocked", 1062, 452, 34, gid="blocked_w", color=S.RED)

    # ---- 4. stateless vs stateful: conntrack and the states
    ay = (180, 280, 380)
    f.scene()
    f.at(20)
    f.draw(wall(S, 612, 110, 70, 310, rows=2), gid="wall2")
    f.draw(light_laptop(S, 185, 380, 226), gid="c_laptop")
    f.draw(light_server(S, 1150, 410, 120, 290), gid="c_srv")
    f.at(21)
    f.draw(S.table(300, 476, cols=(250, 310, 210), row_h=80, rows=1), gid="ct")
    f.at(21, "con")
    f.write("conntrack", 40, 500, 34, gid="ct_label")
    f.at(22, "protocol")
    f.write("protocol", 425, 500, 30, gid="ct_p", align="center")
    f.at(22, "addresses")
    f.write("addresses", 705, 500, 30, gid="ct_a", align="center")
    f.write("ports", 965, 500, 30, gid="ct_port", align="center")
    f.at(23, "first")
    f.draw(S.arrow((336, ay[0]), (1080, ay[0])), gid="syn")
    f.at(23, "NEW")
    f.write("NEW", 720, ay[0] - 52, 32, gid="new")
    f.at(24, "replies")
    f.draw(S.arrow((1080, ay[1]), (336, ay[1])), gid="synack")
    f.at(24, "ESTABLISHED")
    f.write("ESTABLISHED", 720, ay[1] - 52, 32, gid="est")
    f.at(25, "ICMP")
    f.draw(S.arrow((1080, ay[2]), (336, ay[2]), color=S.GRAY), gid="icmp")
    f.write("RELATED", 720, ay[2] - 52, 32, gid="rel")

    # ---- 5. this lab
    f.scene()
    f.at(26)
    f.draw(wall(S, 110, 100, 90, 180, rows=2), gid="i_wall")
    f.at(26, "stateless")
    f.write("stateless", 240, 172, 32, gid="l1")
    f.at(26, "stateful")
    f.draw(S.table(690, 110, cols=(70, 110), row_h=60, rows=2), gid="i_tbl")
    f.write("stateful", 920, 172, 32, gid="l2")
    f.at(27)
    f.draw(gauge(S, 150, 478, 70), gid="i_gauge")
    f.write("limit traffic", 244, 432, 32, gid="l3")
    f.at(27, "load")
    for i, y in enumerate((372, 450, 528)):
        f.draw(S.arrow((690, 450), (790, y), head=12), gid=f"i_lb{i}")
        f.draw(S.box(802, y - 30, 70, 60), gid=f"i_srv{i}")
    f.write("share load", 920, 432, 32, gid="l4")
