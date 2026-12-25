"""Local DNS Attack Lab: resolvers and caching, what makes a reply match (address, port,
transaction ID, question), forging replies from the LAN, DNS cache poisoning, forged NS records,
and the defences (random IDs and ports, DNSSEC).

Source: labs/dns-local/learn.md (concepts), intro.md and tasks/ (what the lab asks).
How names, zones and referrals work is the DNS in a Box film.
"""
TITLE = "Local DNS Attack Lab"
POSTER = 3          # the forged reply goes into the resolver's cache, and on to every user

LINES = [
    "In this lab you poison a DNS server's cache.",                                   # 0
    "DNS turns names into IP addresses.",                                             # 1
    "Your computer asks a local DNS server, a resolver.",                             # 2
    "If it does not know, it asks other name servers,",                               # 3
    ("and caches the answer for its TTL.",
     "and caches the answer for its time to live."),                                  # 4
    "DNS messages travel over UDP, with no signatures.",                              # 5
    ("A reply copies the query's 16-bit transaction ID.",
     "A reply copies the query's 16-bit transaction I D."),                           # 6
    "The resolver takes the first reply matching its query:",                          # 7
    "from the right address, to the right port,",                                     # 8
    ("with the same ID and question.",
     "with the same I D and question."),                                              # 9
    "A later reply finds no query waiting, and is dropped.",                          # 10
    "An attacker on the same LAN sees the query,",                                    # 11
    ("so it copies the port and ID, and answers first.",
     "so it copies the port and I D, and answers first."),                            # 12
    "A forged reply to the user fools one computer, once.",                           # 13
    "A forged reply to the resolver goes into its cache,",                            # 14
    ("and everyone who asks gets it, until its TTL expires.",
     "and everyone who asks gets it, until its time to live expires."),               # 15
    "This is DNS cache poisoning.",                                                   # 16
    ("Resolvers also cache NS records,",
     "Resolvers also cache N S records,"),                                            # 17
    "which say which servers to ask about a zone.",                                   # 18
    "A forged one sends every question about that zone",                              # 19
    "to the attacker's name server.",                                                 # 20
    "One forged record poisons a whole domain.",                                      # 21
    ("Random IDs and ports make a distant attacker guess,",
     "Random I Ds and ports make a distant attacker guess,"),                         # 22
    "but not one who sees the query.",                                                # 23
    ("With DNSSEC, forged records fail the signature check,",
     "With DNS sec, forged records fail the signature check,"),                       # 24
    "but this lab's server does not check.",                                          # 25
    "In this lab you forge replies to the user and the server,",                      # 26
    "for one name, then for a whole domain.",                                         # 27
]


def row(S, x_edges, yc, h, color=None):
    """A message drawn as a row of fields between the given x edges (detail pen)."""
    c = color or S.INK
    p = [S.P(S.rect_path(x_edges[0], yc - h / 2, x_edges[-1], yc + h / 2, 5), "detail", c)]
    for x in x_edges[1:-1]:
        p.append(S.P([(x, yc - h / 2 + 2), (x + 0.5, yc + h / 2 - 2)], "detail", c))
    return S.Shape(p)


def squiggle(S, x0, y, w, color=None):
    """A handwritten signature."""
    import math
    c = color or S.INK
    pts = [(x0 + i * w / 24, y + 10 * math.sin(i * 1.3) - (i % 5) * 1.5) for i in range(25)]
    return S.Shape([S.P(S.smooth(pts, 3), "detail", c)])


def light_laptop(S, x, y, w):
    """A laptop without the inner screen frame: lighter ink."""
    sw, sh = 0.78 * w, 0.52 * w
    top = y - 0.07 * w - sh
    return S.Shape([S.P(S.rect_path(x - sw / 2, top, x + sw / 2, y - 0.07 * w, 5), "object"),
                    S.P([(x - sw / 2 - 0.02 * w, y - 0.07 * w), (x - 0.5 * w, y), (x + 0.5 * w, y),
                         (x + sw / 2 + 0.02 * w, y - 0.07 * w)], "object")])


def light_server(S, x, y, w, h, color=None):
    """A server (bottom-centre at x, y) with three slots and no lights."""
    c = color or S.INK
    p = [S.P(S.rect_path(x - w / 2, y - h, x + w / 2, y, 6), "object", c)]
    for i in range(3):
        sy = y - h + (i + 0.62) * h / 3.4
        p.append(S.P([(x - 0.3 * w, sy), (x + 0.3 * w, sy)], "detail", c))
    return S.Shape(p)


