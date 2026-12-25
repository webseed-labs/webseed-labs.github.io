"""Shellshock: environment variables, exported functions, the parsing bug, CGI, patches and the lesson.

Source: labs/shellshock/learn.md (concepts) and tasks/ (what the lab asks).
"""
TITLE = "Shellshock Attack Lab"
POSTER = 4          # the CGI attack: request data lands in bash's environment and runs

# Captions use the caption font, which has no = ( ) { } ; _ (those appear only on the board).
LINES = [
    ("In this lab you attack Shellshock, a 2014 bug in bash.",
     "In this lab you attack Shellshock, a twenty fourteen bug in bash."),     # 0
    "Every process has an environment:",                                   # 1
    "a list of strings, each a name and a value.",                         # 2
    "Programs it starts, such as a new bash, get a copy,",                 # 3
    "and bash makes each one a shell variable.",                           # 4
    "A bash function is a named group of commands.",                       # 5
    "Exported, it passes to bash processes it starts.",                    # 6
    "The environment holds only strings,",                                 # 7
    "so it travels as a variable, greet,",                                 # 8
    "whose value starts with brackets and a brace.",                       # 9
    "A new bash finds it and turns it back into a function.",              # 10
    "It hands the string to its parser,",                                  # 11
    "the code that reads and runs commands.",                              # 12
    "It defines the function, but does not stop there:",                   # 13
    "commands after the closing brace run too,",                           # 14
    "as bash starts, before its script runs.",                             # 15
    "Any variable counts, whatever its name or source.",                   # 16
    "Many web servers answer requests by running CGI programs,",           # 17
    "passing each request's details in environment variables.",            # 18
    "Some hold data the client sent.",                                     # 19
    "Often they are bash scripts, so each request starts bash.",           # 20
    "So an attacker sends a function, then a command.",                    # 21
    "The server's bash runs that command as it starts.",                   # 22
    "The first patch was incomplete, so more followed.",                   # 23
    "The lesson: if outside data reaches the code",                        # 24
    "that runs commands, outsiders choose them.",                          # 25
    "In this lab you first test bash, then attack a web server,",          # 26
    "take a reverse shell, and try a patched bash.",                       # 27
]

FUNC = "greet() { echo hello; }"
VALUE = "() { echo hello; }"




