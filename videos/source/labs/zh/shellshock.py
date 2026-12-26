"""Shellshock, in Chinese: the English storyboard's layout (../shellshock.py), Chinese words.

Source: labs/shellshock/learn.md (concepts) and tasks/ (what the lab asks).
"""
TITLE = "Shellshock 攻击实验"
POSTER = 4          # the CGI attack: request data lands in bash's environment and runs

# One caption cue per entry: "text", or ("caption", "spoken") where the voice needs a different spelling.
LINES = [
    "这个实验要攻击 Shellshock，2014 年的一个 bash 漏洞。",            # 0
    "每个进程都有一个环境：",                                          # 1
    "一组字符串，每条都由名字和值组成。",                              # 2
    "它启动的程序，比如新的 bash，会得到一份副本，",                   # 3
    "bash 把每一条都变成一个 shell 变量。",                            # 4
    "bash 函数是一组有名字的命令。",                                   # 5
    "函数导出后，会传给它启动的 bash 进程。",                          # 6
    "可环境里只能放字符串，",                                          # 7
    "所以函数变成一个叫 greet 的变量，",                               # 8
    "它的值以圆括号和花括号开头。",                                    # 9
    "新的 bash 找到它，再把它变回函数。",                              # 10
    "它把这个字符串交给自己的解析器，",                                # 11
    "也就是读取并执行命令的那段代码。",                                # 12
    "解析器定义了函数，却没有就此停下：",                              # 13
    "右花括号后面的命令也会执行，",                                    # 14
    "就在 bash 启动时，脚本还没运行之前。",                            # 15
    "任何变量都算，不管叫什么、从哪儿来。",                            # 16
    "很多 Web 服务器收到请求时，会运行 CGI 程序，",                    # 17
    "并用环境变量传递每个请求的细节。",                                # 18
    "其中一些是客户端发来的数据。",                                    # 19
    "这些程序常是 bash 脚本，于是每个请求都会启动 bash。",             # 20
    "攻击者就发来一个函数，后面再跟一条命令。",                        # 21
    "服务器上的 bash 一启动，就执行了这条命令。",                      # 22
    "第一个补丁并不完整，之后又有了更多补丁。",                        # 23
    "教训是：外部数据一旦进入执行命令的代码，",                        # 24
    "执行哪些命令就由外人说了算。",                                    # 25
    "在这个实验里，你先测试 bash，再攻击 Web 服务器，",                # 26
    "拿到反向 shell，最后试试打过补丁的 bash。",                       # 27
]

FUNC = "greet() { echo hello; }"
VALUE = "() { echo hello; }"