def film(f, S):
    # ---- 1. a resolver looks names up, and caches the answers
    f.scene()
    f.at(0)
    f.title()
    nw, aw = f.tw("www.example.com", 32), f.tw("93.184.216.34", 32)
    nx = (1280 - (nw + 140 + aw)) / 2
    f.at(1)
    f.write("www.example.com", nx, 116, 32, gid="name")
    f.at(1, "into")
    f.draw(S.arrow((nx + nw + 24, 134), (nx + nw + 116, 134)), gid="maps")
    f.write("93.184.216.34", nx + nw + 140, 116, 32, gid="addr")
    f.at(2)
    f.draw(light_laptop(S, 150, 470, 210), gid="you")
    f.at(2, "local")
    f.draw(S.arrow((272, 404), (478, 404)), gid="ask")
    f.draw(S.server(560, 500, 130, 224), gid="resolver")
    f.at(2, "resolver")
    f.write("resolver", 560, 516, 30, gid="res_l", color=S.GRAY, align="center")
    f.at(3)
    f.draw(S.arrow((640, 346), (836, 316)), gid="ask2")
    f.draw(light_server(S, 910, 430, 96, 160), gid="ns1")
    f.at(3, "other")
    f.draw(light_server(S, 1040, 430, 96, 160) + light_server(S, 1170, 430, 96, 160), gid="ns23")
    f.at(4, "caches")
    f.draw(S.database(760, 530, 136, 120), gid="cache")
    f.write("cache", 840, 516, 30, gid="cache_l", color=S.GRAY)

    # ---- 2. what makes a reply match its query
    xs = [210, 440, 600, 760, 1000, 1240]          # address | port | ID | question | answer
    cx = [(xs[i] + xs[i + 1]) / 2 for i in range(5)]
    qy, ry, rh = 256, 426, 76
    f.scene()
    f.at(5)
    f.draw(row(S, xs[:5], qy, rh), gid="query")
    f.at(5, "UDP")
    f.card("UDP", 40, 44, 32, gid="udp")
    f.at(5, "no")
    f.draw(squiggle(S, 190, 62, 150), gid="sig")
    f.draw(S.cross(265, 62, 50), gid="no_sig")
    f.write("query", 40, qy - 16, 32, gid="q_l")
    f.at(6)
    f.draw(row(S, xs, ry, rh), gid="reply")
    f.at(6, "transaction")
    f.write("4711", cx[2], qy - 16, 32, gid="id_q", align="center")
    f.write("4711", cx[2], ry - 16, 32, gid="id_r", align="center")
    f.write("reply", 40, ry - 16, 32, gid="r_l")
    f.at(7)
    f.write("answer", cx[4], ry - 16, 30, gid="ans", align="center")
    hy = qy - rh / 2 - 46
    f.write("address", cx[0], hy, 28, gid="h_addr", color=S.GRAY, align="center")
    f.write("port", cx[1], hy, 28, gid="h_port", color=S.GRAY, align="center")
    f.write("ID", cx[2], hy, 28, gid="h_id", color=S.GRAY, align="center")
    f.write("question", cx[3], hy, 28, gid="h_q", color=S.GRAY, align="center")
    cy = (qy + ry) / 2
    f.at(8, "address")
    f.draw(S.check(cx[0], cy, 40), gid="ok_addr")
    f.at(8, "port")
    f.draw(S.check(cx[1], cy, 40), gid="ok_port")
    f.at(9, "I")
    f.draw(S.check(cx[2], cy, 40), gid="ok_id")
    f.at(9, "question")
    f.draw(S.check(cx[3], cy, 40), gid="ok_q")
    f.at(10)
    f.card("late reply", 220, 546, 32, gid="late", color=S.GRAY)
    f.draw(S.arrow((320, 528), (320, ry + rh / 2 + 8), color=S.GRAY), gid="late_to")
    f.at(10, "waiting")
    f.draw(S.cross(530, 564, 50, color=S.INK), gid="dropped")

    # ---- 3. forging on the LAN: one user, then the resolver's cache
    f.scene()
    lan = 330
    f.at(11)
    f.draw(S.person(620, 596, 165, pose="stand", face="sly", hat="beanie"), gid="eve")
    f.draw(S.line((40, lan), (740, lan), color=S.GRAY), gid="lan")
    f.at(11, "sees")
    f.draw(light_server(S, 470, lan - 18, 104, 160) + S.line((470, lan - 18), (470, lan)), gid="resolver")
    f.draw(S.arrow((540, 220), (1080, 220)), gid="query")
    f.at(12, "copies")
    f.draw(light_server(S, 1140, 300, 90, 140), gid="ns")
    f.draw(S.arrow((664, 424), (720, 236), color=S.GRAY), gid="sees")
    forged = f.card("same port, ID", 700, 470, 30, gid="forged", color=S.RED)
    f.at(13)
    f.draw(light_laptop(S, 150, lan - 14, 150) + S.line((150, lan - 14), (150, lan)), gid="user")
    f.at(13, "user")
    f.draw(S.arrow((556, 470), (230, lan + 14), color=S.RED), gid="to_user")
    f.draw(S.box(300, 22, 340, 104, role="detail"), gid="cache")
    f.write("cache", 656, 58, 30, gid="cache_l", color=S.GRAY)
    f.at(14, "reply")
    f.drag(forged, to=(470, 74), dur=0.4)
    f.at(14, "cache")
    f.draw(light_laptop(S, 890, 590, 100) + light_laptop(S, 1030, 590, 100) + light_laptop(S, 1170, 590, 100),
           gid="users")
    f.at(15, "gets")
    f.draw(S.arrow((604, 132), (880, 520), color=S.RED) + S.arrow((616, 130), (1020, 520), color=S.RED) +
           S.arrow((628, 128), (1160, 520), color=S.RED), gid="spread")
    f.draw(S.clock(770, 560, 32), gid="ttl")
    f.at(16)
    f.write("cache poisoning", 1240, 40, 34, gid="poison", color=S.RED, align="right")

    # ---- 4. a forged NS record: the whole zone goes to the attacker
    f.scene()
    f.at(17)
    f.draw(S.box(40, 130, 440, 340, role="detail"), gid="cache")
    f.at(17, "N")
    f.write("cache", 40, 82, 30, gid="cache_l", color=S.GRAY)
    f.write("NS", 76, 186, 34, gid="ns_row")
    f.write("example.com", 156, 186, 32, gid="ns_zone")
    f.at(18, "servers")
    f.draw(light_server(S, 1110, 260, 110, 170), gid="real")
    real = f.draw(S.arrow((512, 210), (1036, 160), color=S.GRAY), gid="to_real")
    f.at(19)
    f.write("forged", 76, 280, 34, gid="ns_forged", color=S.RED)
    f.draw(S.cross(real["mid"][0], real["mid"][1], 44), gid="real_x")
    f.at(19, "every")
    f.draw(S.arrow((492, 300), (846, 440), color=S.RED) + S.arrow((492, 340), (846, 480), color=S.RED) +
           S.arrow((492, 380), (846, 520), color=S.RED), gid="to_evil")
    f.at(20)
    f.draw(light_server(S, 920, 590, 110, 170, color=S.RED), gid="evil")
    f.at(21)
    f.write("attacker's", 1000, 540, 30, gid="evil_l", color=S.RED)
    f.draw(S.underline(156, 156 + f.tw("example.com", 32), 228, color=S.RED), gid="whole")

    # ---- 5. defences, and this lab
    f.scene()
    f.at(22)
    f.draw(S.dice(84, 84, 80, n=5), gid="dice")
    f.write("random ID, port", 144, 70, 30, gid="rand_l", color=S.GRAY)
    f.at(22, "distant")
    f.draw(S.person(140, 320, 150, pose="shrug", face="worried", hat="beanie"), gid="far")
    f.write("?", 204, 160, 40, gid="guess", color=S.GRAY)
    f.at(23)
    f.draw(S.person(430, 320, 150, pose="stand", face="sly", hat="beanie"), gid="near")
    f.draw(S.eye(500, 180, 64), gid="near_eye")
    f.at(24)
    f.write("DNSSEC", 690, 40, 32, gid="dnssec")
    f.draw(S.document(750, 200, 100, 130) + S.ring(780, 232, 18), gid="signed")
    f.at(24, "forged")
    f.draw(S.document(890, 200, 100, 130, color=S.RED), gid="fake")
    f.at(24, "check")
    f.draw(S.cross(890, 200, 70), gid="fake_x")
    f.at(25)
    f.draw(light_server(S, 1090, 250, 100, 160), gid="lab_server")
    f.write("does not check", 1090, 266, 28, gid="nocheck", color=S.GRAY, align="center")
    f.at(26)
    f.draw(S.person(400, 600, 170, pose="arms_up", face="sly", hat="beanie"), gid="lab_eve")
    f.draw(light_laptop(S, 150, 590, 160), gid="lab_user")
    f.at(26, "user")
    f.draw(S.arrow((350, 500), (246, 530), color=S.RED), gid="f_user")
    f.draw(light_server(S, 660, 590, 100, 160), gid="lab_res")
    f.draw(S.arrow((452, 500), (600, 520), color=S.RED), gid="f_res")
    f.at(27)
    f.write("www.example.com", 780, 430, 32, gid="one", color=S.RED)
    f.at(27, "whole")
    f.write("example.com", 780, 520, 32, gid="zone", color=S.RED)
