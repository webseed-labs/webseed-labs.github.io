"""Format String: variadic printf and its specifiers, where printf finds its arguments on
arm64, user input as the format string, defences.

Source: labs/format-string/learn.md (concepts) and tasks/ (what the lab asks).
"""
TITLE = "Format String Attack Lab"
POSTER = 3          # input as the format: %x, %s and %n reach the stack and memory

LINES = [
    "In this lab you exploit a format-string vulnerability.",                           # 0
    ("printf is variadic: it takes any number of arguments.",
     "print F is variadic: it takes any number of arguments."),                         # 1
    "Its format string says how many to fetch, and their types.",                       # 2
    ("Each conversion specifier, marked by %, uses the next one:",
     "Each conversion specifier, marked by percent, uses the next one:"),               # 3
    ("%d prints an int, and %x prints in hex.", "Percent D prints an int, and percent X prints in hex."),   # 4
    ("%s prints the bytes at an address.", "Percent S prints the bytes at an address."),                    # 5
    ("%n prints nothing: it writes the count of characters so far",
     "Percent N prints nothing: it writes the count of characters so far"),             # 6
    "to an address.",                                                                    # 7
    ("On arm64, x0 holds the format string's address,", "On arm sixty-four, x zero holds the format string's address,"),  # 8
    ("and x1 to x7 the next seven arguments.", "and x one to x seven the next seven arguments."),                     # 9
    ("printf copies x1 to x7 to the top of its frame,", "print F copies x one to x seven to the top of its frame,"),  # 10
    "reads those copies, then moves up into the caller's frame.",                       # 11
    "Nothing checks that the format and the arguments agree,",                          # 12
    "so with too few, it prints whatever lies there.",                                  # 13
    ("The flaw is passing a user's text to printf as the format.",
     "The flaw is passing a user's text to print F as the format."),                    # 14
    ("Each % in it then fetches an argument nobody passed:",
     "Each percent in it then fetches an argument nobody passed:"),                     # 15
    ("%x prints values from the stack,", "percent X prints values from the stack,"),    # 16
    ("and %s and %n use values as addresses,", "and percent S and percent N use values as addresses,"),  # 17
    "to read memory or to write it.",                                                   # 18
    "The danger grows when your input sits on the stack,",                              # 19
    ("where printf's argument pointer can reach it.", "where print F's argument pointer can reach it."),  # 20
    "Defences: a format string the programmer wrote,",                                  # 21
    "compiler checks and fortified printing.",                                             # 22
    "ASLR and a non-executable stack help too.",                                                 # 23
    "In this lab you crash a server, read and change its memory,",                      # 24
    "inject code for a root shell, and then fix the program.",                          # 25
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
    f.at(2, "format")
    f.draw(S.underline(fx0, fx1, cy + 52, color=S.GRAY), gid="fmt_line")
    f.write("format string", fx0 - 10, cy - 50, 26, gid="fmt_l", color=S.GRAY, align="right")
    f.at(3, "specifier")
    d0 = cx + tw('printf("', C) + tw("%d", C) / 2
    x0 = cx + tw('printf("%d ', C) + tw("%x", C) / 2
    a42 = cx + tw('printf("%d %x", ', C) + tw("42", C) / 2
    a255 = cx + tw('printf("%d %x", 42, ', C) + tw("255", C) / 2
    f.draw(S.arrow((d0, cy - 16), (a42, cy - 16), bend=-0.4), gid="arg1")
    f.draw(S.arrow((x0, cy + 70), (a255, cy + 70), bend=0.4), gid="arg2")
    f.draw(S.window(1000, 452, 460, 240, kind="terminal"), gid="term")
    rows = [300, 370, 440, 510]
    f.at(4, "int")
    f.write("%d", 70, rows[0], 36, gid="sd")
    f.write("an int", 170, rows[0] + 2, 32, gid="sd_l")
    f.write("42", 820, 440, 44, gid="out1")
    f.at(4, "hex")
    f.write("%x", 70, rows[1], 36, gid="sx")
    f.write("hex", 170, rows[1] + 2, 32, gid="sx_l")
    f.write("ff", 820 + tw("42 ", 44), 440, 44, gid="out2")
    f.at(5, "bytes")
    f.write("%s", 70, rows[2], 36, gid="ss")
    f.write("the bytes at an address", 170, rows[2] + 2, 32, gid="ss_l")
    f.at(6, "writes")
    f.write("%n", 70, rows[3], 36, gid="sn", color=S.RED)
    f.write("writes the count so far", 170, rows[3] + 2, 32, gid="sn_l", color=S.RED)
    f.at(7)
    f.write("to an address", 170, rows[3] + 46, 32, gid="sn_l2", color=S.RED)

    # ---- 2. where printf finds its arguments on arm64
    f.scene()
    f.at(8)
    f.draw(S.table(60, 64, cols=(96, 520), row_h=80, rows=1), gid="x0_box")
    f.write("x0", 80, 86, 36, gid="x0")
    f.at(8, "format")
    f.write("format string's address", 176, 90, 30, gid="x0_l", color=S.GRAY)
    f.at(9)
    args = f.card("x1 ... x7", 60, 200, 36, gid="args")
    f.at(9, "next")
    f.draw(S.box(710, 56, 290, 524) + S.line((712, 290), (998, 290.5)), gid="col")
    f.write("caller", 855, 150, 32, gid="cf", align="center")
    f.write("printf", 855, 500, 32, gid="pf", align="center")
    f.at(10, "copies")
    f.drag(args, to=(855, 350), dur=1.2)
    f.at(11, "reads")
    f.draw(S.arrow((1034, 530), (1034, 84), color=S.RED), gid="ptr")
    f.write("argument", 1054, 210, 30, gid="ptr1", color=S.RED)
    f.write("pointer", 1054, 254, 30, gid="ptr2", color=S.RED)
    f.at(12)
    f.write('printf("%x %x %x", a);', 60, 350, 36, gid="code2")
    f.at(12, "arguments")
    f.write("5", 80, 440, 40, gid="o1")
    f.write("7f3a  20c1", 80 + tw("5  ", 40), 440, 40, gid="o2", color=S.RED)
    f.at(13, "few")
    f.write("whatever lies there", 80, 520, 30, gid="o_l", color=S.GRAY)

    # ---- 3. the user's text as the format string
    f.scene()
    f.at(14)
    f.write("printf(input);", 60, 40, 36, gid="code3")
    f.at(14, "text")
    inp = f.card("%x %s %n", 60 + tw("printf(input);", 36) + 44, 44, 34, gid="inp", box_color=S.RED)
    f.at(15)
    ry = [184, 324, 464]
    f.write("%x", 70, ry[0], 36, gid="r_x")
    f.write("%s", 70, ry[1], 36, gid="r_s")
    f.write("%n", 70, ry[2], 36, gid="r_n", color=S.RED)
    f.draw(S.arrow((146, ry[0] + 20), (226, ry[0] + 20)), gid="ax")
    f.draw(S.arrow((146, ry[1] + 20), (226, ry[1] + 20)), gid="as")
    f.draw(S.arrow((146, ry[2] + 20), (226, ry[2] + 20), color=S.RED), gid="an")
    f.at(15, "nobody")
    f.draw(S.box(780, 120, 300, 460) + S.line((782, 370), (1078, 370.5)), gid="col3")
    f.write("caller", 1100, 230, 30, gid="c3", color=S.GRAY)
    f.write("printf", 1100, 460, 30, gid="p3", color=S.GRAY)
    f.at(16, "stack")
    f.write("7f3a", 244, ry[0] + 1, 36, gid="v_x")
    f.write("a stack value", 262 + tw("7f3a", 36), ry[0] + 6, 26, gid="v_xl", color=S.GRAY)
    f.at(17, 2)
    f.draw(S.box(244, ry[1] - 20, 200, 80), gid="b_s")
    f.write("secret", 344, ry[1] + 2, 32, gid="v_s", align="center")
    f.at(17, 5)
    f.draw(S.box(244, ry[2] - 20, 200, 80, color=S.RED), gid="b_n")
    f.write("target", 344, ry[2] + 2, 32, gid="v_n", align="center")
    f.at(18, "read")
    f.write("read", 466, ry[1] + 4, 32, gid="w_r", color=S.GRAY)
    f.at(18, "write")
    f.write("write", 466, ry[2] + 4, 32, gid="w_w", color=S.RED)
    f.at(19)
    f.draw(S.box(810, 170, 240, 100), gid="buf3")
    f.at(19, "sits")
    f.drag(inp, to=(930, 220), dur=1.2)
    f.at(20, "pointer")
    f.draw(S.arrow((744, 510), (750, 232), bend=-0.2, color=S.RED), gid="ptr3")

    # ---- 4. defences, and this lab: an icon per item
    f.scene()
    f.at(21)
    f.write("Defences", 60, 46, 34, gid="def_title")
    f.draw(S.underline(56, 60 + tw("Defences", 34) + 8, 92, color=S.GRAY), gid="def_line")
    dy = [136, 230, 324, 418, 512]
    f.at(21, "format")
    f.draw(S.document(104, dy[0] + 18, 52, 66), gid="d1i")
    f.write("constant format", 170, dy[0], 32, gid="d1")
    f.at(21, "wrote")
    f.draw(S.gear(104, dy[1] + 18, 30), gid="d2i")
    f.write("compiler checks", 170, dy[1], 32, gid="d2")
    f.at(22, "fortified")
    f.draw(S.shield(104, dy[2] + 18, 56), gid="d3i")
    f.write("fortified printing", 170, dy[2], 32, gid="d3")
    f.at(23)
    f.draw(S.dice(104, dy[3] + 18, 54), gid="d4i")
    f.write("ASLR", 170, dy[3], 32, gid="d4")
    f.at(23, "non")
    f.draw(S.stack(80, dy[4] - 10, w=48, cell_h=19, n=3) + S.cross(104, dy[4] + 18, 40), gid="d5i")
    f.write("non-executable stack", 170, dy[4], 32, gid="d5")
    f.at(24)
    f.write("This lab", 676, 46, 34, gid="lab_title")
    f.draw(S.underline(672, 676 + tw("This lab", 34) + 8, 92, color=S.GRAY), gid="lab_line")
    f.at(24, "crash")
    f.draw(S.warning(716, dy[0] + 16, 60), gid="t1i")
    f.write("crash it", 780, dy[0], 32, gid="t1")
    f.at(24, "read")
    f.draw(S.magnifier(716, dy[1] + 18, 62), gid="t2i")
    f.write("read, change memory", 780, dy[1], 32, gid="t2")
    f.at(25)
    f.write("#", 716, dy[2] - 4, 44, gid="t3i", color=S.RED, align="center")
    f.write("inject code", 780, dy[2], 32, gid="t3")
    f.at(25, "fix")
    f.draw(S.check(716, dy[3] + 18, 50), gid="t4i")
    f.write("fix it", 780, dy[3], 32, gid="t4")
