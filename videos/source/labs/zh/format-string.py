"""Format String, in Chinese: the English storyboard's layout (../format-string.py), Chinese words.

Source: labs/format-string/learn.md (concepts) and tasks/ (what the lab asks).
"""
TITLE = "格式化字符串攻击实验"
POSTER = 3          # input as the format: %x, %s and %n reach the stack and memory

LINES = [
    "在这个实验里，你要利用一个格式化字符串漏洞。",                                # 0
    ("printf 是可变参数函数：它能接收任意数量的参数。",
     "print F 是可变参数函数：它能接收任意数量的参数。"),                          # 1
    "格式化字符串说明要取几个参数，以及它们的类型。",                              # 2
    ("每个转换说明符都以 % 开头，使用下一个参数：",
     "每个转换说明符都以百分号开头，使用下一个参数："),                            # 3
    ("%d 打印整数，%x 按十六进制打印。", "百分号 d 打印整数，百分号 x 按十六进制打印。"),   # 4
    ("%s 打印某个地址上的字节。", "百分号 s 打印某个地址上的字节。"),             # 5
    ("%n 什么都不打印：它把目前已打印的字符数", "百分号 n 什么都不打印：它把目前已打印的字符数"),   # 6
    "写到一个地址里。",                                                            # 7
    ("在 arm64 上，x0 存放格式化字符串的地址，", "在 ARM 64 上，x 0 存放格式化字符串的地址，"),   # 8
    ("x1 到 x7 存放接下来的七个参数。", "x 1 到 x 7 存放接下来的七个参数。"),      # 9
    ("printf 把 x1 到 x7 复制到自己栈帧的顶部，", "print F 把 x 1 到 x 7 复制到自己栈帧的顶部，"),   # 10
    "先读这些副本，再往上读进调用者的栈帧。",                                      # 11
    "没有任何东西检查格式和参数是否一致，",                                        # 12
    "所以参数太少时，它就打印那里碰巧有的东西。",                                  # 13
    ("漏洞在于把用户的文本当作格式传给 printf。", "漏洞在于把用户的文本当作格式传给 print F。"),   # 14
    ("这时文本里的每个 %，都会去取一个没人传过的参数：",
     "这时文本里的每个百分号，都会去取一个没人传过的参数："),                      # 15
    ("%x 打印栈上的值，", "百分号 x 打印栈上的值，"),                              # 16
    ("%s 和 %n 则把这些值当作地址，", "百分号 s 和百分号 n 则把这些值当作地址，"),  # 17
    "用来读内存，或者写内存。",                                                    # 18
    "如果你的输入就放在栈上，危险就更大了，",                                      # 19
    ("因为 printf 的参数指针能够到它。", "因为 print F 的参数指针能够到它。"),      # 20
    "防御：使用程序员自己写的格式化字符串，",                                      # 21
    "编译器检查，以及加固的打印函数。",                                            # 22
    "ASLR 和不可执行的栈也有帮助。",                                               # 23
    "在这个实验里，你要让服务器崩溃，读取并修改它的内存，",                        # 24
    "注入代码拿到 root shell，最后修复这个程序。",                                 # 25
]


