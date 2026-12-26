"""Shellcode, in Chinese: the English storyboard's layout (../shellcode.py), Chinese words.

Source: labs/shellcode/learn.md (concepts) and tasks/ (what the lab asks).
"""
TITLE = "Shellcode 开发实验"
POSTER = 3          # execve's registers, strings and argv array

LINES = [
    "在这个实验里，你要自己编写 shellcode，",                                       # 0
    ("用 arm64 汇编来写，还要满足特定的要求。", "用 ARM 64 汇编来写，还要满足特定的要求。"),   # 1
    "shellcode 是攻击注入的代码，通常用来启动一个 shell。",                         # 2
    "编写它有两个难点：不能有零字节，",                                             # 3
    "还要找到它自己数据的地址。",                                                   # 4
    "程序没法自己启动另一个程序。",                                                 # 5
    "它要通过系统调用，请内核来做。",                                               # 6
    ("在 arm64 上，x8 存放调用号，", "在 ARM 64 上，x 8 存放调用号，"),              # 7
    ("x0、x1 和 x2 存放它的参数，", "x 0、x 1 和 x 2 存放它的参数，"),               # 8
    ("svc 则切换到内核。", "S V C 则切换到内核。"),                                 # 9
    ("要运行程序，shellcode 会调用 execve，调用号是 221。",
     "要运行程序，shellcode 会调用 exec V E，调用号是 221。"),                      # 10
    "它的参数都是地址：",                                                           # 11
    ("x0 指向路径，一个以零字节结尾的字符串，", "x 0 指向路径，一个以零字节结尾的字符串，"),   # 12
    ("x1 指向 argv，也就是指向各个参数的指针数组，", "x 1 指向 arg V，也就是指向各个参数的指针数组，"),   # 13
    "数组以一个空指针结尾，",                                                       # 14
    ("x2 存放 0，表示环境为空。", "x 2 存放 0，表示环境为空。"),                    # 15
    ("shellcode 常常放在字符串里，由 strcpy 复制，", "shellcode 常常放在字符串里，由 string copy 复制，"),   # 16
    "而复制到第一个零字节就会停止。",                                               # 17
    "零字节很容易出现：在字符串的末尾，",                                           # 18
    "在写成 64 位值的数字 16 里，",                                                 # 19
    "还有带小数字的指令里。",                                                       # 20
    "注入的代码可能落在一个你不知道的地址，",                                       # 21
    "所以它要在运行时算出数据在哪里。",                                             # 22
    ("一种方法：把数据紧跟在一条 bl 指令后面，", "一种方法：把数据紧跟在一条 B L 指令后面，"),   # 23
    ("bl 会把数据的地址存进 x30。", "B L 会把数据的地址存进 x 30。"),               # 24
    ("另一种：把数据压到栈上，再用 sp。", "另一种：把数据压到栈上，再用 S P。"),      # 25
    "在这个实验里，你会用这两种方法写 shellcode，而且不含零字节。",                 # 26
]


