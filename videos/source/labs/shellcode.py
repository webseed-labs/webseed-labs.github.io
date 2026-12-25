"""Shellcode: what it is, system calls on arm64, execve's arguments, zero bytes, and the
two ways shellcode finds its own data (after a bl, on the stack).

Source: labs/shellcode/learn.md (concepts) and tasks/ (what the lab asks).
"""
TITLE = "Shellcode Development Lab"
POSTER = 3          # execve's registers, strings and argv array

LINES = [
    "In this lab you write your own shellcode,",                                         # 0
    ("in arm64 assembly, to meet specific requirements.",
     "in arm sixty-four assembly, to meet specific requirements."),                      # 1
    "Shellcode is code an attack injects, usually to start a shell.",                    # 1
    "Writing it has two challenges: no zero bytes,",                                     # 2
    "and finding the address of its own data.",                                          # 3
    "A program cannot start another program by itself.",                                 # 4
    "It asks the kernel, with a system call.",                                           # 5
    ("On arm64, x8 holds the call's number,", "On arm sixty-four, x eight holds the call's number,"),         # 6
    ("x0, x1 and x2 hold its arguments,", "x zero, x one and x two hold its arguments,"),                      # 7
    ("and svc switches to the kernel.", "and S V C switches to the kernel."),                                   # 8
    ("To run a program, shellcode calls execve, number 221.",
     "To run a program, shellcode calls exec V E, number two twenty-one."),               # 9
    "Its arguments are addresses:",                                                      # 10
    ("x0 points to the path, a string ending in a zero byte,",
     "x zero points to the path, a string ending in a zero byte,"),                      # 11
    ("x1 points to argv, an array of pointers to the arguments",
     "x one points to arg V, an array of pointers to the arguments"),                    # 12
    "that ends with a null pointer,",                                                    # 13
    ("and x2 holds 0, for an empty environment.", "and x two holds zero, for an empty environment."),         # 14
    ("Shellcode often travels in a string that strcpy copies,",
     "Shellcode often travels in a string that string copy copies,"),                    # 15
    "and the copy stops at the first zero byte.",                                        # 16
    "Zeros appear easily: at the end of a string,",                                      # 17
    "in the number 16 as a 64-bit value,",                                               # 18
    "and in instructions that hold small numbers.",                                      # 19
    "Injected code may land at an address you do not know,",                             # 20
    "so it works out where its data are while it runs.",                                 # 21
    ("One way: put the data right after a bl instruction,", "One way: put the data right after a B L instruction,"),  # 22
    ("which saves their address in x30.", "which saves their address in x thirty."),     # 23
    ("The other: push the data onto the stack, and use sp.", "The other: push the data onto the stack, and use S P."),  # 24
    "In this lab you write shellcode both ways, with no zeros.",                         # 25
]


