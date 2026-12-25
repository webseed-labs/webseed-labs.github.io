"""Environment Variable and Set-UID: the environment and export, fork and execve and system,
real and effective user IDs, PATH and LD_PRELOAD choosing code, giving up privileges.

Source: labs/environment-variable-setuid/learn.md (concepts) and lab.json goals (what the lab asks).
learn.md leaves the lab's questions open (what fork, execve and system do with the environment,
whether variables reach a Set-UID program), so the film does not answer them.
"""
TITLE = "Environment Variable and Set-UID Program Lab"
POSTER = 4          # PATH and LD_PRELOAD choosing the code a program runs

LINES = [
    "In this lab you study environment variables,",                                      # 0
    "and how they affect Set-UID programs.",                                             # 1
    "Every process has an environment: a list of strings,",                              # 1
    "each a name, an equals sign and a value.",                                          # 2
    "HOME names your home folder.",                                                      # 3
    "In Bash, export puts a variable in the environment.",                               # 4
    "A program that trusts a variable",                                                  # 5
    "lets whoever sets it steer the program.",                                           # 6
    "A shell runs a program in two steps:",                                              # 7
    "fork makes a child process, a copy of the shell,",                                  # 8
    ("then execve replaces the child's program with the new one:",
     "then exec V E replaces the child's program with the new one:"),                    # 9
    "the same process, with new code and data.",                                         # 10
    "system starts a shell to run a command string.",                                    # 11
    "Each process has a real user ID, the user who started it,",                         # 12
    "and an effective ID, which decides what it may do.",                                # 13
    ("A Set-UID program's effective ID is its owner's.",
     "A set U I D program's effective ID is its owner's."),                              # 14
    ("passwd is owned by root,", "pass W D is owned by root,"),                          # 15
    ("so it can write /etc/shadow for you.", "so it can write slash etc slash shadow for you."),  # 16
    "Yet users can still affect it.",                                                    # 17
    "For a name with no slash, the shell tries each PATH folder",                        # 18
    "and runs the first match.",                                                         # 19
    "At start-up, the dynamic linker loads shared libraries.",                           # 20
    ("A library in LD PRELOAD can replace C library functions.",
     "A library in L D preload can replace C library functions."),                       # 21
    "Whoever could set these for a privileged program",                                  # 22
    "could make it run their own code.",                                                 # 23
    "A careful program gives up privileges it no longer needs.",                         # 24
    ("In this lab you test PATH, LD PRELOAD and system,",
     "In this lab you test PATH, L D preload and system,"),                              # 25
    "and exploit a program that leaks its privileges.",                                  # 26
]


