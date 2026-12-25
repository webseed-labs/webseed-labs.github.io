"""Race Condition: a check then a use, real and effective user IDs in a Set-UID program,
symbolic links in /tmp and the window between check and use, many tries, defences.

Source: labs/race-condition/learn.md (concepts) and tasks/ (what the lab asks).
"""
TITLE = "Race Condition Vulnerability Lab"
POSTER = 3          # the timeline: check, window, use; the name re-pointed at a protected file

LINES = [
    "In this lab you exploit a race condition to gain root.",                            # 0
    "In a race condition, processes change the same data",                               # 1
    "at once, and the outcome depends on their order.",                                  # 2
    "A common race is a check, then a use:",                                             # 3
    "a cash machine checks your balance, then pays out.",                                # 4
    ("Two withdrawals of your last 100 dollars at once",
     "Two withdrawals of your last hundred dollars at once"),                            # 5
    "can both pass the check.",                                                          # 6
    "Every process has a real user ID, the user who started it,",                        # 7
    "and an effective ID, deciding what it may do.",                                     # 8
    ("A Set-UID program's effective ID is its owner's,",
     "A set U I D program's effective ID is its owner's,"),                              # 9
    "so one owned by root runs as root.",                                                # 10
    "Opening a file checks the effective ID,",                                           # 11
    "so the program first checks with access,",                                          # 12
    "which uses the real ID.",                                                           # 13
    "Between check and use is a window.",                                                # 14
    "Both name the file by its path,",                                                   # 15
    "and the kernel looks it up each time.",                                             # 16
    "A symbolic link is a small file holding a path,",                                   # 17
    "and most system calls follow it.",                                                  # 18
    ("Anyone can create a name in /tmp.", "Anyone can create a name in slash temp."),    # 19
    "In the window, the attacker links that name",                                       # 20
    "to a protected file, which the use opens as root.",                                 # 21
    "The window is short, so one try rarely wins,",                                      # 22
    "but tries are cheap, and one win is enough.",                                       # 23
    "Defences: least privilege, atomic steps with no window,",                             # 24
    "and kernel limits on links in shared directories.",                                 # 25
    "In this lab you add a root account by winning the race,",                            # 26
    "then try two protections.",                                                         # 27
]


