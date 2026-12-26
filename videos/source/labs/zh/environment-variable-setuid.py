"""Environment Variable and Set-UID, in Chinese: the English storyboard's layout
(../environment-variable-setuid.py), Chinese words.

Source: labs/environment-variable-setuid/learn.md (concepts) and lab.json goals (what the lab asks).
As in English, the film leaves the lab's questions open.
"""
TITLE = "环境变量与 Set-UID 程序实验"
POSTER = 4          # PATH and LD_PRELOAD choosing the code a program runs

LINES = [
    "在这个实验里，你要研究环境变量，",                                             # 0
    ("以及它们怎样影响 Set-UID 程序。", "以及它们怎样影响 set U I D 程序。"),       # 1
    "每个进程都有一个环境：一串字符串，",                                           # 2
    "每个字符串由名字、等号和值组成。",                                             # 3
    "HOME 指明你的主目录。",                                                        # 4
    "在 Bash 里，export 会把一个变量放进环境。",                                    # 5
    "一个程序如果信任某个变量，",                                                   # 6
    "谁能设置这个变量，谁就能操纵这个程序。",                                       # 7
    "shell 分两步运行一个程序：",                                                   # 8
    "fork 创建一个子进程，也就是 shell 的副本，",                                   # 9
    ("然后 execve 把子进程的程序换成新的程序：", "然后 exec V E 把子进程的程序换成新的程序："),   # 10
    "还是同一个进程，但代码和数据都是新的。",                                       # 11
    "system 会启动一个 shell 来运行命令字符串。",                                   # 12
    "每个进程都有一个真实用户 ID，也就是启动它的用户，",                            # 13
    "还有一个有效 ID，决定它能做什么。",                                            # 14
    ("Set-UID 程序的有效 ID 是它属主的 ID。", "set U I D 程序的有效 ID 是它属主的 ID。"),   # 15
    ("passwd 的属主是 root，", "pass W D 的属主是 root，"),                         # 16
    ("所以它能替你写 /etc/shadow。", "所以它能替你写斜杠 etc 斜杠 shadow。"),        # 17
    "但用户仍然能影响它。",                                                         # 18
    "对不含斜杠的名字，shell 会依次尝试 PATH 里的每个目录，",                       # 19
    "并运行第一个匹配的程序。",                                                     # 20
    "程序启动时，动态链接器会加载共享库。",                                         # 21
    ("LD PRELOAD 里的库可以替换 C 库函数。", "L D preload 里的库可以替换 C 库函数。"),   # 22
    "谁要是能为特权程序设置这些变量，",                                             # 23
    "就能让它运行自己的代码。",                                                     # 24
    "谨慎的程序会放弃不再需要的权限。",                                             # 25
    ("在这个实验里，你要测试 PATH、LD PRELOAD 和 system，",
     "在这个实验里，你要测试 PATH、L D preload 和 system，"),                       # 26
    "并利用一个泄露权限的程序。",                                                   # 27
]