def film(f, S):
    tw = f.tw
    # ---- 1. the environment; export; a trusted variable steers a program
    f.scene()
    f.at(0)
    f.title(size=32)
    f.at(2)
    f.draw(S.box(290, 112, 600, 400), gid="env")
    f.at(2, "environment")
    f.write("environment", 590, 134, 30, gid="env_l", color=S.GRAY, align="center")
    H = 40
    hx = 590 - tw("HOME=/home/seed", H) / 2
    f.at(3, "name")
    f.write("HOME", hx, 230, H, gid="home")
    f.at(3, "equals")
    f.write("=", hx + tw("HOME", H), 230, H, gid="home_eq", color=S.RED)
    f.at(3, "value")
    f.write("/home/seed", hx + tw("HOME=", H), 230, H, gid="home_v")
    f.at(4)
    f.write("home folder", hx + tw("HOME=", H) + tw("/home/seed", H) / 2, 294, 28, gid="home_l", color=S.GRAY, align="center")
    f.at(5)
    var = f.card("MYVAR=1", 36, 300, 36, gid="var")
    f.at(5, "export")
    f.write("export", 36, 232, 32, gid="exp", color=S.GRAY)
    f.at(5, "puts")
    f.drag(var, to=(590, 420), dur=1.2)
    f.at(6)
    f.draw(S.gear(1110, 312, 92), gid="prog")
    f.at(7)
    f.write("program", 1110, 456, 34, gid="prog_l", align="center")
    f.draw(S.arrow((906, 312), (978, 312)), gid="reads")
    f.at(7, "steer")
    f.draw(S.circle(1110, 312, 120), gid="steer")

    # ---- 2. fork, execve, system
    f.scene()
    cxs = [170, 620, 1070]
    f.at(8)
    f.draw(S.box(cxs[0] - 130, 90, 260, 150), gid="p1")
    f.write("shell", cxs[0], 146, 40, gid="p1_t", align="center")
    f.write("parent", cxs[0], 262, 30, gid="p1_l", color=S.GRAY, align="center")
    f.at(9)
    f.draw(S.arrow((314, 165), (466, 165)), gid="a_fork")
    f.write("fork", 390, 104, 34, gid="fork", align="center")
    f.at(9, "child")
    f.draw(S.box(cxs[1] - 130, 90, 260, 150), gid="p2")
    f.write("shell", cxs[1], 146, 40, gid="p2_t", align="center")
    f.write("child", cxs[1], 262, 30, gid="p2_l", color=S.GRAY, align="center")
    f.at(10, "replaces")
    f.draw(S.arrow((764, 165), (916, 165)), gid="a_exec")
    f.write("execve", 840, 104, 34, gid="exec", align="center")
    f.draw(S.box(cxs[2] - 130, 90, 260, 150), gid="p3")
    f.write("date", cxs[2], 146, 40, gid="p3_t", align="center")
    f.at(11)
    f.write("same process,", cxs[2], 262, 28, gid="p3_l", color=S.GRAY, align="center")
    f.write("new code and data", cxs[2], 302, 28, gid="p3_l2", color=S.GRAY, align="center")
    f.at(12)
    code = 'system("date");'
    f.write(code, 40, 432, 40, gid="sys")
    x1 = 40 + tw(code, 40) + 20
    f.at(12, "shell")
    f.draw(S.arrow((x1, 454), (x1 + 100, 454)), gid="a_sys")
    sh = "/bin/sh -c date"
    bx = x1 + 120
    f.draw(S.box(bx, 392, tw(sh, 38) + 48, 120), gid="sh_box")
    f.write(sh, bx + 24, 434, 38, gid="sh_t")
    f.write("a shell", bx + (tw(sh, 38) + 48) / 2, 530, 30, gid="sh_l", color=S.GRAY, align="center")

    # ---- 3. real and effective user IDs; Set-UID; passwd
    f.scene()
    f.at(13)
    f.draw(S.person(130, 536, 250, face="happy"), gid="you")
    f.write("you", 130, 550, 32, gid="you_l", align="center")
    f.at(13, "real")
    f.draw(S.box(310, 170, 480, 300), gid="proc")
    f.draw(S.arrow((196, 352), (296, 300), bend=-0.15), gid="runs")
    f.write("real ID", 340, 270, 32, gid="real", color=S.GRAY)
    f.write("you", 650, 268, 34, gid="real_v")
    f.at(14, "effective")
    f.write("effective ID", 340, 370, 32, gid="eff", color=S.GRAY)
    f.at(15)
    L = 36
    a, b, c = "-rw", "s", "r-xr-x  root  passwd"
    f.write(a, 60, 50, L, gid="ls_a")
    f.write(b, 60 + tw(a, L), 50, L, gid="ls_s", color=S.RED)
    f.write(c, 60 + tw(a + b, L), 50, L, gid="ls_c")
    f.at(15, "owner's")
    f.write("root", 650, 368, 34, gid="eff_v", color=S.RED)
    f.at(16)
    f.write("passwd", 550, 192, 36, gid="proc_t", align="center")
    f.at(16, "root")
    r0 = 60 + tw(a + b + "r-xr-x  ", L)
    f.draw(S.underline(r0, r0 + tw("root", L) + 2, 96), gid="ls_u")
    f.at(17, "write")
    f.draw(S.arrow((806, 320), (952, 320)), gid="a_w")
    f.write("write", 879, 274, 30, gid="w_l", color=S.GRAY, align="center")
    f.draw(S.document(1070, 316, 140, 180), gid="shadow")
    f.write("/etc/shadow", 1070, 428, 34, gid="shadow_l", align="center")
    f.at(18, "affect")
    f.draw(S.arrow((200, 482), (440, 482), bend=0.25, color=S.RED), gid="aff")
    f.write("affects", 330, 528, 32, gid="aff_l", color=S.RED, align="center")

    # ---- 4. variables that choose code: PATH, LD_PRELOAD
    f.scene()
    f.at(19)
    f.write("ls", 60, 120, 48, gid="cmd")
    f.at(19, "tries")
    m1 = "~/bin/ls"
    f.card(m1, 300, 70, 36, gid="m1", box_color=S.RED)
    f.draw(S.arrow((126, 136), (284, 92), bend=0.1), gid="t1")
    f.card("/bin/ls", 300, 190, 36, gid="m2")
    f.draw(S.arrow((126, 162), (284, 212), bend=-0.1), gid="t2")
    f.at(20, "first")
    ckx = 300 + tw(m1, 36) + 56
    f.draw(S.check(ckx, 90, 50), gid="ok")
    f.write("runs", ckx + 42, 72, 32, gid="ok_l", color=S.GRAY)
    f.at(21)
    f.draw(S.box(40, 360, 300, 140), gid="pg")
    f.write("program", 190, 410, 38, gid="pg_t", align="center")
    f.at(21, "shared")
    f.card("libc   f()", 520, 484, 34, gid="libc")
    f.draw(S.arrow((504, 504), (356, 466), bend=0.1), gid="l1")
    f.at(22)
    f.card("mylib  f()", 520, 368, 34, gid="pre", box_color=S.RED)
    f.at(22, "preload")
    f.write("LD_PRELOAD", 520, 302, 32, gid="pre_l", color=S.RED)
    f.draw(S.arrow((504, 388), (356, 404), bend=-0.1, color=S.RED), gid="l2")
    f.at(22, "replace")
    fx0 = 520 + tw("libc   ", 34)
    f.draw(S.line((fx0 - 4, 522), (fx0 + tw("f()", 34) + 4, 488), color=S.RED), gid="strike")
    f.at(23)
    f.draw(S.person(1130, 596, 220, pose="point_l", face="sly", hat="beanie"), gid="att2")
    f.write("attacker", 1130, 322, 32, gid="att2_l", color=S.RED, align="center")
    f.at(23, "set")
    f.draw(S.arrow((1040, 310), (300 + tw(m1, 36) / 2, 52), bend=0.32, color=S.RED), gid="set1")
    f.draw(S.arrow((1040, 440), (520 + tw("LD_PRELOAD", 32) + 16, 322), color=S.RED), gid="set2")
    f.at(24, "run")
    f.write("their code", 190, 518, 32, gid="pg_l", color=S.RED, align="center")

    # ---- 5. giving up privileges; this lab
    f.scene()
    f.at(25)
    f.draw(S.shield(170, 330, 190), gid="shield")
    f.write("setuid(n)", 300, 260, 40, gid="setuid")
    f.at(25, "gives")
    f.write("root", 300, 350, 36, gid="r0", color=S.RED)
    ax = 300 + tw("root", 36) + 18
    f.draw(S.arrow((ax, 370), (ax + 110, 370)), gid="r_a")
    f.write("you", ax + 128, 350, 36, gid="r1")
    f.at(26)
    f.write("This lab", 720, 56, 34, gid="lab_title")
    f.draw(S.underline(716, 720 + tw("This lab", 34) + 8, 100, color=S.GRAY), gid="lab_line")
    ty = [156, 266, 376, 486]
    f.at(26, "PATH")
    f.draw(S.magnifier(760, ty[0] + 18, 62), gid="t_1i")
    f.write("PATH", 830, ty[0], 32, gid="t_1")
    f.at(26, "preload")
    f.draw(S.document(760, ty[1] + 18, 52, 66), gid="t_2i")
    f.write("LD_PRELOAD", 830, ty[1], 32, gid="t_2")
    f.at(26, "system")
    f.draw(S.window(760, ty[2] + 18, 76, 58, kind="plain"), gid="t_3i")
    f.write("system vs execve", 830, ty[2], 32, gid="t_3")
    f.at(27, "leaks")
    f.draw(S.lock(760, ty[3] + 14, 54, open=True, color=S.RED), gid="t_4i")
    f.write("a privilege leak", 830, ty[3], 32, gid="t_4", color=S.RED)