def film(f, S):
    tw = f.tw
    # ---- 1. a race; check then use; the cash machine
    f.scene()
    f.at(0)
    f.title()
    f.at(1, "processes")
    f.draw(S.gear(190, 250, 84) + S.gear(1090, 250, 84), gid="procs")
    f.at(1, "data")
    f.draw(S.box(460, 120, 360, 250), gid="data")
    f.write("balance", 640, 142, 30, gid="bal_l", color=S.GRAY, align="center")
    f.write("$100", 640, 212, 54, gid="bal", align="center")
    f.at(2, "order")
    f.draw(S.arrow((290, 250), (446, 250)) + S.arrow((990, 250), (834, 250)), gid="into")
    f.at(3, "check")
    f.write("check", 490, 464, 36, gid="chk", align="center")
    f.draw(S.arrow((578, 486), (712, 486)), gid="then")
    f.write("use", 790, 464, 36, gid="use", align="center")
    f.at(4)
    f.write("cash machine", 640, 384, 30, gid="atm", color=S.GRAY, align="center")
    f.at(4, "checks")
    f.write("enough?", 490, 526, 30, gid="chk_l", color=S.GRAY, align="center")
    f.at(4, "pays")
    f.write("pay out", 790, 526, 30, gid="use_l", color=S.GRAY, align="center")
    f.at(5)
    f.write("withdraw $100", 190, 362, 32, gid="w1", align="center")
    f.write("withdraw $100", 1090, 362, 32, gid="w2", align="center")
    f.at(6, "both")
    f.draw(S.check(190, 466, 76) + S.check(1090, 466, 76), gid="oks")

    # ---- 2. real and effective user IDs; Set-UID; open() and access()
    f.scene()
    f.at(7)
    f.draw(S.person(140, 520, 280, face="happy"), gid="you")
    you = f.card("you", 140 - tw("you", 32) / 2, 536, 32, gid="you_l")
    f.at(7, "real")
    f.write("real ID", 800, 110, 32, gid="real")
    f.at(7, 8)
    f.drag(you, to=(1165, 128), dur=1.2)
    f.at(8, "effective")
    f.draw(S.table(780, 80, cols=(300, 170), row_h=96, rows=2), gid="ids")
    f.write("effective ID", 800, 206, 32, gid="eff")
    f.at(9)
    f.draw(S.box(290, 80, 460, 130), gid="prog")
    f.write("Set-UID program", 520, 124, 36, gid="prog_l", align="center")
    f.draw(S.arrow((204, 316), (278, 156), bend=-0.15), gid="runs")
    f.at(9, "owner")
    f.write("owner", 312, 232, 30, gid="own", color=S.GRAY)
    f.write("root", 312 + tw("owner ", 30), 230, 32, gid="own_v")
    f.at(10, "runs")
    f.write("root", 1165, 204, 34, gid="root", color=S.RED, align="center")
    f.at(11)
    f.write("open", 300, 376, 36, gid="open")
    f.at(11, "effective")
    f.write("checks the effective ID", 480, 380, 32, gid="open_l", color=S.GRAY)
    f.at(12, "access")
    f.write("access", 300, 476, 36, gid="acc")
    f.at(13)
    f.write("checks the real ID", 480, 480, 32, gid="acc_l", color=S.GRAY)
    u0 = 480 + tw("checks the ", 32)
    f.draw(S.underline(u0, u0 + tw("real ID", 32) + 4, 524), gid="acc_u")

    # ---- 3. the window: check, re-pointed name, use
    f.scene()
    f.at(14)
    f.draw(S.arrow((120, 130), (1240, 130)) + S.dot(300, 130, 6) + S.dot(960, 130, 6), gid="tl")
    f.at(14, "check")
    f.write("check", 300, 62, 34, gid="t_chk", align="center")
    f.at(14, "use")
    f.write("use", 960, 62, 34, gid="t_use", align="center")
    f.at(14, "window")
    f.draw(S.brace(360, 900, 152, color=S.RED), gid="win")
    f.write("window", 630, 186, 32, gid="win_l", color=S.RED, align="center")
    f.at(15)
    f.write("time", 1240, 146, 26, gid="t_time", color=S.GRAY, align="right")
    name = "/tmp/XYZ"
    f.card(name, 630 - tw(name, 36) / 2, 258, 36, gid="name")
    f.at(16, "looks")
    f.draw(S.arrow((296, 152), (500, 280), bend=0.3), gid="look1")
    f.draw(S.arrow((964, 152), (760, 280), bend=-0.3), gid="look2")
    f.at(17)
    f.draw(S.document(380, 446, 150, 190), gid="mine")
    f.write("your file", 380, 554, 32, gid="mine_l", align="center")
    f.at(18, "follow")
    f.draw(S.arrow((566, 320), (430, 352)), gid="link1")
    t_ok = 300 + tw("check", 34) / 2 + 30
    f.draw(S.check(t_ok, 78, 52), gid="t_ok")
    f.at(19)
    f.draw(S.person(1150, 596, 240, pose="point_l", face="sly", hat="beanie"), gid="att")
    f.write("attacker", 1150, 286, 32, gid="att_l", color=S.RED, align="center")
    f.at(20, "links")
    f.draw(S.arrow((694, 320), (830, 352), color=S.RED), gid="link2")
    f.at(21, "protected")
    f.draw(S.document(880, 446, 150, 190, color=S.RED), gid="prot")
    f.write("protected file", 880, 554, 32, gid="prot_l", color=S.RED, align="center")
    f.at(21, "root")
    f.write("as root", 960 + tw("use", 34) / 2 + 16, 64, 32, gid="t_root", color=S.RED)

    # ---- 4. many tries; defences; this lab: an icon per item
    f.scene()
    f.at(22)
    f.draw(S.Shape(sum((S.cross(96 + 84 * i, 110, 56).paths for i in range(7)), [])), gid="tries")
    f.at(23, "tries")
    f.draw(S.check(704, 106, 84), gid="win1")
    f.at(23, "one")
    f.write("enough", 776, 88, 34, gid="win1_l", color=S.GRAY)
    f.at(23, "enough")
    f.write("Defences", 60, 210, 34, gid="def_title")
    f.draw(S.underline(56, 60 + tw("Defences", 34) + 8, 254, color=S.GRAY), gid="def_line")
    ry = [306, 408, 510]
    f.at(24)
    f.draw(S.key(112, ry[0] + 18, 96), gid="d1i")
    f.write("least privilege", 190, ry[0], 32, gid="d1")
    f.at(24, "atomic")
    f.draw(S.clock(112, ry[1] + 16, 36), gid="d2i")
    f.write("atomic steps", 190, ry[1], 32, gid="d2")
    f.at(25)
    f.draw(S.lock(112, ry[2] + 18, 60), gid="d3i")
    f.write("kernel link limits", 190, ry[2], 32, gid="d3")
    f.at(26)
    f.write("This lab", 680, 210, 34, gid="lab_title")
    f.draw(S.underline(676, 680 + tw("This lab", 34) + 8, 254, color=S.GRAY), gid="lab_line")
    f.at(26, "root")
    f.draw(S.document(736, ry[0] + 18, 64, 80), gid="t1i")
    f.write("root account", 806, ry[0], 32, gid="t1")
    f.at(26, "winning")
    f.draw(S.check(736, ry[1] + 18, 64), gid="t2i")
    f.write("win the race", 806, ry[1], 32, gid="t2")
    f.at(27)
    f.draw(S.shield(736, ry[2] + 18, 70), gid="t3i")
    f.write("two protections", 806, ry[2], 32, gid="t3")
