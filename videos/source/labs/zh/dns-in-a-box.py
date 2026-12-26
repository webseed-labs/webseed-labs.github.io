"""DNS in a Box, in Chinese: the English storyboard's layout (../dns-in-a-box.py), Chinese words.

Source: labs/dns-in-a-box/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "动手搭建 DNS"
POSTER = 4          # the resolver walks from the root hints, down through referrals, to the answer

LINES = [
    "在这个实验里，你要搭建一个小型的 DNS 系统。",                       # 0
    "域名构成一棵树。",                                                  # 1
    "一个域名要从右往左读：",                                            # 2
    "www.example.org，就是 org 里的 example 里的 www。",                 # 3
    "树的最顶端是根。",                                                  # 4
    "这棵树被划分成多个区域，每个区域都有自己的服务器。",                # 5
    "一个区域的数据，是一组资源记录：",                                  # 6
    "A 记录给出的，是一个 IPv4 地址，",                                        # 7
    "NS 记录指明一个区域的域名服务器，",                                 # 8
    ("CNAME 则是另一个名字的别名。",
     "C name 则是另一个名字的别名。"),                                   # 9
    "BIND 从文件里读取每个区域，每行一条记录。",                         # 10
    "父区域可以委派子区域，",                                        # 11
    "比如 example.org，用的是 NS 记录。",                                # 12
    ("问到下面的名字时，它的服务器会回一个转介（referral）：",
     "问到下面的名字时，它的服务器会回一个转介：",),                     # 13
    "没有答案，只有子区域的服务器。",                                    # 14
    "如果服务器的名字就在它自己的区域里，",                              # 15
    "父区域还会保存它的地址：这叫胶水记录。",                            # 16
    "程序里的存根解析器，会去问本地 DNS 服务器，",                       # 17
    "让它去找答案。",                                                    # 18
    "这个解析器从根开始，依据的是它的根提示。",                          # 19
    "它跟着转介，每次沿着树往下走一级。",                                # 20
    "最后，这个区域的权威服务器给出答案：192.0.2.80。",                  # 21
    "它会缓存学到的内容，每条记录按各自的 TTL 保存。",                   # 22
    "之后再查 mail.example.org，就会跳过根和 org。",                     # 23
    "代价是：一旦记录改了，",                                            # 24
    "解析器仍会留着旧记录，直到它的 TTL 用完。",                         # 25
    ("在这个实验里，你要搭建根、edu 和 example.edu 的服务器，",
     "在这个实验里，你要搭建根、E D U 和 example 点 E D U 的服务器，"),  # 26
    "然后搭一台使用它们的本地 DNS 服务器。",                             # 27
]


def loop(S, cx, cy, rx, ry, color=None):
    """A grey loop around part of the tree: a zone."""
    return S.Shape([S.P(S.circle_path(cx, cy, rx, ry, start=-100, sweep=368), "detail", color or S.GRAY)])


def zone_file(S, x0, y0, x1, y1, fold=36):
    """A text file: a page with its top-right corner folded."""
    return S.Shape([S.P([(x1 - fold, y0), (x0 + 4, y0), (x0, y0 + 4), (x0, y1 - 4), (x0 + 4, y1), (x1 - 4, y1),
                         (x1, y1 - 4), (x1, y0 + fold), (x1 - fold, y0), (x1 - fold, y0 + fold), (x1, y0 + fold)], "object")])


def server(S, x, y, w, h, color=None):
    """A light server icon, bottom-centre (x, y): a case with three drive slots."""
    c = color or S.INK
    p = [S.P(S.rect_path(x - w / 2, y - h, x + w / 2, y, 5, 0), "detail", c)]
    for i in range(3):
        sy = y - h + (i + 0.62) * h / 3.4
        p.append(S.P([(x - 0.32 * w, sy), (x + 0.32 * w, sy)], "fine", c))
    return S.Shape(p)


def drum(S, x, y, w, h):
    """A cache: a cylinder with room on its front for a card (no middle band)."""
    ry = 0.13 * w
    t, b = y - h / 2 + ry, y + h / 2 - ry
    return S.Shape([S.P(S.circle_path(x, t, w / 2, ry, start=180, sweep=362), "object"),
                    S.P([(x - w / 2, t), (x - w / 2, b)] + S.arc(x, b, w / 2, ry, 180, 0, 14)[1:] + [(x + w / 2, t)], "object")])


def light_laptop(S, x, y, w):
    """A laptop without the inner screen frame: lighter ink."""
    sw, sh = 0.78 * w, 0.52 * w
    top = y - 0.07 * w - sh
    return S.Shape([S.P(S.rect_path(x - sw / 2, top, x + sw / 2, y - 0.07 * w, 5), "object"),
                    S.P([(x - sw / 2 - 0.02 * w, y - 0.07 * w), (x - 0.5 * w, y), (x + 0.5 * w, y),
                         (x + sw / 2 + 0.02 * w, y - 0.07 * w)], "object")])


def film(f, S):
    # ---- 1. the name tree, read right to left; zones and their servers
    f.scene()
    f.at(0)
    f.title()
    f.draw(S.dot(640, 140, 6) + S.line((640, 146), (340, 226)) + S.line((640, 146), (640, 226)) +
           S.line((640, 146), (940, 226)), gid="edges_top")
    f.at(1)
    f.write("org", 330, 238, 34, gid="n_org", align="center")
    f.write("edu", 640, 238, 34, gid="n_edu", align="center")
    f.write("au", 950, 238, 34, gid="n_au", align="center")
    f.at(2)
    f.write("www.example.org", 700, 420, 34, gid="fqdn")
    fw = f.tw("www.example.org", 34)
    f.draw(S.arrow((700 + fw, 490), (700, 490), color=S.GRAY), gid="rtl")
    f.at(3, "就是")
    f.draw(S.line((330, 282), (330, 350)) + S.line((330, 404), (330, 478)), gid="edges_low")
    f.write("example", 330, 362, 34, gid="n_ex", align="center")
    f.at(3, "www")
    f.write("www", 330, 490, 34, gid="n_www", align="center")
    f.at(4)
    f.write("根", 672, 104, 30, gid="root_l", color=S.GRAY)
    f.at(4, "根")
    f.draw(loop(S, 690, 128, 104, 38), gid="zone_root")
    f.at(5)
    f.draw(loop(S, 330, 256, 72, 42) + loop(S, 330, 444, 132, 114), gid="zones")
    f.at(5, "区域")
    f.draw(server(S, 880, 164, 72, 100) + server(S, 184, 296, 72, 100) + server(S, 134, 556, 72, 100),
           gid="zone_servers")

    # ---- 2. resource records in a zone file
    f.scene()
    f.at(6)
    f.draw(zone_file(S, 120, 110, 1030, 560), gid="file")
    f.at(7)
    f.write("example.org", 140, 62, 30, gid="zone_l", color=S.GRAY)
    f.write("www", 190, 190, 34, gid="r1n")
    f.write("A", 530, 190, 34, gid="r1t")
    f.at(7, "IPv")
    f.write("192.0.2.80", 730, 190, 34, gid="r1d")
    f.at(8)
    f.write("example.org.", 190, 320, 34, gid="r2n")
    f.at(8, "域名")
    f.write("NS", 530, 320, 34, gid="r2t")
    f.write("ns1", 730, 320, 34, gid="r2d")
    f.at(9)
    f.write("web", 190, 450, 34, gid="r3n")
    f.write("CNAME", 530, 450, 34, gid="r3t")
    f.at(9, "名字")
    f.write("www", 730, 450, 34, gid="r3d")
    f.at(10)
    f.draw(S.gear(1160, 330, 66), gid="bind")
    f.write("BIND", 1160, 422, 32, gid="bind_l", align="center")
    f.at(10, "每个")
    f.draw(S.arrow((1086, 330), (1042, 330)), gid="read")
    for i, y in enumerate((196, 326, 456)):
        f.write(str(i + 1), 140, y, 26, gid=f"ln{i}", color=S.GRAY)

    # ---- 3. delegation, referrals and glue
    f.scene()
    f.at(11)
    f.draw(server(S, 190, 300, 100, 144), gid="org")
    f.write("org", 190, 316, 32, gid="org_l", align="center")
    f.at(11, "子")
    f.draw(server(S, 1060, 410, 110, 160), gid="ex")
    f.write("example.org", 1060, 426, 32, gid="ex_l", align="center")
    f.at(12, "用")
    f.draw(S.arrow((262, 226), (990, 320)), gid="deleg")
    f.write("NS", 640, 214, 32, gid="deleg_l", align="center")
    f.at(13)
    f.write("?", 60, 30, 34, gid="q")
    f.draw(S.arrow((84, 78), (128, 134)), gid="ask")
    f.at(13, "服务器")
    f.draw(S.arrow((190, 362), (190, 568)), gid="ref_arrow")
    f.write("转介", 230, 372, 30, gid="ref_l", color=S.GRAY)
    f.at(14)
    f.write("没有答案", 230, 424, 34, gid="no_ans", color=S.GRAY)
    f.at(14, "只有")
    f.write("NS ns1.example.org", 230, 476, 34, gid="auth")
    f.at(15, "名字")
    x0 = 230 + f.tw("NS ns1.", 34)
    x1 = 230 + f.tw("NS ns1.example.org", 34)
    f.draw(S.underline(x0, x1, 520, color=S.GRAY), gid="ul_ns")
    f.at(15, "就")
    f.draw(loop(S, 1060, 350, 190, 168), gid="zone_ex")
    f.at(16, "父")
    f.write("A 192.0.2.53", 230, 528, 34, gid="glue")
    f.write("胶水", 230 + f.tw("A 192.0.2.53", 34) + 30, 532, 30, gid="glue_l", color=S.GRAY)

    # ---- 4. a resolver walks down from the root hints; caching, and what it saves and costs
    f.scene()
    f.at(17)
    f.draw(light_laptop(S, 130, 300, 160), gid="client")
    f.draw(S.arrow((222, 262), (410, 262)), gid="recursive")
    f.draw(server(S, 480, 380, 110, 160), gid="resolver")
    f.at(17, "DNS")
    f.write("本地 DNS 服务器", 466, 396, 30, gid="res_l", color=S.GRAY, align="center")
    f.at(19)
    f.draw(server(S, 900, 160, 90, 124), gid="root")
    f.write("根", 965, 82, 30, gid="root_l")
    f.draw(S.arrow((545, 236), (846, 112), both=True), gid="ask_root")
    f.at(19, "依据")
    f.write("根提示", 480, 166, 30, gid="hints_l", color=S.GRAY, align="center")
    f.at(20)
    f.draw(server(S, 900, 368, 90, 124), gid="org")
    f.write("org", 965, 290, 30, gid="org_l")
    f.at(20, "每次")
    f.draw(S.arrow((545, 300), (846, 306), both=True), gid="ask_org")
    f.draw(server(S, 900, 576, 90, 124), gid="ex")
    f.at(21)
    f.write("example.org", 965, 488, 30, gid="ex_l")
    f.at(21, "权威")
    f.draw(S.arrow((548, 330), (846, 486), both=True), gid="ask_ex")
    f.at(21, "192")
    answer = f.card("192.0.2.80", 610, 528, 30, gid="answer")
    f.at(22)
    f.draw(drum(S, 470, 520, 240, 130), gid="cache")
    f.write("缓存", 336, 504, 30, gid="cache_l", color=S.GRAY, align="right")
    f.drag(answer, to=(470, 550), dur=0.7)
    f.at(23)
    f.write("mail.example.org?", 30, 330, 30, gid="q2", color=S.GRAY)
    f.at(23, "根")
    f.draw(S.cross(696, 174, 30, color=S.GRAY), gid="skip_root")
    f.at(23, "org")
    f.draw(S.cross(696, 303, 30, color=S.GRAY), gid="skip_org")
    f.at(24, "改")
    f.card("192.0.2.99", 965, 556, 30, gid="new")
    f.at(25, "旧")
    f.draw(S.clock(650, 520, 30), gid="ttl")
    f.write("TTL", 694, 506, 30, gid="ttl_l", color=S.GRAY)

    # ---- 5. this lab
    f.scene()
    f.at(26)
    f.draw(server(S, 240, 530, 136, 200), gid="lab_res")
    f.at(26, "搭建")
    f.draw(S.dot(700, 92, 6), gid="lab_dot")
    f.write("根", 724, 74, 34, gid="lab_root")
    f.at(26, "E")
    f.draw(S.line((706, 118), (940, 278)), gid="e1")
    f.write("edu", 960, 290, 34, gid="lab_edu", align="center")
    f.at(26, "example")
    f.draw(S.line((972, 338), (1060, 480)), gid="e2")
    f.write("example.edu", 1060, 496, 34, gid="lab_ex", align="center")
    f.at(27, "本地")
    f.write("本地 DNS 服务器", 240, 546, 30, gid="lab_res_l", align="center")
    f.draw(S.arrow((320, 350), (680, 110)), gid="uses")