def film(f, S):
    tw = f.tw
    # ---- 1. shellcode, injected; two challenges
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    f.draw(S.person(150, 596, 300, pose="hold_r", face="sly", hat="beanie", facing=1), gid="att")
    f.write("attacker", 150, 238, 32, gid="att_l", color=S.RED, align="center")
    f.at(2)
    sc = f.card("shellcode", 214, 420, 34, gid="sc", box_color=S.RED)
    f.draw(S.window(590, 372, 460, 400, kind="plain"), gid="prog")
    f.at(2, "injects")
    f.drag(sc, to=(590, 410), dur=1.2)
    f.write("program", 386, 220, 34, gid="prog_l")
    f.at(3, "zero")
    zx = 1050 - tw("00", 52) / 2
    f.write("00", zx, 124, 52, gid="z_icon", color=S.RED)
    f.draw(S.line((zx - 12, 190), (zx + tw("00", 52) + 12, 124), role="detail", color=S.RED), gid="z_strike")
    f.write("no zero bytes", 1050, 220, 34, gid="ch1", align="center")
    f.at(4, "address")
    f.draw(S.magnifier(1050, 372, 120), gid="mag")
    f.write("find its data", 1050, 470, 34, gid="ch2", align="center")

    # ---- 2. system calls on arm64
    f.scene()
    f.at(5)
    f.draw(S.box(40, 70, 560, 500), gid="pbox")
    f.write("program", 66, 90, 32, gid="pbox_l")
    f.at(5, "itself")
    f.draw(S.box(880, 120, 360, 380), gid="kbox")
    f.write("kernel", 1060, 168, 36, gid="kbox_l", align="center")
    f.draw(S.gear(1060, 360, 80), gid="gear")
    f.at(6, "system")
    f.draw(S.arrow((620, 320), (860, 320)), gid="sys")
    f.write("system call", 740, 256, 30, gid="sys_l", color=S.GRAY, align="center")
    ry0, rh = 150, 98
    f.at(7)
    f.draw(S.table(90, ry0, cols=(130,), row_h=rh, rows=4), gid="regs")
    f.at(7, "number")
    f.write("x8", 128, ry0 + 30, 36, gid="r_x8")
    f.write("call number", 262, ry0 + 32, 32, gid="r_x8v")
    f.at(8)
    for i, r in enumerate(("x0", "x1", "x2")):
        f.write(r, 128, ry0 + rh * (i + 1) + 30, 36, gid=f"r_{r}")
    f.at(8, "arguments")
    f.draw(S.vbrace(236, ry0 + rh + 4, ry0 + 4 * rh - 4, depth=18), gid="r_brace")
    f.write("arguments", 276, ry0 + int(2.5 * rh) - 16, 32, gid="r_args")
    f.at(9, "switches")
    f.write("svc", 740, 342, 34, gid="svc", align="center")

    # ---- 3. execve's arguments
    f.scene()
    f.at(10)
    f.write("execve(path, argv, envp)", 50, 36, 36, gid="ex")
    regs = {"x0": 150, "x1": 270, "x2": 390, "x8": 510}
    f.at(10, "number")
    f.write("x8", 46, regs["x8"], 34, gid="x8")
    f.draw(S.box(110, regs["x8"] - 16, 150, 66), gid="x8b")
    f.write("221", 185, regs["x8"], 34, gid="x8v", align="center")
    f.at(11, "arguments")
    for r in ("x0", "x1", "x2"):
        f.write(r, 46, regs[r], 34, gid=r)
        f.draw(S.box(110, regs[r] - 16, 150, 66), gid=r + "b")
    f.at(12, "points")
    f.draw(S.table(880, 128, cols=(200, 64), row_h=66, rows=1), gid="s1")
    f.write("/bin/ls", 902, 144, 34, gid="s1t")
    f.draw(S.dot(185, 167, 5) + S.arrow((194, 167), (866, 161)), gid="p0")
    f.at(12, "byte")
    f.write("0", 1112, 144, 34, gid="s1z", color=S.RED, align="center")
    f.at(13, "points")
    f.draw(S.stack(600, 220, w=150, cell_h=72, n=3), gid="argv")
    f.write("argv", 675, 446, 32, gid="argv_l", align="center")
    f.draw(S.dot(185, 287, 5) + S.arrow((194, 287), (588, 258)), gid="p1")
    f.at(13, "pointers")
    f.draw(S.dot(675, 256, 5) + S.arrow((683, 254), (868, 186), bend=0.1), gid="a0")
    f.draw(S.table(880, 440, cols=(110, 64), row_h=66, rows=1), gid="s2")
    f.write("-l", 906, 456, 34, gid="s2t")
    f.write("0", 1022, 456, 34, gid="s2z", color=S.RED, align="center")
    f.draw(S.dot(675, 328, 5) + S.arrow((683, 330), (868, 470), bend=-0.1), gid="a1")
    f.at(14, "null")
    f.write("0", 675, 380, 34, gid="a2", color=S.RED, align="center")
    f.at(15, "holds")
    f.write("0", 185, regs["x2"], 34, gid="x2v", align="center")
    f.at(15, "empty")
    f.write("empty", 280, regs["x2"] + 4, 28, gid="x2n", color=S.GRAY)

    # ---- 4. zero bytes stop the copy
    f.scene()
    cw, x0 = 130, 300
    f.at(16)
    f.draw(S.table(x0, 90, cols=(cw,) * 6, row_h=80, rows=1), gid="src")
    f.write("shellcode", x0 - 24, 114, 32, gid="src_l", color=S.GRAY, align="right")
    for i, b in enumerate(("01", "aa", "a3", "00", "80", "d2")):
        f.write(b, x0 + cw * i + cw / 2, 112, 36, gid=f"b{i}", align="center")
    f.draw(S.table(x0, 290, cols=(cw,) * 6, row_h=80, rows=1), gid="dst")
    f.write("buffer", x0 - 24, 314, 32, gid="dst_l", color=S.GRAY, align="right")
    f.at(17, "copy")
    f.drag([f"b{i}" for i in range(3)], by=(0, 200), dur=1.2)
    f.draw(S.circle(x0 + cw * 3.5, 130, 54, 42), gid="z_ring")
    f.write("the copy stops", x0 + cw * 3 + 20, 200, 32, gid="stop", color=S.RED)
    ex = [416, 480, 544]
    f.at(18, "end")
    f.write("/bin/ls", 110, ex[0], 34, gid="e1")
    f.write("00", 480, ex[0], 34, gid="e1z", color=S.RED)
    f.at(19, "16")
    f.write("16", 110, ex[1], 34, gid="e2")
    f.write("10", 480, ex[1], 34, gid="e2a")
    f.write("00 00 00 00 00 00 00", 480 + tw("10 ", 34), ex[1], 34, gid="e2z", color=S.RED)
    f.at(20, "instructions")
    f.write("mov x3, #5", 110, ex[2], 34, gid="e3")
    f.write("a3", 480, ex[2], 34, gid="e3a")
    f.write("00", 480 + tw("a3 ", 34), ex[2], 34, gid="e3z", color=S.RED)
    f.write("80 d2", 480 + tw("a3 00 ", 34), ex[2], 34, gid="e3b")

    # ---- 5. finding its own data: after a bl, or on the stack
    f.scene()
    f.at(21)
    f.card("shellcode", 60, 40, 34, gid="sc5")
    f.at(21, "address")
    f.write("at address ?", 60 + tw("shellcode", 34) + 56, 44, 34, gid="where", color=S.RED)
    f.at(22, "works")
    wx = 60 + tw("shellcode", 34) + 56 + tw("at address ?", 34) + 70
    f.draw(S.magnifier(wx, 70, 90), gid="mag5")
    f.write("work it out at run time", 60, 124, 30, gid="runtime", color=S.GRAY)
    f.at(23)
    f.write("code", 60, 212, 26, gid="code_l", color=S.GRAY)
    f.draw(S.table(60, 250, cols=(200, 250), row_h=80, rows=1), gid="strip")
    f.at(23, "data")
    f.write("bl one", 80, 272, 34, gid="bl")
    f.write("/bin/sh", 284, 272, 34, gid="data1")
    f.at(24, "address")
    f.draw(S.box(185, 440, 150, 72), gid="x30b")
    f.write("x30", 260, 458, 34, gid="x30", align="center")
    f.draw(S.arrow((260, 428), (260, 342)), gid="x30a")
    f.at(25)
    f.draw(S.stack(800, 190, w=300, cell_h=84, n=3), gid="stk")
    f.write("/bin/sh", 1040, 112, 34, gid="data2")
    f.at(25, "push")
    f.drag(["data2"], to=(950, 400), dur=1.2)
    f.write("sp", 680, 382, 34, gid="sp")
    f.draw(S.arrow((740, 400), (788, 400)), gid="spa")
    f.at(26, "both")
    f.draw(S.check(570, 290, 56), gid="ok1")
    f.draw(S.check(1160, 400, 56), gid="ok2")
    f.at(26, "zeros")
    f.write("no zero bytes", 640, 530, 36, gid="nz", align="center")
