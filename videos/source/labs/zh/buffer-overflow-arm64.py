"""Buffer Overflow (arm64), in Chinese: the English storyboard's layout (../buffer-overflow-arm64.py), Chinese words.

Source: labs/buffer-overflow-arm64/learn.md (concepts) and tasks/ (what the lab asks).
"""
TITLE = "缓冲区溢出攻击实验（服务器版，ARM64）"
POSTER = 3          # the overflow: input copied up into the caller's saved x30

LINES = [
    "在这个实验里，你要在 64 位 ARM 上利用缓冲区溢出，",                  # 0
    "从每台服务器拿到 root shell。",                                      # 1
    "程序的内存里有代码、数据、堆和栈。",                                 # 2
    "栈为每个还没返回的调用保存一个栈帧。",                               # 3
    "栈向低地址增长：",                                                   # 4
    "每个新栈帧都在调用者的栈帧下方。",                                   # 5
    "但缓冲区是向上填充的，所以超出末尾的字节",                           # 6
    "会落到更高的地方，靠近调用者的栈帧。",                               # 7
    ("在 arm64 上，调用指令是 bl，", "在 ARM 64 上，调用指令是 B L，"),     # 8
    ("它把返回地址放进寄存器 x30，", "它把返回地址放进寄存器 x 30，"),     # 9
    "ret 再跳回那里。",                                                   # 10
    ("调用其他函数的函数，必须先保存 x30，", "调用其他函数的函数，必须先保存 x 30，"),   # 11
    ("还要和帧指针 x29 成对保存：", "还要和帧指针 x 29 成对保存："),       # 12
    "这就是帧记录，位于局部变量的下方。",                                 # 13
    "函数栈帧的上方，是调用者的栈帧。",                                   # 14
    "C 语言不检查数组边界：",                                             # 15
    ("strcpy 会一直复制到第一个零字节，不管大小。",
     "string copy 会一直复制到第一个零字节，不管大小。"),                 # 16
    "函数自己的帧记录够不着，",                                           # 17
    ("但足够长的输入，会覆盖调用者保存的 x30。", "但足够长的输入，会覆盖调用者保存的 x 30。"),   # 18
    "调用者返回时，ret 就跳到这个地址。",                                 # 19
    "让它指向你输入里的 shellcode：",                                     # 20
    "也就是一段启动 shell 的机器码。",                                    # 21
    "它以服务器的权限运行：得到 root shell。",                            # 22
    ("对 strcpy 来说，它不能含有零字节。", "对 string copy 来说，它不能含有零字节。"),   # 23
    "有三种防御会增加难度：地址随机化，",                                 # 24
    "栈金丝雀，还有不可执行的栈。",                                       # 25
    "在这个实验里，你要攻击四台服务器，一台比一台难，",                   # 26
    "然后打开防御措施，看看每一种起什么作用。",                           # 27
]


def rows(S, x, w, ys, role="object"):
    """A column of memory cells from x to x+w, with borders at the y values (top to bottom)."""
    shape = S.box(x, ys[0], w, ys[-1] - ys[0], role=role)
    for y in ys[1:-1]:
        shape = shape + S.line((x + 2, y), (x + w - 2, y + 0.5), role="detail")
    return shape


def canary(S, x, y, s=60, color=None):
    """A small bird sitting on (x, y): body, head, beak, wing, legs."""
    c = color or S.RED
    body = S.P(S.smooth([(x + 0.30 * s, y - 0.42 * s), (x + 0.05 * s, y - 0.20 * s), (x - 0.30 * s, y - 0.18 * s),
                         (x - 0.52 * s, y - 0.32 * s), (x - 0.30 * s, y - 0.48 * s), (x + 0.02 * s, y - 0.56 * s),
                         (x + 0.22 * s, y - 0.62 * s)], 5), "object", c)
    head = S.P(S.circle_path(x + 0.30 * s, y - 0.70 * s, 0.16 * s, 0.15 * s, start=120, sweep=330), "object", c)
    beak = S.P([(x + 0.45 * s, y - 0.74 * s), (x + 0.60 * s, y - 0.68 * s), (x + 0.45 * s, y - 0.63 * s)], "detail", c)
    eye = S.P(S.circle_path(x + 0.33 * s, y - 0.73 * s, 0.025 * s, 0.025 * s, start=0, sweep=360), "fine", c)
    wing = S.P(S.smooth([(x - 0.22 * s, y - 0.42 * s), (x - 0.02 * s, y - 0.46 * s), (x + 0.12 * s, y - 0.38 * s)], 4), "detail", c)
    legs = [S.P([(x - 0.04 * s, y - 0.20 * s), (x - 0.08 * s, y)], "fine", c),
            S.P([(x + 0.08 * s, y - 0.22 * s), (x + 0.06 * s, y)], "fine", c)]
    return S.Shape([body, head, beak, eye, wing] + legs)