def film(f, S):
    # ---- 1. the environment, passed on
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    f.write("a process", 60, 344, 32, gid="a_label")
    f.draw(S.box(60, 390, 500, 150), gid="a_box")
    f.at(2)
    f.write("HOME=/home/seed", 90, 444, 36, gid="a_home")
    f.at(3)
    f.draw(S.arrow((574, 420), (704, 250), bend=0.12), gid="copy_arrow")
    f.write("new bash", 720, 110, 32, gid="b_label")
    f.draw(S.box(720, 156, 500, 144), gid="b_box")
    f.write("HOME=/home/seed", 750, 206, 36, gid="b_home")
    f.at(4)
    f.draw(S.arrow((970, 312), (970, 384)), gid="bash_arrow")
    f.write("shell variable: $HOME", 720, 404, 34, gid="c_vars")

    # ---- 2. an exported function travels as a string
    f.scene()
    f.at(5)
    f.write("bash", 60, 64, 32, gid="l_label")
    f.draw(S.underline(56, 60 + f.tw("bash", 32) + 10, 108, color=S.GRAY), gid="l_line")
    f.write(FUNC, 60, 142, 34, gid="func")
    f.at(6, "Exported")
    f.write("export -f greet", 60, 218, 28, gid="export", color=S.GRAY)
    f.draw(S.arrow((240, 266), (352, 390), bend=0.1), gid="to_env")
    f.at(6, "bash")
    f.write("new bash", 740, 64, 32, gid="r_label")
    f.draw(S.underline(736, 740 + f.tw("new bash", 32) + 10, 108, color=S.GRAY), gid="r_line")
    f.at(7, "environment")
    f.draw(S.box(190, 400, 900, 190), gid="env_box")
    f.write("environment", 216, 418, 26, gid="env_label", color=S.GRAY)
    f.at(8, "variable")
    wv = f.tw("greet=" + VALUE, 32)
    vx = 640 - wv / 2
    f.write("greet=", vx, 476, 32, gid="var_name")
    f.at(9, "value")
    v0 = vx + f.tw("greet=", 32) + 0.48
    f.write(VALUE, v0, 476, 32, gid="var_value")
    f.at(9, "brackets")
    f.draw(S.underline(v0 - 2, v0 + f.tw("() {", 32) + 4, 520), gid="var_mark")
    f.draw(S.box(vx - 16, 458, wv + 32, 76, role="detail"), gid="var_box")
    f.at(10)
    f.drag(["var_name", "var_value", "var_mark", "var_box"], to=(990, 172), dur=1.1)
    f.at(10, "function")
    f.draw(S.arrow((990, 222), (990, 258)), gid="back_arrow")
    f.write("greet()", 990, 272, 34, gid="func2", align="center")
    f.draw(S.check(990 + f.tw("greet()", 34) / 2 + 34, 290, 30), gid="func2_ok")

    # ---- 3. the parsing bug
    f.scene()
    f.at(11)
    sx, sy = 60, 110
    f.write("greet=" + VALUE, sx, sy, 34, gid="str")
    s_w = f.tw("greet=" + VALUE, 34)
    f.at(12)
    f.draw(S.arrow((300, 196), (556, 334), bend=0.1), gid="to_parser")
    f.draw(S.gear(616, 372, 58), gid="gear")
    f.write("parser", 696, 352, 34, gid="parser")
    f.at(13, "defines")
    v0 = sx + f.tw("greet=", 34) + 0.5
    f.draw(S.brace(v0, sx + s_w, 164, color=S.GRAY), gid="f_brace")
    f.draw(S.arrow((562, 424), (340, 488), bend=-0.12), gid="to_def")
    f.write("defines greet", 70, 498, 32, gid="defined")
    f.draw(S.check(70 + f.tw("defines greet", 32) + 32, 514, 30), gid="def_ok")
    f.at(14)
    rx = sx + s_w + 0.5
    f.write("; /bin/id", rx, sy, 34, gid="str_cmd", color=S.RED)
    rw = f.tw("; /bin/id", 34)
    f.draw(S.brace(rx + 16, rx + rw, 164, color=S.RED), gid="c_brace")
    f.at(14, "run")
    f.draw(S.arrow((670, 424), (880, 488), bend=0.12, color=S.RED), gid="to_run")
    f.write("runs /bin/id too", 800, 498, 32, gid="runs", color=S.RED)
    f.at(15, "before")
    f.draw(S.document(1110, 206, 124, 156, lines=4), gid="script")
    f.write("script waits", 1110, 304, 26, gid="script_note", color=S.GRAY, align="center")
    f.at(16, "variable")
    gw = f.tw("greet", 34)
    f.draw(S.underline(sx - 4, sx + gw + 4, sy + 52), gid="name_ring")
    f.at(16, "name")
    f.write("any name, any source", 48, 36, 28, gid="any", color=S.RED)

    # ---- 4. CGI: request data reaches bash's environment
    f.scene()
    f.at(17)
    f.draw(S.server(650, 400, 150, 230), gid="server")
    f.write("web server", 650, 416, 30, gid="server_label", align="center")
    f.draw(S.laptop(250, 330, 300), gid="client")
    f.at(17, "requests")
    f.draw(S.arrow((412, 262), (565, 262)), gid="req_arrow")
    f.write("request", 488, 218, 28, gid="req_label", align="center")
    f.at(17, "CGI")
    f.draw(S.arrow((735, 300), (792, 300)), gid="runs_arrow")
    f.write("CGI program", 826, 92, 32, gid="prog_label")
    f.at(18, "environment")
    f.write("environment", 826, 232, 28, gid="penv", color=S.GRAY)
    f.at(19, "data")
    f.draw(S.arrow((300, 140), (808, 240), bend=-0.38, color=S.GRAY), gid="data_arrow")
    f.write("client", 300, 346, 30, gid="client_label", align="center")
    f.at(20, "bash")
    f.write("#!/bin/bash", 826, 144, 32, gid="shebang")
    f.draw(S.box(800, 66, 450, 430), gid="prog_box")
    f.at(21)
    f.draw(S.person(100, 600, 200, pose="type_r", face="sly", hat="beanie", facing=1), gid="att")
    f.write("attacker", 100, 362, 28, gid="att_label", color=S.RED, align="center")
    f.at(21, "function")
    evil = f.card("() { :; }; /bin/id", 200, 470, 32, gid="evil", box_color=S.RED)
    f.at(22)
    f.drag(evil, to=(1025, 300), dur=1.2)
    f.at(22, "runs")
    f.draw(S.warning(846, 428, 50), gid="warn")
    f.write("runs /bin/id", 888, 408, 32, gid="ran", color=S.RED)

    # ---- 5. patches, the lesson, and this lab
    f.scene()
    f.at(23)
    f.write("Patches", 70, 50, 34, gid="p_title")
    f.draw(S.underline(66, 70 + f.tw("Patches", 34) + 8, 94, color=S.GRAY), gid="p_line")
    f.at(23, "first")
    f.write("first patch", 70, 134, 32, gid="p1")
    f.draw(S.cross(70 + f.tw("first patch", 32) + 32, 150, 26), gid="p1_x")
    f.at(23, "more")
    f.write("more patches", 70, 210, 32, gid="p2")
    f.draw(S.check(70 + f.tw("more patches", 32) + 32, 226, 28), gid="p2_ok")
    f.at(24, "outside")
    f.write("outside data", 70, 350, 32, gid="l_data")
    ax = 70 + f.tw("outside data", 32) + 16
    f.draw(S.arrow((ax, 368), (ax + 96, 368)), gid="l_arrow")
    f.draw(S.gear(ax + 152, 368, 44), gid="l_gear")
    f.write("code", ax + 152, 426, 26, gid="l_code", color=S.GRAY, align="center")
    f.at(25, "commands")
    f.write("outsiders choose", 70, 500, 34, gid="l_result", color=S.RED)
    f.at(26)
    f.write("This lab", 800, 50, 34, gid="t_title")
    f.draw(S.underline(796, 800 + f.tw("This lab", 34) + 8, 94, color=S.GRAY), gid="t_line")
    f.at(26, "test")
    f.write("test bash", 800, 134, 32, gid="t1")
    f.at(26, "attack")
    f.write("attack a server", 800, 214, 32, gid="t2")
    f.at(27, "reverse")
    f.write("reverse shell", 800, 294, 32, gid="t3")
    f.at(27, "patched")
    f.write("patched bash", 800, 374, 32, gid="t4")