def film(f, S):
    tw = f.tw
    # ---- 1. the environment; export; a trusted variable steers a program
    f.scene()
    f.at(0)
    f.title()
    f.at(2)
    f.draw(S.box(290, 112, 600, 400), gid="env")
    f.at(2, "环境")
    f.write("环境", 590, 134, 30, gid="env_l", color=S.GRAY, align="center")
    H = 40
    hx = 590 - tw("HOME=/home/seed", H) / 2
    f.at(3, "名字")
    f.write("HOME", hx, 230, H, gid="home")
    f.at(3, "等号")
    f.write("=", hx + tw("HOME", H), 230, H, gid="home_eq", color=S.RED)
    f.at(3, "值")
    f.write("/home/seed", hx + tw("HOME=", H), 230, H, gid="home_v")
    f.at(4)
    f.write("主目录", hx + tw("HOME=", H) + tw("/home/seed", H) / 2, 294, 28, gid="home_l", color=S.GRAY, align="center")
    f.at(5)
    var = f.card("MYVAR=1", 36, 300, 36, gid="var")
    f.at(5, "export")
    f.write("export", 36, 232, 32, gid="exp", color=S.GRAY)
    f.at(5, "放进")
    f.drag(var, to=(590, 420), dur=1.2)
    f.at(6)
    f.draw(S.gear(1110, 312, 92), gid="prog")
    f.at(7)
    f.write("程序", 1110, 456, 34, gid="prog_l", align="center")
    f.draw(S.arrow((906, 312), (978, 312)), gid="reads")
    f.at(7, "操纵")
    f.draw(S.circle(1110, 312, 120), gid="steer")

    # ---- 2. fork, execve, system
    f.scene()
    cxs = [170, 620, 1070]
    f.at(8)
    f.draw(S.box(cxs[0] - 130, 90, 260, 150), gid="p1")
    f.write("shell", cxs[0], 146, 40, gid="p1_t", align="center")
    f.write("父进程", cxs[0], 262, 30, gid="p1_l", color=S.GRAY, align="center")
    f.at(9)
    f.draw(S.arrow((314, 165), (466, 165)), gid="a_fork")
    f.write("fork", 390, 104, 34, gid="fork", align="center")
    f.at(9, "子")
    f.draw(S.box(cxs[1] - 130, 90, 260, 150), gid="p2")
    f.write("shell", cxs[1], 146, 40, gid="p2_t", align="center")
    f.write("子进程", cxs[1], 262, 30, gid="p2_l", color=S.GRAY, align="center")
    f.at(10, "换成")
    f.draw(S.arrow((764, 165), (916, 165)), gid="a_exec")
    f.write("execve", 840, 104, 34, gid="exec", align="center")
    f.draw(S.box(cxs[2] - 130, 90, 260, 150), gid="p3")
    f.write("date", cxs[2], 146, 40, gid="p3_t", align="center")
    f.at(11)
    f.write("同一个进程，", cxs[2], 262, 28, gid="p3_l", color=S.GRAY, align="center")
    f.write("新的代码和数据", cxs[2], 302, 28, gid="p3_l2", color=S.GRAY, align="center")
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
    f.write("一个 shell", bx + (tw(sh, 38) + 48) / 2, 530, 30, gid="sh_l", color=S.GRAY, align="center")

    # ---- 3. real and effective user IDs; Set-UID; passwd
    f.scene()
    f.at(13)
    f.draw(S.person(130, 536, 250, face="happy"), gid="you")
    f.write("你", 130, 550, 32, gid="you_l", align="center")
    f.at(13, "真实")
    f.draw(S.box(310, 170, 480, 300), gid="proc")
    f.draw(S.arrow((196, 352), (296, 300), bend=-0.15), gid="runs")
    f.write("真实 ID", 340, 270, 32, gid="real", color=S.GRAY)
    f.write("你", 650, 268, 34, gid="real_v")
    f.at(14, "有效")
    f.write("有效 ID", 340, 370, 32, gid="eff", color=S.GRAY)
    f.at(15)
    L = 36
    a, b, c = "-rw", "s", "r-xr-x  root  passwd"
    f.write(a, 60, 50, L, gid="ls_a")
    f.write(b, 60 + tw(a, L), 50, L, gid="ls_s", color=S.RED)
    f.write(c, 60 + tw(a + b, L), 50, L, gid="ls_c")
    f.at(15, "属主")
    f.write("root", 650, 368, 34, gid="eff_v", color=S.RED)
    f.at(16)
    f.write("passwd", 550, 192, 36, gid="proc_t", align="center")
    f.at(16, "root")
    r0 = 60 + tw(a + b + "r-xr-x  ", L)
    f.draw(S.underline(r0, r0 + tw("root", L) + 2, 96), gid="ls_u")
    f.at(17, "写")
    f.draw(S.arrow((806, 320), (952, 320)), gid="a_w")
    f.write("写", 879, 274, 30, gid="w_l", color=S.GRAY, align="center")
    f.draw(S.document(1070, 316, 140, 180), gid="shadow")
    f.write("/etc/shadow", 1070, 428, 34, gid="shadow_l", align="center")
    f.at(18, "影响")
    f.draw(S.arrow((200, 482), (440, 482), bend=0.25, color=S.RED), gid="aff")
    f.write("影响", 330, 528, 32, gid="aff_l", color=S.RED, align="center")

    # ---- 4. variables that choose code: PATH, LD_PRELOAD
    f.scene()
    f.at(19)
    f.write("ls", 60, 120, 48, gid="cmd")
    f.at(19, "尝试")
    m1 = "~/bin/ls"
    f.card(m1, 300, 70, 36, gid="m1", box_color=S.RED)
    f.draw(S.arrow((126, 136), (284, 92), bend=0.1), gid="t1")
    f.card("/bin/ls", 300, 190, 36, gid="m2")
    f.draw(S.arrow((126, 162), (284, 212), bend=-0.1), gid="t2")
    f.at(20, "第一个")
    ckx = 300 + tw(m1, 36) + 56
    f.draw(S.check(ckx, 90, 50), gid="ok")
    f.write("运行", ckx + 42, 72, 32, gid="ok_l", color=S.GRAY)
    f.at(21)
    f.draw(S.box(40, 360, 300, 140), gid="pg")
    f.write("程序", 190, 410, 38, gid="pg_t", align="center")
    f.at(21, "共享")
    f.card("libc   f()", 520, 484, 34, gid="libc")
    f.draw(S.arrow((504, 504), (356, 466), bend=0.1), gid="l1")
    f.at(22)
    f.write("LD_PRELOAD", 520, 302, 32, gid="pre_l", color=S.RED)
    f.card("mylib  f()", 520, 368, 34, gid="pre", box_color=S.RED)
    f.draw(S.arrow((504, 388), (356, 404), bend=-0.1, color=S.RED), gid="l2")
    f.at(22, "替换")
    fx0 = 520 + tw("libc   ", 34)
    f.draw(S.line((fx0 - 4, 522), (fx0 + tw("f()", 34) + 4, 488), color=S.RED), gid="strike")
    f.at(23)
    f.draw(S.person(1130, 596, 220, pose="point_l", face="sly", hat="beanie"), gid="att2")
    f.write("攻击者", 1130, 322, 32, gid="att2_l", color=S.RED, align="center")
    f.at(23, "设置")
    f.draw(S.arrow((1040, 310), (300 + tw(m1, 36) / 2, 52), bend=0.32, color=S.RED), gid="set1")
    f.draw(S.arrow((1040, 440), (520 + tw("LD_PRELOAD", 32) + 16, 322), color=S.RED), gid="set2")
    f.at(24, "运行")
    f.write("攻击者的代码", 190, 518, 32, gid="pg_l", color=S.RED, align="center")

    # ---- 5. giving up privileges; this lab
    f.scene()
    f.at(25)
    f.draw(S.shield(170, 330, 190), gid="shield")
    f.write("setuid(n)", 300, 260, 40, gid="setuid")
    f.at(25, "放弃")
    f.write("root", 300, 350, 36, gid="r0", color=S.RED)
    ax = 300 + tw("root", 36) + 18
    f.draw(S.arrow((ax, 370), (ax + 110, 370)), gid="r_a")
    f.write("你", ax + 128, 350, 36, gid="r1")
    f.at(26)
    f.write("本实验", 720, 56, 34, gid="lab_title")
    f.draw(S.underline(716, 720 + tw("本实验", 34) + 8, 100, color=S.GRAY), gid="lab_line")
    ty = [156, 266, 376, 486]
    f.at(26, "PATH")
    f.draw(S.magnifier(760, ty[0] + 18, 62), gid="t_1i")
    f.write("PATH", 830, ty[0], 32, gid="t_1")
    f.at(26, "preload")
    f.draw(S.document(760, ty[1] + 18, 52, 66), gid="t_2i")
    f.write("LD_PRELOAD", 830, ty[1], 32, gid="t_2")
    f.at(26, "system")
    f.draw(S.window(760, ty[2] + 18, 76, 58, kind="plain"), gid="t_3i")
    f.write("system 与 execve", 830, ty[2], 32, gid="t_3")
    f.at(27, "程序")
    f.draw(S.lock(760, ty[3] + 14, 54, open=True, color=S.RED), gid="t_4i")
    f.write("权限泄露", 830, ty[3], 32, gid="t_4", color=S.RED)
