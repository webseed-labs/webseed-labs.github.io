"""Buffer Overflow (arm64): memory and the stack, bl/ret and the frame record, the overflow
that reaches the caller's saved x30, shellcode, defences.

Source: labs/buffer-overflow-arm64/learn.md (concepts) and tasks/ (what the lab asks).
"""
TITLE = "Buffer Overflow Attack Lab (Server Version, ARM64)"
POSTER = 3          # the overflow: input copied up into the caller's saved x30

LINES = [
    "In this lab you exploit buffer overflows on 64-bit ARM,",                          # 0
    "and get a root shell from each server.",                                           # 1
    "A program's memory has code, data, a heap and a stack.",                           # 1
    "The stack holds a frame for each call that has not returned.",                     # 2
    "It grows toward lower addresses:",                                                 # 3
    "each new frame sits below its caller's.",                                          # 4
    "But a buffer fills upward, so bytes past its end",                                 # 5
    "land higher up, toward the caller's frame.",                                       # 6
    ("On arm64, the call instruction, bl,", "On arm sixty-four, the call instruction, B L,"),          # 7
    ("puts the return address in register x30,", "puts the return address in register x thirty,"),    # 8
    "and ret jumps back to it.",                                                        # 9
    ("A function that calls others must save x30 first,",
     "A function that calls others must save x thirty first,"),                         # 10
    ("with x29, the frame pointer, as a pair:", "with x twenty-nine, the frame pointer, as a pair:"),  # 11
    "the frame record, below its local variables.",                                     # 12
    "Above a function's frame lies its caller's.",                                      # 13
    "C does not check array bounds:",                                                   # 14
    ("strcpy copies up to the first zero byte, whatever the size.",
     "string copy copies up to the first zero byte, whatever the size."),               # 15
    "The function's own frame record is out of reach,",                                 # 16
    ("but a long input overwrites the caller's saved x30.",
     "but a long input overwrites the caller's saved x thirty."),                       # 17
    "When the caller returns, ret jumps to that address.",                              # 18
    "Point it to shellcode in your input:",                                             # 19
    "machine code that starts a shell.",                                                # 20
    "It runs with the server's privileges: a root shell.",                              # 21
    ("For strcpy, it must contain no zero bytes.", "For string copy, it must contain no zero bytes."), # 22
    "Three defences make it harder: address randomisation,",                           # 23
    "a stack canary, and a non-executable stack.",                                      # 24
    "In this lab you attack four servers, each harder than the last,",                  # 25
    "then turn on countermeasures and see what each one does.",                         # 26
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
    f.title(size=30)
    f.at(2)
    f.draw(S.stack(80, 150, w=200, cell_h=96, n=4), gid="mem")
    f.at(2, "code")
    f.write("code", 180, 446, 34, gid="m_code", align="center")
    f.at(2, "data")
    f.write("data", 180, 350, 34, gid="m_data", align="center")
    f.at(2, "heap")
    f.write("heap", 180, 254, 34, gid="m_heap", align="center")
    f.at(2, "stack")
    f.write("stack", 180, 158, 34, gid="m_stack", align="center")
    f.at(3, "stack")
    f.draw(S.line((284, 152), (502, 152), color=S.GRAY) + S.line((284, 244), (502, 546), color=S.GRAY), gid="zoom")
    f.at(3, "frame")
    f.draw(S.box(510, 150, 420, 156), gid="callerf")
    f.write("caller's frame", 720, 166, 32, gid="callerf_l", align="center")
    f.at(4)
    f.draw(S.arrow((985, 156), (985, 536)), gid="grow")
    f.write("grows down", 1006, 326, 32, gid="grow_l")
    f.at(4, "lower")
    f.write("higher", 720, 104, 26, gid="hi", color=S.GRAY, align="center")
    f.write("lower", 720, 564, 26, gid="lo", color=S.GRAY, align="center")
    f.at(5, "frame")
    f.draw(S.box(510, 322, 420, 226), gid="funcf")
    f.write("new frame", 720, 336, 32, gid="funcf_l", align="center")
    f.at(6)
    f.draw(S.box(546, 398, 250, 116), gid="buf")
    f.write("buffer", 671, 440, 32, gid="buf_l", align="center")
    f.at(6, "upward")
    f.draw(S.arrow((898, 506), (898, 230), color=S.RED), gid="up")
    f.at(7, "higher")
    f.write("past the end", 876, 240, 30, gid="past", color=S.RED, align="right")

    # ---- 2. bl and ret on arm64; the frame record
    f.scene()
    f.at(8)
    f.write("bl func", 110, 92, 40, gid="bl")
    f.write("next instruction", 110, 164, 28, gid="next", color=S.GRAY)
    f.at(8, "instruction")
    f.draw(S.arrow((96, 126), (76, 430), bend=0.28), gid="jump")
    f.write("func:", 90, 414, 28, gid="func_l", color=S.GRAY)
    f.at(9)
    f.write("x30", 450, 292, 40, gid="x30")
    f.at(9, "return")
    f.card("return address", 450 + f.tw("x30", 40) + 22, 296, 32, gid="x30v")
    f.draw(S.arrow((400, 204), (446, 288)), gid="to_x30")
    f.at(10, "ret")
    f.write("ret", 110, 458, 40, gid="ret")
    f.at(10, "back")
    f.draw(S.arrow((196, 482), (300, 214), bend=-0.25), gid="ret_arrow")
    f.at(11)
    f.draw(S.box(934, 100, 316, 470) + S.line((936, 360), (1248, 360.5)) + S.line((936, 465), (1248, 465.5)), gid="frame")
    f.at(11, "calls")
    f.write("locals", 1092, 210, 36, gid="locals", align="center")
    f.at(11, "save")
    s30 = f.card("saved x30", 560, 396, 32, gid="s30")
    f.at(12, "twenty")
    s29 = f.card("saved x29", 560, 501, 32, gid="s29")
    f.at(12, "pair")
    f.drag(s30 + s29, by=(1092 - f.tw("saved x30", 32) / 2 - 560, 0), dur=1.2)
    f.draw(S.vbrace(918, 364, 566, right=False), gid="rec_brace")
    f.write("frame record", 892, 448, 32, gid="rec_l", align="right")

    # ---- 3. the overflow reaches the caller's saved x30; shellcode
    f.scene()
    x0, x1 = 330, 720
    f.at(14)
    f.draw(S.box(x0, 300, x1 - x0, 272) + S.line((x0 + 2, 436), (x1 - 2, 436.5)) + S.line((x0 + 2, 504), (x1 - 2, 504.5)), gid="colf")
    f.draw(S.Shape([S.P([(x0, 300), (x0, 110)], "object"), S.P([(x1, 110), (x1, 300)], "object")])
           + S.line((x0 + 2, 164), (x1 - 2, 164.5)) + S.line((x0 + 2, 232), (x1 - 2, 232.5)), gid="colc")
    f.at(14, "function's")
    f.draw(S.vbrace(314, 302, 570, right=False), gid="fb")
    f.write("function", 290, 420, 32, gid="fb1", align="right")
    f.at(14, "caller's")
    f.draw(S.vbrace(314, 112, 298, right=False), gid="cb")
    f.write("caller", 290, 190, 32, gid="cb1", align="right")
    f.at(15, "array")
    f.write("buffer", 346, 314, 30, gid="r3")
    f.at(16)
    f.write("strcpy(buffer, input);", 40, 30, 36, gid="code")
    f.write("new address", 1092, 182, 30, gid="v1", color=S.RED, align="right")
    f.write("AAAAAA", 1092, 250, 30, gid="v2", align="right")
    f.write("shellcode", 1092, 352, 30, gid="v3", align="right")
    f.at(17, "own")
    f.write("x30", 346, 182, 30, gid="r1")
    f.write("x29", 346, 250, 30, gid="r2")
    f.write("x30", 346, 454, 30, gid="r4")
    f.write("x29", 346, 522, 30, gid="r5")
    f.at(17, "out")
    f.write("out of reach", 744, 486, 30, gid="reach", color=S.GRAY)
    f.at(18, "overwrites")
    f.drag(["v1", "v2", "v3"], by=(-388, 0), dur=1.3)
    f.at(19, "ret")
    f.draw(S.arrow((736, 196), (719, 364), bend=-0.4, color=S.RED), gid="jump3")
    f.at(20, "shellcode")
    f.draw(S.underline(704 - f.tw("shellcode", 30), 710, 394), gid="sc_line")
    f.at(21)
    f.draw(S.window(1060, 196, 380, 220, kind="terminal"), gid="term")
    f.at(22)
    f.draw(S.person(1124, 596, 230, pose="arms_up", face="sly", hat="beanie"), gid="you")
    f.write("you", 1060, 540, 32, gid="you_l", color=S.RED, align="right")
    f.at(22, "root")
    f.write("#", 900, 230, 38, gid="prompt")
    f.write("root shell", 944, 234, 34, gid="rootsh", color=S.RED)
    f.at(23)
    f.write("no zero bytes", 744, 396, 30, gid="nozero")

    # ---- 4. defences, and this lab
    f.scene()
    f.at(24)
    f.write("Defences", 60, 56, 34, gid="def_title")
    f.draw(S.underline(56, 60 + f.tw("Defences", 34) + 8, 100, color=S.GRAY), gid="def_line")
    f.at(24, "address")
    f.draw(S.dice(120, 196, 100), gid="d1_icon")
    f.write("ASLR", 206, 180, 36, gid="d1")
    f.draw(canary(S, 128, 404, 130), gid="d2_icon")
    f.at(25, "canary")
    f.write("canary", 206, 330, 36, gid="d2")
    f.draw(S.stack(70, 450, w=100, cell_h=34, n=4) + S.cross(120, 518, 84), gid="d3_icon")
    f.at(25, "non")
    f.write("non-executable stack", 206, 502, 32, gid="d3")
    f.at(26)
    f.write("This lab", 720, 56, 34, gid="lab_title")
    f.draw(S.underline(716, 720 + f.tw("This lab", 34) + 8, 100, color=S.GRAY), gid="lab_line")
    f.at(26, "four")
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
    f.at(27, "countermeasures")
    f.draw(S.shield(1180, 462, 84), gid="shield")
    f.write("+ defences", 1240, 532, 30, gid="then", color=S.GRAY, align="right")