def film(f, S):
    # ---- 1. the environment, passed on
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    f.write("一个进程", 60, 330, 32, gid="a_label")
    f.draw(S.box(60, 390, 500, 150), gid="a_box")
    f.at(2)
    f.write("HOME=/home/seed", 90, 444, 36, gid="a_home")
    f.at(3)
    f.draw(S.arrow((574, 420), (704, 250), bend=0.12), gid="copy_arrow")
    f.write("新的 bash", 720, 96, 32, gid="b_label")
    f.draw(S.box(720, 156, 500, 144), gid="b_box")
    f.write("HOME=/home/seed", 750, 206, 36, gid="b_home")
    f.at(4)
    f.draw(S.arrow((970, 312), (970, 384)), gid="bash_arrow")
    f.write("shell 变量：$HOME", 720, 404, 34, gid="c_vars")

    # ---- 2. an exported function travels as a string
    f.scene()
    f.at(5)
    f.write("bash", 60, 64, 32, gid="l_label")
    f.draw(S.underline(56, 60 + f.tw("bash", 32) + 10, 108, color=S.GRAY), gid="l_line")
    f.write(FUNC, 60, 142, 34, gid="func")
    f.at(6, "导出")
    f.write("export -f greet", 60, 218, 28, gid="export", color=S.GRAY)
    f.draw(S.arrow((240, 266), (352, 390), bend=0.1), gid="to_env")
    f.at(6, "bash")
    f.write("新的 bash", 740, 60, 32, gid="r_label")
    f.draw(S.underline(736, 740 + f.tw("新的 bash", 32) + 10, 108, color=S.GRAY), gid="r_line")
    f.at(7, "环境")
    f.draw(S.box(190, 400, 900, 190), gid="env_box")
    f.write("环境", 216, 416, 26, gid="env_label", color=S.GRAY)
    f.at(8, "变量")
    wv = f.tw("greet=" + VALUE, 32)
    vx = 640 - wv / 2
    f.write("greet=", vx, 476, 32, gid="var_name")
    f.at(9, "值")
    v0 = vx + f.tw("greet=", 32) + 0.48
    f.write(VALUE, v0, 476, 32, gid="var_value")
    f.at(9, "括号")
    f.draw(S.underline(v0 - 2, v0 + f.tw("() {", 32) + 4, 520), gid="var_mark")
    f.draw(S.box(vx - 16, 458, wv + 32, 76, role="detail"), gid="var_box")
    f.at(10)
    f.drag(["var_name", "var_value", "var_mark", "var_box"], to=(990, 172), dur=1.1)
    f.at(10, "函数")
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
    f.write("解析器", 696, 350, 34, gid="parser")
    f.at(13, "定义")
    v0 = sx + f.tw("greet=", 34) + 0.5
    f.draw(S.brace(v0, sx + s_w, 164, color=S.GRAY), gid="f_brace")
    f.draw(S.arrow((562, 424), (340, 478), bend=-0.12), gid="to_def")
    f.write("定义 greet", 70, 496, 32, gid="defined")
    f.draw(S.check(70 + f.tw("定义 greet", 32) + 32, 514, 30), gid="def_ok")
    f.at(14)
    rx = sx + s_w + 0.5
    f.write("; /bin/id", rx, sy, 34, gid="str_cmd", color=S.RED)
    rw = f.tw("; /bin/id", 34)
    f.draw(S.brace(rx + 16, rx + rw, 164, color=S.RED), gid="c_brace")
    f.at(14, "执行")
    f.draw(S.arrow((670, 424), (860, 474), bend=0.12, color=S.RED), gid="to_run")
    f.write("也执行 /bin/id", 800, 496, 32, gid="runs", color=S.RED)
    f.at(15, "脚本")
    f.draw(S.document(1110, 206, 124, 156, lines=4), gid="script")
    f.write("脚本还在等", 1110, 302, 26, gid="script_note", color=S.GRAY, align="center")
    f.at(16, "变量")
    gw = f.tw("greet", 34)
    f.draw(S.underline(sx - 4, sx + gw + 4, sy + 52), gid="name_ring")
    f.at(16, "不管")
    f.write("任何名字，任何来源", 48, 32, 28, gid="any", color=S.RED)

    # ---- 4. CGI: request data reaches bash's environment
    f.scene()
    f.at(17)
    f.draw(S.server(650, 400, 150, 230), gid="server")
    f.write("Web 服务器", 650, 414, 30, gid="server_label", align="center")
    f.draw(S.laptop(250, 330, 300), gid="client")
    f.at(17, "请求")
    f.draw(S.arrow((412, 262), (565, 262)), gid="req_arrow")
    f.write("请求", 488, 214, 28, gid="req_label", align="center")
    f.at(17, "CGI")
    f.draw(S.arrow((735, 300), (792, 300)), gid="runs_arrow")
    f.write("CGI 程序", 826, 90, 32, gid="prog_label")
    f.at(18, "环境")
    f.write("环境变量", 826, 230, 28, gid="penv", color=S.GRAY)
    f.at(19, "数据")
    f.draw(S.arrow((300, 140), (808, 240), bend=-0.38, color=S.GRAY), gid="data_arrow")
    f.write("客户端", 300, 344, 30, gid="client_label", align="center")
    f.at(20, "bash")
    f.write("#!/bin/bash", 826, 144, 32, gid="shebang")
    f.draw(S.box(800, 66, 450, 430), gid="prog_box")
    f.at(21)
    f.draw(S.person(100, 600, 200, pose="type_r", face="sly", hat="beanie", facing=1), gid="att")
    f.write("攻击者", 100, 358, 28, gid="att_label", color=S.RED, align="center")
    f.at(21, "函数")
    evil = f.card("() { :; }; /bin/id", 200, 470, 32, gid="evil", box_color=S.RED)
    f.at(22)
    f.drag(evil, to=(1025, 300), dur=1.2)
    f.at(22, "执行")
    f.draw(S.warning(846, 428, 50), gid="warn")
    f.write("执行 /bin/id", 888, 406, 32, gid="ran", color=S.RED)

    # ---- 5. patches, the lesson, and this lab
    f.scene()
    f.at(23)
    f.write("补丁", 70, 48, 34, gid="p_title")
    f.draw(S.underline(66, 70 + f.tw("补丁", 34) + 8, 98, color=S.GRAY), gid="p_line")
    f.at(23, "第一")
    f.write("第一个补丁", 70, 134, 32, gid="p1")
    f.draw(S.cross(70 + f.tw("第一个补丁", 32) + 32, 152, 26), gid="p1_x")
    f.at(23, "更多")
    f.write("更多补丁", 70, 210, 32, gid="p2")
    f.draw(S.check(70 + f.tw("更多补丁", 32) + 32, 228, 28), gid="p2_ok")
    f.at(24, "外部")
    f.write("外部数据", 70, 348, 32, gid="l_data")
    ax = 70 + f.tw("外部数据", 32) + 16
    f.draw(S.arrow((ax, 368), (ax + 96, 368)), gid="l_arrow")
    f.draw(S.gear(ax + 152, 368, 44), gid="l_gear")
    f.write("代码", ax + 152, 426, 26, gid="l_code", color=S.GRAY, align="center")
    f.at(25, "外人")
    f.write("命令由外人选", 70, 498, 34, gid="l_result", color=S.RED)
    f.at(26)
    f.write("本实验", 800, 48, 34, gid="t_title")
    f.draw(S.underline(796, 800 + f.tw("本实验", 34) + 8, 98, color=S.GRAY), gid="t_line")
    f.at(26, "测试")
    f.write("测试 bash", 800, 134, 32, gid="t1")
    f.at(26, "攻击")
    f.write("攻击服务器", 800, 214, 32, gid="t2")
    f.at(27, "反向")
    f.write("反向 shell", 800, 294, 32, gid="t3")
    f.at(27, "补丁")
    f.write("打过补丁的 bash", 800, 374, 32, gid="t4")
