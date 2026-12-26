"""Race Condition, in Chinese: the English storyboard's layout (../race-condition.py), Chinese words.

Source: labs/race-condition/learn.md (concepts) and tasks/ (what the lab asks).
"""
TITLE = "竞态条件漏洞实验"
POSTER = 3          # the window: a re-pointed name between check and use

LINES = [
    "在这个实验里，你要利用竞态条件拿到 root 权限。",                    # 0
    "竞态条件是指多个进程同时修改同一份数据，",                          # 1
    "结果取决于它们的先后顺序。",                                        # 2
    "一种常见的竞态是先检查，再使用：",                                  # 3
    "取款机先检查你的余额，然后出钞。",                                  # 4
    "如果同时两次取走你最后的 100 美元，",                               # 5
    "两次都能通过检查。",                                                # 6
    "每个进程都有一个真实用户 ID，也就是启动它的用户，",                 # 7
    "还有一个有效 ID，决定它能做什么。",                                 # 8
    ("Set-UID 程序的有效 ID 是它属主的 ID，", "set U I D 程序的有效 ID 是它属主的 ID，"),   # 9
    "所以属主是 root 的程序，就以 root 身份运行。",                      # 10
    "打开文件时，检查的是有效 ID，",                                     # 11
    "所以程序会先用 access 检查，",                                      # 12
    "access 用的是真实 ID。",                                            # 13
    "检查和使用之间，有一个时间窗口。",                                  # 14
    "两者都用路径来指定文件，",                                          # 15
    "内核每次都要重新查找。",                                            # 16
    "符号链接是一个保存着路径的小文件，",                                # 17
    "大多数系统调用都会跟着它走。",                                      # 18
    ("任何人都能在 /tmp 里创建一个名字。", "任何人都能在斜杠 temp 里创建一个名字。"),   # 19
    "攻击者就在窗口期内，把这个名字链接到",                              # 20
    "一个受保护的文件，而使用这一步会以 root 身份打开它。",              # 21
    "窗口很短，试一次很少能成功，",                                      # 22
    "但尝试的代价很低，赢一次就够了。",                                  # 23
    "防御：最小权限，没有窗口的原子操作，",                              # 24
    "以及内核对共享目录里链接的限制。",                                  # 25
    "在这个实验里，你要赢得竞态，添加一个 root 账户，",                  # 26
    "然后试试两种保护机制。",                                            # 27
]