def film(f, S):
    # ---- 1. memory, the stack, frames grow down, a buffer fills up
    f.scene()
    f.at(0)
    f.title()
    f.at(2)
    f.draw(S.stack(80, 150, w=200, cell_h=96, n=4), gid="mem")
    f.at(2, "代码")
    f.write("代码", 180, 446, 34, gid="m_code", align="center")
    f.at(2, "数据")
    f.write("数据", 180, 350, 34, gid="m_data", align="center")
    f.at(2, "堆")
    f.write("堆", 180, 254, 34, gid="m_heap", align="center")
    f.at(2, "栈")
    f.write("栈", 180, 158, 34, gid="m_stack", align="center")
    f.at(3, "栈")
    f.draw(S.line((284, 152), (502, 152), color=S.GRAY) + S.line((284, 244), (502, 546), color=S.GRAY), gid="zoom")
    f.at(3, "栈帧")
    f.draw(S.box(510, 150, 420, 156), gid="callerf")
    f.write("调用者的栈帧", 720, 166, 32, gid="callerf_l", align="center")
    f.at(4)
    f.draw(S.arrow((985, 156), (985, 536)), gid="grow")
    f.write("向下增长", 1006, 326, 32, gid="grow_l")
    f.at(4, "低")
    f.write("高地址", 720, 104, 26, gid="hi", color=S.GRAY, align="center")
    f.write("低地址", 720, 564, 26, gid="lo", color=S.GRAY, align="center")
    f.at(5, "栈帧")
    f.draw(S.box(510, 322, 420, 226), gid="funcf")
    f.write("新栈帧", 720, 336, 32, gid="funcf_l", align="center")
    f.at(6)
    f.draw(S.box(546, 398, 250, 116), gid="buf")
    f.write("缓冲区", 671, 440, 32, gid="buf_l", align="center")
    f.at(6, "超出")
    f.write("超出末尾", 876, 240, 30, gid="past", color=S.RED, align="right")
    f.at(7, "高")
    f.draw(S.arrow((898, 506), (898, 230), color=S.RED), gid="up")

    # ---- 2. bl and ret on arm64; the frame record
    f.scene()
    f.at(8)
    f.write("bl func", 110, 92, 40, gid="bl")
    f.write("下一条指令", 110, 164, 28, gid="next", color=S.GRAY)
    f.at(8, "指令")
    f.draw(S.arrow((96, 126), (76, 430), bend=0.28), gid="jump")
    f.write("func:", 90, 414, 28, gid="func_l", color=S.GRAY)
    f.at(9, "返回")
    f.card("返回地址", 450 + f.tw("x30", 40) + 22, 296, 32, gid="x30v")
    f.at(9, "寄存器")
    f.write("x30", 450, 292, 40, gid="x30")
    f.draw(S.arrow((110 + f.tw("下一条指令", 28) + 14, 190), (446, 288)), gid="to_x30")
    f.at(10, "ret")
    f.write("ret", 110, 458, 40, gid="ret")
    f.at(10, "跳")
    f.draw(S.arrow((196, 482), (300, 214), bend=-0.25), gid="ret_arrow")
    f.at(11)
    f.draw(S.box(934, 100, 316, 470) + S.line((936, 360), (1248, 360.5)) + S.line((936, 465), (1248, 465.5)), gid="frame")
    f.at(11, "其他")
    f.write("局部变量", 1092, 210, 36, gid="locals", align="center")
    f.at(11, "保存")
    s30 = f.card("保存的 x30", 560, 396, 32, gid="s30")
    f.at(12, "指针")
    s29 = f.card("保存的 x29", 560, 501, 32, gid="s29")
    f.at(12, "成")
    f.drag(s30 + s29, by=(1092 - f.tw("保存的 x30", 32) / 2 - 560, 0), dur=1.2)
    f.draw(S.vbrace(918, 364, 566, right=False), gid="rec_brace")
    f.write("帧记录", 892, 448, 32, gid="rec_l", align="right")

    # ---- 3. the overflow reaches the caller's saved x30; shellcode
    f.scene()
    x0, x1 = 330, 720
    f.at(14)
    f.draw(S.box(x0, 300, x1 - x0, 272) + S.line((x0 + 2, 436), (x1 - 2, 436.5)) + S.line((x0 + 2, 504), (x1 - 2, 504.5)), gid="colf")
    f.draw(S.Shape([S.P([(x0, 300), (x0, 110)], "object"), S.P([(x1, 110), (x1, 300)], "object")])
           + S.line((x0 + 2, 164), (x1 - 2, 164.5)) + S.line((x0 + 2, 232), (x1 - 2, 232.5)), gid="colc")
    f.at(14, "栈帧")
    f.draw(S.vbrace(314, 302, 570, right=False), gid="fb")
    f.write("函数", 290, 420, 32, gid="fb1", align="right")
    f.at(14, "调用者")
    f.draw(S.vbrace(314, 112, 298, right=False), gid="cb")
    f.write("调用者", 290, 190, 32, gid="cb1", align="right")
    f.at(15, "数组")
    f.write("缓冲区", 346, 314, 30, gid="r3")
    f.at(16)
    f.write("strcpy(buffer, input);", 40, 30, 36, gid="code")
    f.write("新地址", 1092, 182, 30, gid="v1", color=S.RED, align="right")
    f.write("AAAAAA", 1092, 250, 30, gid="v2", align="right")
    f.write("shellcode", 1092, 352, 30, gid="v3", align="right")
    f.at(17, "自己")
    f.write("x30", 346, 182, 30, gid="r1")
    f.write("x29", 346, 250, 30, gid="r2")
    f.write("x30", 346, 454, 30, gid="r4")
    f.write("x29", 346, 522, 30, gid="r5")
    f.at(17, "够")
    f.write("够不着", 744, 486, 30, gid="reach", color=S.GRAY)
    f.at(18, "覆盖")
    f.drag(["v1", "v2", "v3"], by=(-388, 0), dur=1.3)
    f.at(19, "ret")
    f.write("ret", 786, 262, 30, gid="ret3", color=S.RED)
    f.at(19, "跳到")
    f.draw(S.arrow((736, 196), (719, 364), bend=-0.4, color=S.RED), gid="jump3")
    f.at(20, "shellcode")
    f.draw(S.underline(704 - f.tw("shellcode", 30), 710, 394), gid="sc_line")
    f.at(21)
    f.draw(S.window(1060, 196, 380, 220, kind="terminal"), gid="term")
    f.at(22)
    f.draw(S.person(1124, 596, 230, pose="arms_up", face="sly", hat="beanie"), gid="you")
    f.write("你", 1060, 540, 32, gid="you_l", color=S.RED, align="right")
    f.at(22, "root")
    f.write("#", 900, 230, 38, gid="prompt")
    f.write("root shell", 944, 234, 34, gid="rootsh", color=S.RED)
    f.at(23)
    f.write("没有零字节", 744, 396, 30, gid="nozero")

    # ---- 4. defences, and this lab
    f.scene()
    f.at(24)
    f.write("防御", 60, 56, 34, gid="def_title")
    f.draw(S.underline(56, 60 + f.tw("防御", 34) + 8, 100, color=S.GRAY), gid="def_line")
    f.at(24, "地址")
    f.draw(S.dice(120, 196, 100), gid="d1_icon")
    f.write("ASLR", 222, 180, 36, gid="d1")
    f.draw(canary(S, 128, 404, 130), gid="d2_icon")
    f.at(25, "丝雀")
    f.write("金丝雀", 222, 330, 36, gid="d2")
    f.draw(S.stack(70, 450, w=100, cell_h=34, n=4) + S.cross(120, 518, 84), gid="d3_icon")
    f.at(25, "不可")
    f.write("不可执行栈", 222, 502, 32, gid="d3")
    f.at(26)
    f.write("本实验", 720, 56, 34, gid="lab_title")
    f.draw(S.underline(716, 720 + f.tw("本实验", 34) + 8, 100, color=S.GRAY), gid="lab_line")
    f.at(26, "四")
    steps = []
    for i in range(4):
        sx, y = 700 + i * 135, 566 - i * 72
        steps += [(sx, y), (sx + 135, y)]
        if i < 3:
            steps.append((sx + 135, y - 72))
    f.draw(S.Shape([S.P(steps, "scenery", S.GRAY)]), gid="steps")
    for i in range(4):
        x, y = 767 + i * 135, 566 - i * 72
        f.draw(S.box(x - 45, y - 132, 90, 124), gid=f"srv{i}")
        f.write(str(i + 1), x, y - 87, 34, gid=f"srv{i}_n", align="center")
    f.at(27, "防御")
    f.draw(S.shield(1180, 462, 84), gid="shield")
    f.write("+ 防御", 1240, 532, 30, gid="then", color=S.GRAY, align="right")