def film(f, S):
    tw = f.tw
    # ---- 1. shellcode, injected; two challenges
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    f.draw(S.person(150, 596, 300, pose="hold_r", face="sly", hat="beanie", facing=1), gid="att")
    f.write("攻击者", 150, 238, 32, gid="att_l", color=S.RED, align="center")
    f.at(2)
    sc = f.card("shellcode", 214, 420, 34, gid="sc", box_color=S.RED)
    f.draw(S.window(590, 372, 460, 400, kind="plain"), gid="prog")
    f.at(2, "注入")
    f.drag(sc, to=(590, 410), dur=1.2)
    f.write("程序", 386, 220, 34, gid="prog_l")
    f.at(3, "零")
    zx = 1050 - tw("00", 52) / 2
    f.write("00", zx, 124, 52, gid="z_icon", color=S.RED)
    f.draw(S.line((zx - 12, 190), (zx + tw("00", 52) + 12, 124), role="detail", color=S.RED), gid="z_strike")
    f.write("不能有零字节", 1050, 220, 34, gid="ch1", align="center")
    f.at(4, "地址")
    f.draw(S.magnifier(1050, 372, 120), gid="mag")
    f.write("找到数据", 1050, 470, 34, gid="ch2", align="center")

    # ---- 2. system calls on arm64
    f.scene()
    f.at(5)
    f.draw(S.box(40, 70, 560, 500), gid="pbox")
    f.write("程序", 66, 90, 32, gid="pbox_l")
    f.at(5, "另")
    f.draw(S.box(880, 120, 360, 380), gid="kbox")
    f.write("内核", 1060, 168, 36, gid="kbox_l", align="center")
    f.draw(S.gear(1060, 360, 80), gid="gear")
    f.at(6, "系统")
    f.draw(S.arrow((620, 320), (860, 320)), gid="sys")
    f.write("系统调用", 740, 256, 30, gid="sys_l", color=S.GRAY, align="center")
    ry0, rh = 150, 98
    f.at(7)
    f.draw(S.table(90, ry0, cols=(130,), row_h=rh, rows=4), gid="regs")
    f.at(7, "调用号")
    f.write("x8", 128, ry0 + 30, 36, gid="r_x8")
    f.write("调用号", 262, ry0 + 32, 32, gid="r_x8v")
    f.at(8)
    for i, r in enumerate(("x0", "x1", "x2")):
        f.write(r, 128, ry0 + rh * (i + 1) + 30, 36, gid=f"r_{r}")
    f.at(8, "参数")
    f.draw(S.vbrace(236, ry0 + rh + 4, ry0 + 4 * rh - 4, depth=18), gid="r_brace")
    f.write("参数", 276, ry0 + int(2.5 * rh) - 16, 32, gid="r_args")
    f.at(9, "切换")
    f.write("svc", 740, 342, 34, gid="svc", align="center")

    # ---- 3. execve's arguments
    f.scene()
    f.at(10)
    f.write("execve(path, argv, envp)", 50, 36, 36, gid="ex")
    regs = {"x0": 150, "x1": 270, "x2": 390, "x8": 510}
    f.at(10, "221")
    f.write("x8", 46, regs["x8"], 34, gid="x8")
    f.draw(S.box(110, regs["x8"] - 16, 150, 66), gid="x8b")
    f.write("221", 185, regs["x8"], 34, gid="x8v", align="center")
    f.at(11, "参数")
    for r in ("x0", "x1", "x2"):
        f.write(r, 46, regs[r], 34, gid=r)
        f.draw(S.box(110, regs[r] - 16, 150, 66), gid=r + "b")
    f.at(12)
    f.draw(S.table(880, 128, cols=(200, 64), row_h=66, rows=1), gid="s1")
    f.write("/bin/ls", 902, 144, 34, gid="s1t")
    f.at(12, "指向")
    f.draw(S.dot(185, 167, 5) + S.arrow((194, 167), (866, 161)), gid="p0")
    f.at(12, "零")
    f.write("0", 1112, 144, 34, gid="s1z", color=S.RED, align="center")
    f.at(13, "指向")
    f.draw(S.stack(600, 220, w=150, cell_h=72, n=3), gid="argv")
    f.write("argv", 675, 446, 32, gid="argv_l", align="center")
    f.draw(S.dot(185, 287, 5) + S.arrow((194, 287), (588, 258)), gid="p1")
    f.at(13, "指针")
    f.draw(S.dot(675, 256, 5) + S.arrow((683, 254), (868, 186), bend=0.1), gid="a0")
    f.draw(S.table(880, 440, cols=(110, 64), row_h=66, rows=1), gid="s2")
    f.write("-l", 906, 456, 34, gid="s2t")
    f.write("0", 1022, 456, 34, gid="s2z", color=S.RED, align="center")
    f.draw(S.dot(675, 328, 5) + S.arrow((683, 330), (868, 470), bend=-0.1), gid="a1")
    f.at(14, "空")
    f.write("0", 675, 380, 34, gid="a2", color=S.RED, align="center")
    f.at(15, "存放")
    f.write("0", 185, regs["x2"], 34, gid="x2v", align="center")
    f.at(15, "空")
    f.write("空", 280, regs["x2"] + 4, 28, gid="x2n", color=S.GRAY)

    # ---- 4. zero bytes stop the copy
    f.scene()
    cw, x0 = 130, 300
    f.at(16)
    f.draw(S.table(x0, 90, cols=(cw,) * 6, row_h=80, rows=1), gid="src")
    f.write("shellcode", x0 - 24, 114, 32, gid="src_l", color=S.GRAY, align="right")
    for i, b in enumerate(("01", "aa", "a3", "00", "80", "d2")):
        f.write(b, x0 + cw * i + cw / 2, 112, 36, gid=f"b{i}", align="center")
    f.draw(S.table(x0, 290, cols=(cw,) * 6, row_h=80, rows=1), gid="dst")
    f.write("缓冲区", x0 - 24, 314, 32, gid="dst_l", color=S.GRAY, align="right")
    f.at(17, "复制")
    f.drag([f"b{i}" for i in range(3)], by=(0, 200), dur=1.2)
    f.draw(S.circle(x0 + cw * 3.5, 130, 54, 42), gid="z_ring")
    f.write("复制停止", x0 + cw * 3 + 20, 200, 32, gid="stop", color=S.RED)
    ex = [416, 480, 544]
    f.at(18, "末尾")
    f.write("/bin/ls", 110, ex[0], 34, gid="e1")
    f.write("00", 480, ex[0], 34, gid="e1z", color=S.RED)
    f.at(19, "16")
    f.write("16", 110, ex[1], 34, gid="e2")
    f.write("10", 480, ex[1], 34, gid="e2a")
    f.write("00 00 00 00 00 00 00", 480 + tw("10 ", 34), ex[1], 34, gid="e2z", color=S.RED)
    f.at(20, "指令")
    f.write("mov x3, #5", 110, ex[2], 34, gid="e3")
    f.write("a3", 480, ex[2], 34, gid="e3a")
    f.write("00", 480 + tw("a3 ", 34), ex[2], 34, gid="e3z", color=S.RED)
    f.write("80 d2", 480 + tw("a3 00 ", 34), ex[2], 34, gid="e3b")

    # ---- 5. finding its own data: after a bl, or on the stack
    f.scene()
    f.at(21)
    f.card("shellcode", 60, 40, 34, gid="sc5")
    f.at(21, "地址")
    f.write("地址？", 60 + tw("shellcode", 34) + 56, 44, 34, gid="where", color=S.RED)
    f.at(22, "算")
    wx = 60 + tw("shellcode", 34) + 56 + tw("地址？", 34) + 70
    f.draw(S.magnifier(wx, 70, 90), gid="mag5")
    f.write("运行时算出来", 60, 124, 30, gid="runtime", color=S.GRAY)
    f.at(23)
    f.write("代码", 60, 212, 26, gid="code_l", color=S.GRAY)
    f.draw(S.table(60, 250, cols=(200, 250), row_h=80, rows=1), gid="strip")
    f.at(23, "数据")
    f.write("bl one", 80, 272, 34, gid="bl")
    f.write("/bin/sh", 284, 272, 34, gid="data1")
    f.at(24, "地址")
    f.draw(S.box(185, 440, 150, 72), gid="x30b")
    f.write("x30", 260, 458, 34, gid="x30", align="center")
    f.draw(S.arrow((260, 428), (260, 342)), gid="x30a")
    f.at(25)
    f.draw(S.stack(800, 190, w=300, cell_h=84, n=3), gid="stk")
    f.write("/bin/sh", 1040, 112, 34, gid="data2")
    f.at(25, "压")
    f.drag(["data2"], to=(950, 400), dur=1.2)
    f.write("sp", 680, 382, 34, gid="sp")
    f.draw(S.arrow((740, 400), (788, 400)), gid="spa")
    f.at(26, "两")
    f.draw(S.check(570, 290, 56), gid="ok1")
    f.draw(S.check(1160, 400, 56), gid="ok2")
    f.at(26, "零")
    f.write("不含零字节", 640, 530, 36, gid="nz", align="center")