def film(f, S):
    tw = f.tw
    # ---- 1. a race; check then use; the cash machine
    f.scene()
    f.at(0)
    f.title()
    f.at(1, "进程")
    f.draw(S.gear(190, 250, 84) + S.gear(1090, 250, 84), gid="procs")
    f.at(1, "数据")
    f.draw(S.box(460, 120, 360, 250), gid="data")
    f.write("余额", 640, 142, 30, gid="bal_l", color=S.GRAY, align="center")
    f.write("$100", 640, 212, 54, gid="bal", align="center")
    f.at(2, "顺序")
    f.draw(S.arrow((290, 250), (446, 250)) + S.arrow((990, 250), (834, 250)), gid="into")
    f.at(3, "检查")
    f.write("检查", 490, 464, 36, gid="chk", align="center")
    f.draw(S.arrow((578, 486), (712, 486)), gid="then")
    f.write("使用", 790, 464, 36, gid="use", align="center")
    f.at(4)
    f.write("取款机", 640, 384, 30, gid="atm", color=S.GRAY, align="center")
    f.at(4, "检查")
    f.write("够吗？", 490, 526, 30, gid="chk_l", color=S.GRAY, align="center")
    f.at(4, "出钞")
    f.write("出钞", 790, 526, 30, gid="use_l", color=S.GRAY, align="center")
    f.at(5)
    f.write("取款 $100", 190, 362, 32, gid="w1", align="center")
    f.write("取款 $100", 1090, 362, 32, gid="w2", align="center")
    f.at(6, "通过")
    f.draw(S.check(190, 466, 76) + S.check(1090, 466, 76), gid="oks")

    # ---- 2. real and effective user IDs; Set-UID; open() and access()
    f.scene()
    f.at(7)
    f.draw(S.person(140, 520, 280, face="happy"), gid="you")
    you = f.card("你", 140 - tw("你", 32) / 2, 536, 32, gid="you_l")
    f.at(7, "真实")
    f.write("真实 ID", 800, 110, 32, gid="real")
    f.at(7, "ID")
    f.drag(you, to=(1165, 128), dur=1.2)
    f.at(8, "有效")
    f.draw(S.table(780, 80, cols=(300, 170), row_h=96, rows=2), gid="ids")
    f.write("有效 ID", 800, 206, 32, gid="eff")
    f.at(9)
    f.draw(S.box(290, 80, 460, 130), gid="prog")
    f.write("Set-UID 程序", 520, 124, 36, gid="prog_l", align="center")
    f.draw(S.arrow((204, 316), (278, 156), bend=-0.15), gid="runs")
    f.at(9, "属主")
    f.write("属主", 312, 232, 30, gid="own", color=S.GRAY)
    f.write("root", 312 + tw("属主 ", 30), 230, 32, gid="own_v")
    f.at(10, "运行")
    f.write("root", 1165, 204, 34, gid="root", color=S.RED, align="center")
    f.at(11)
    f.write("open", 300, 376, 36, gid="open")
    f.at(11, "有效")
    f.write("检查有效 ID", 480, 380, 32, gid="open_l", color=S.GRAY)
    f.at(12, "access")
    f.write("access", 300, 476, 36, gid="acc")
    f.at(13)
    f.write("检查真实 ID", 480, 480, 32, gid="acc_l", color=S.GRAY)
    u0 = 480 + tw("检查", 32)
    f.draw(S.underline(u0, u0 + tw("真实 ID", 32) + 4, 524), gid="acc_u")

    # ---- 3. the window: check, re-pointed name, use
    f.scene()
    f.at(14)
    f.draw(S.arrow((120, 130), (1240, 130)) + S.dot(300, 130, 6) + S.dot(960, 130, 6), gid="tl")
    f.at(14, "检查")
    f.write("检查", 300, 62, 34, gid="t_chk", align="center")
    f.at(14, "使用")
    f.write("使用", 960, 62, 34, gid="t_use", align="center")
    f.at(14, "窗口")
    f.draw(S.brace(360, 900, 152, color=S.RED), gid="win")
    f.write("窗口", 630, 186, 32, gid="win_l", color=S.RED, align="center")
    f.at(15)
    f.write("时间", 1240, 146, 26, gid="t_time", color=S.GRAY, align="right")
    name = "/tmp/XYZ"
    f.card(name, 630 - tw(name, 36) / 2, 258, 36, gid="name")
    f.at(16, "查找")
    f.draw(S.arrow((296, 152), (500, 280), bend=0.3), gid="look1")
    f.draw(S.arrow((964, 152), (760, 280), bend=-0.3), gid="look2")
    f.at(17)
    f.draw(S.document(380, 446, 150, 190), gid="mine")
    f.write("你的文件", 380, 560, 32, gid="mine_l", align="center")
    f.at(18, "跟着")
    f.draw(S.arrow((566, 320), (430, 352)), gid="link1")
    t_ok = 300 + tw("检查", 34) / 2 + 30
    f.draw(S.check(t_ok, 78, 52), gid="t_ok")
    f.at(19)
    f.draw(S.person(1150, 596, 240, pose="point_l", face="sly", hat="beanie"), gid="att")
    f.write("攻击者", 1150, 286, 32, gid="att_l", color=S.RED, align="center")
    f.at(20, "链接")
    f.draw(S.arrow((694, 320), (830, 352), color=S.RED), gid="link2")
    f.at(21, "保护")
    f.draw(S.document(880, 446, 150, 190, color=S.RED), gid="prot")
    f.write("受保护的文件", 880, 560, 32, gid="prot_l", color=S.RED, align="center")
    f.at(21, "root")
    f.write("以 root 身份", 960 + tw("使用", 34) / 2 + 14, 66, 28, gid="t_root", color=S.RED)

    # ---- 4. many tries; defences; this lab: an icon per item
    f.scene()
    f.at(22)
    f.draw(S.Shape(sum((S.cross(96 + 84 * i, 110, 56).paths for i in range(7)), [])), gid="tries")
    f.at(23, "尝试")
    f.draw(S.check(704, 106, 84), gid="win1")
    f.at(23, "一次")
    f.write("够了", 776, 88, 34, gid="win1_l", color=S.GRAY)
    f.at(24)
    f.write("防御", 60, 210, 34, gid="def_title")
    f.draw(S.underline(56, 60 + tw("防御", 34) + 8, 254, color=S.GRAY), gid="def_line")
    ry = [306, 408, 510]
    f.at(24, "最小")
    f.draw(S.key(112, ry[0] + 18, 96), gid="d1i")
    f.write("最小权限", 190, ry[0], 32, gid="d1")
    f.at(24, "原子")
    f.draw(S.clock(112, ry[1] + 16, 36), gid="d2i")
    f.write("原子操作", 190, ry[1], 32, gid="d2")
    f.at(25)
    f.draw(S.lock(112, ry[2] + 18, 60), gid="d3i")
    f.write("内核链接限制", 190, ry[2], 32, gid="d3")
    f.at(26)
    f.write("本实验", 680, 210, 34, gid="lab_title")
    f.draw(S.underline(676, 680 + tw("本实验", 34) + 8, 254, color=S.GRAY), gid="lab_line")
    f.at(26, "赢得")
    f.draw(S.check(736, ry[0] + 18, 64), gid="t1i")
    f.write("赢得竞态", 806, ry[0], 32, gid="t1")
    f.at(26, "root")
    f.draw(S.document(736, ry[1] + 18, 64, 80), gid="t2i")
    f.write("添加 root 账户", 806, ry[1], 32, gid="t2")
    f.at(27)
    f.draw(S.shield(736, ry[2] + 18, 70), gid="t3i")
    f.write("两种保护", 806, ry[2], 32, gid="t3")