def film(f, S):
    tw = f.tw
    # ---- 1. printf is variadic; the format string and its specifiers
    f.scene()
    f.at(0)
    f.title()
    code = 'printf("%d %x", 42, 255);'
    C = 40
    cx, cy = 640 - tw(code, C) / 2, 168
    f.at(1)
    f.write(code, cx, cy, C, gid="code1")
    fx0, fx1 = cx + tw('printf(', C), cx + tw('printf("%d %x"', C)
    f.at(2, "格式")
    f.draw(S.underline(fx0, fx1, cy + 52, color=S.GRAY), gid="fmt_line")
    f.write("格式化字符串", fx0 - 10, cy - 50, 26, gid="fmt_l", color=S.GRAY, align="right")
    f.at(3, "说明符")
    d0 = cx + tw('printf("', C) + tw("%d", C) / 2
    x0 = cx + tw('printf("%d ', C) + tw("%x", C) / 2
    a42 = cx + tw('printf("%d %x", ', C) + tw("42", C) / 2
    a255 = cx + tw('printf("%d %x", 42, ', C) + tw("255", C) / 2
    f.draw(S.arrow((d0, cy - 16), (a42, cy - 16), bend=-0.4), gid="arg1")
    f.draw(S.arrow((x0, cy + 70), (a255, cy + 70), bend=0.4), gid="arg2")
    f.draw(S.window(1000, 452, 460, 240, kind="terminal"), gid="term")
    rows = [300, 370, 440, 510]
    f.at(4, "整数")
    f.write("%d", 70, rows[0], 36, gid="sd")
    f.write("整数", 170, rows[0] + 2, 32, gid="sd_l")
    f.write("42", 820, 440, 44, gid="out1")
    f.at(4, "十六进制")
    f.write("%x", 70, rows[1], 36, gid="sx")
    f.write("十六进制", 170, rows[1] + 2, 32, gid="sx_l")
    f.write("ff", 820 + tw("42 ", 44), 440, 44, gid="out2")
    f.at(5, "字节")
    f.write("%s", 70, rows[2], 36, gid="ss")
    f.write("地址上的字节", 170, rows[2] + 2, 32, gid="ss_l")
    f.at(6)
    f.write("%n", 70, rows[3], 36, gid="sn", color=S.RED)
    f.at(6, "目前")
    f.write("写入已打印的字符数", 170, rows[3] + 2, 32, gid="sn_l", color=S.RED)
    f.at(7)
    f.write("到一个地址", 170, rows[3] + 46, 32, gid="sn_l2", color=S.RED)

    # ---- 2. where printf finds its arguments on arm64
    f.scene()
    f.at(8)
    f.draw(S.table(60, 64, cols=(96, 520), row_h=80, rows=1), gid="x0_box")
    f.write("x0", 80, 86, 36, gid="x0")
    f.at(8, "格式")
    f.write("格式化字符串的地址", 176, 90, 30, gid="x0_l", color=S.GRAY)
    f.at(9)
    args = f.card("x1 ... x7", 60, 200, 36, gid="args")
    f.at(9, "接下来")
    f.draw(S.box(710, 56, 290, 524) + S.line((712, 290), (998, 290.5)), gid="col")
    f.write("调用者", 855, 150, 32, gid="cf", align="center")
    f.write("printf", 855, 500, 32, gid="pf", align="center")
    f.at(10, "复制")
    f.drag(args, to=(855, 350), dur=1.2)
    f.at(11, "读")
    f.draw(S.arrow((1034, 530), (1034, 84), color=S.RED), gid="ptr")
    f.write("参数", 1054, 210, 30, gid="ptr1", color=S.RED)
    f.write("指针", 1054, 254, 30, gid="ptr2", color=S.RED)
    f.at(12)
    f.write('printf("%x %x %x", a);', 60, 350, 36, gid="code2")
    f.at(12, "参数")
    f.write("5", 80, 440, 40, gid="o1")
    f.write("7f3a  20c1", 80 + tw("5  ", 40), 440, 40, gid="o2", color=S.RED)
    f.at(13, "太")
    f.write("那里碰巧有的值", 80, 520, 30, gid="o_l", color=S.GRAY)

    # ---- 3. the user's text as the format string
    f.scene()
    f.at(14)
    f.write("printf(input);", 60, 40, 36, gid="code3")
    f.at(14, "文本")
    inp = f.card("%x %s %n", 60 + tw("printf(input);", 36) + 44, 44, 34, gid="inp", box_color=S.RED)
    f.at(15)
    ry = [184, 324, 464]
    f.write("%x", 70, ry[0], 36, gid="r_x")
    f.write("%s", 70, ry[1], 36, gid="r_s")
    f.write("%n", 70, ry[2], 36, gid="r_n", color=S.RED)
    f.draw(S.arrow((146, ry[0] + 20), (226, ry[0] + 20)), gid="ax")
    f.draw(S.arrow((146, ry[1] + 20), (226, ry[1] + 20)), gid="as")
    f.draw(S.arrow((146, ry[2] + 20), (226, ry[2] + 20), color=S.RED), gid="an")
    f.at(15, "没")
    f.draw(S.box(780, 120, 300, 460) + S.line((782, 370), (1078, 370.5)), gid="col3")
    f.write("调用者", 1100, 230, 30, gid="c3", color=S.GRAY)
    f.write("printf", 1100, 460, 30, gid="p3", color=S.GRAY)
    f.at(16, "栈")
    f.write("7f3a", 244, ry[0] + 1, 36, gid="v_x")
    f.write("栈上的值", 262 + tw("7f3a", 36), ry[0] + 6, 26, gid="v_xl", color=S.GRAY)
    f.at(17, "s")
    f.draw(S.box(244, ry[1] - 20, 200, 80), gid="b_s")
    f.write("秘密", 344, ry[1] + 2, 32, gid="v_s", align="center")
    f.at(17, "n")
    f.draw(S.box(244, ry[2] - 20, 200, 80, color=S.RED), gid="b_n")
    f.write("目标", 344, ry[2] + 2, 32, gid="v_n", align="center")
    f.at(18, "读")
    f.write("读", 466, ry[1] + 4, 32, gid="w_r", color=S.GRAY)
    f.at(18, "写")
    f.write("写", 466, ry[2] + 4, 32, gid="w_w", color=S.RED)
    f.at(19)
    f.draw(S.box(810, 170, 240, 100), gid="buf3")
    f.at(19, "放")
    f.drag(inp, to=(930, 220), dur=1.2)
    f.at(20, "指针")
    f.draw(S.arrow((744, 510), (750, 232), bend=-0.2, color=S.RED), gid="ptr3")

    # ---- 4. defences, and this lab: an icon per item
    f.scene()
    f.at(21)
    f.write("防御", 60, 46, 34, gid="def_title")
    f.draw(S.underline(56, 60 + tw("防御", 34) + 8, 92, color=S.GRAY), gid="def_line")
    dy = [136, 230, 324, 418, 512]
    f.at(21, "程序员")
    f.draw(S.document(104, dy[0] + 18, 52, 66), gid="d1i")
    f.write("固定的格式", 170, dy[0], 32, gid="d1")
    f.at(21, "格式")
    f.draw(S.gear(104, dy[1] + 18, 30), gid="d2i")
    f.write("编译器检查", 170, dy[1], 32, gid="d2")
    f.at(22, "加固")
    f.draw(S.shield(104, dy[2] + 18, 56), gid="d3i")
    f.write("加固的打印", 170, dy[2], 32, gid="d3")
    f.at(23)
    f.draw(S.dice(104, dy[3] + 18, 54), gid="d4i")
    f.write("ASLR", 170, dy[3], 32, gid="d4")
    f.at(23, "不可")
    f.draw(S.stack(80, dy[4] - 10, w=48, cell_h=19, n=3) + S.cross(104, dy[4] + 18, 40), gid="d5i")
    f.write("不可执行栈", 170, dy[4], 32, gid="d5")
    f.at(24)
    f.write("本实验", 676, 46, 34, gid="lab_title")
    f.draw(S.underline(672, 676 + tw("本实验", 34) + 8, 92, color=S.GRAY), gid="lab_line")
    f.at(24, "崩溃")
    f.draw(S.warning(716, dy[0] + 16, 60), gid="t1i")
    f.write("让它崩溃", 780, dy[0], 32, gid="t1")
    f.at(24, "读取")
    f.draw(S.magnifier(716, dy[1] + 18, 62), gid="t2i")
    f.write("读取、修改内存", 780, dy[1], 32, gid="t2")
    f.at(25)
    f.write("#", 716, dy[2] - 4, 44, gid="t3i", color=S.RED, align="center")
    f.write("注入代码", 780, dy[2], 32, gid="t3")
    f.at(25, "修复")
    f.draw(S.check(716, dy[3] + 18, 50), gid="t4i")
    f.write("修复它", 780, dy[3], 32, gid="t4")
