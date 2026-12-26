"""SQL Injection, in Chinese: the English storyboard's layout (../sql-injection.py), Chinese words.

Source: labs/sql-injection/learn.md (concepts) and tasks/ (what the lab asks).
The running example is learn.md's books table; the lab's own login query is left for the student.
"""
TITLE = "SQL 注入攻击实验"
POSTER = 4          # the injected input in the query's slot, read as SQL

# One caption cue per entry: "text", or ("caption", "spoken") where the voice needs a different spelling.
LINES = [
    "在这个实验里，你要用 SQL 注入攻击一个 Web 应用。",               # 0
    "浏览器会把你在表单里填的内容",                                   # 1
    "发给一个 Web 应用，",                                            # 2
    "应用用它拼出一条 SQL 查询，发给数据库。",                        # 3
    "数据库会执行它收到的每一条查询，",                               # 4
    "用的是应用的权限，并不知道是谁输入了什么。",                     # 5
    "一张表有几列，每列都有名字；每条记录占一行。",                   # 6
    "SELECT 语句返回所有符合 WHERE 条件的行，",                       # 7
    "UPDATE 语句则修改所有符合条件的行。",                            # 8
    "文本值，也就是字符串字面量，放在一对单引号之间。",               # 9
    "程序把你的输入拼进它的查询文本。",                               # 10
    "开发者写好代码，",                                               # 11
    "你的输入填进引号之间的空位。",                                   # 12
    "普通输入，比如 Emma，仍是一个值。",                              # 13
    "数据库解析整个字符串，",                                         # 14
    "看不出你的部分从哪里开始。",                                     # 15
    "现在，攻击者输入的内容里带了一个单引号。",                       # 16
    "这个引号让值提前结束，",                                         # 17
    "后面的内容都被当成 SQL 来读：",                                  # 18
    "一个永远成立的条件，于是每一行都符合。",                         # 19
    "输入改变了查询的结构：这就是 SQL 注入。",                        # 20
    "可靠的修复办法是预处理语句。",                                   # 21
    "先发送查询，每个值的位置放一个占位符，",                         # 22
    "数据库随即把结构固定下来。",                                     # 23
    "值随后单独发送，永远不会被当作 SQL 解析。",                      # 24
    "转义、输入验证和最小权限也有帮助。",                             # 25
    "在这个实验里，你将不用密码，以管理员身份登录，",                 # 26
    "修改工资，最后修复代码。",                                       # 27
]

EVIL = "x' OR 'a'='a"


def film(f, S):
    # ---- 1. the web application and its database
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    f.draw(S.laptop(220, 470, 330), gid="browser")
    f.at(1, "表单")
    f.write("Emma", 220, 338, 42, gid="field_text", align="center")
    f.at(2, "应用")
    f.draw(S.arrow((396, 380), (522, 380)), gid="to_server")
    f.draw(S.server(610, 510, 160, 270), gid="server")
    f.at(3, "拼")
    f.draw(S.arrow((702, 380), (958, 380)), gid="to_db")
    f.write("SQL 查询", 830, 326, 30, gid="query_label", align="center")
    f.at(3, "数据库")
    f.write("Web 应用", 610, 524, 30, gid="server_label", align="center")
    f.draw(S.database(1090, 368, 220, 266), gid="db")
    f.write("数据库", 1090, 512, 30, gid="db_label", align="center")
    f.at(5)
    f.write("应用的权限", 1090, 176, 30, gid="key_label", color=S.GRAY, align="center")
    f.at(5, "并")
    f.write("谁输入的？", 1090, 562, 26, gid="who", color=S.GRAY, align="center")

    # ---- 2. SQL basics
    f.scene()
    f.at(6)
    ty = 130
    tb = f.draw(S.table(40, ty, (284, 284), 130, 2), gid="table")
    f.at(6, "名字")
    f.write("title", tb["c0_0"][0], tb["c0_0"][1] + 2, 42, gid="h0", color=S.GRAY)
    f.write("author", tb["c0_1"][0], tb["c0_1"][1] + 2, 42, gid="h1", color=S.GRAY)
    f.at(6, "记录")
    f.write("Emma", tb["c1_0"][0], tb["c1_0"][1] + 2, 42, gid="r1a")
    f.write("Austen", tb["c1_1"][0], tb["c1_1"][1] + 2, 42, gid="r1b")
    f.at(7)
    sx = 668
    f.write("SELECT * FROM books", sx, ty + 10, 34, gid="sel1")
    f.write("WHERE author = 'Austen'", sx, ty + 74, 34, gid="sel2")
    f.at(7, "条件")
    f.draw(S.check(638, ty + 195, 40, color=S.RED), gid="match")
    f.at(8, "UPDATE")
    f.write("UPDATE ... WHERE ...", sx, ty + 330, 34, gid="upd")
    f.at(9)
    lx = sx + f.tw("WHERE author = ", 34)
    f.draw(S.underline(lx - 2, sx + f.tw("WHERE author = 'Austen'", 34) + 4, ty + 122), gid="lit_line")
    f.write("字符串字面量", sx + f.tw("WHERE author = 'Austen'", 34), ty + 136, 30, gid="lit", color=S.GRAY,
            align="right")

    # ---- 3. code and data in one string
    f.scene()
    f.at(10)
    z, qy = 42, 150
    f.write("WHERE title = '", 60, qy, z, gid="q2")
    qe = 60 + f.tw("WHERE title = '", z)
    slot_w = f.tw("Emma", z) + 2 * 0.45 * z
    s0 = qe + 8
    f.write("'", s0 + slot_w + 8, qy, z, gid="q3")
    f.at(10, "输入")
    f.draw(S.person(110, 600, 230, pose="type_r", face="happy", facing=1), gid="user3")
    emma = f.card("Emma", 220, 440, z, gid="emma")
    f.at(11, "开发者")
    f.draw(S.brace(60, qe, qy + 62, color=S.GRAY), gid="code_brace")
    f.write("代码", (60 + qe) / 2, qy + 88, 30, gid="code_label", color=S.GRAY, align="center")
    f.at(12, "空位")
    f.write("你", 110, 326, 30, gid="user3_label", align="center")
    f.draw(S.box(s0, qy - 18, slot_w, z + 36, role="detail", color=S.GRAY), gid="slot")
    f.drag(emma, to=(s0 + slot_w / 2, qy + 0.5 * z), dur=1.1)
    f.at(13, "Emma")
    f.draw(S.brace(s0, s0 + slot_w, qy + 70, color=S.GRAY), gid="val_brace")
    f.write("一个值", s0 + slot_w / 2, qy + 96, 30, gid="val_label", color=S.GRAY, align="center")
    f.at(14)
    f.draw(S.arrow((s0 + slot_w + 48, qy + 34), (930, 300), bend=-0.1), gid="to_db3")
    f.draw(S.database(1060, 390, 240, 280), gid="db3")
    f.at(15, "看")
    f.write("哪部分是输入？", 1000, 548, 30, gid="which", color=S.GRAY, align="center")

    # ---- 4. a quote ends the value early
    f.scene()
    f.at(16)
    f.draw(S.person(110, 600, 230, pose="type_r", face="sly", hat="beanie", facing=1), gid="att")
    f.write("攻击者", 110, 326, 30, gid="att_label", color=S.RED, align="center")
    f.at(16, "输入")
    f.write("WHERE title = '", 60, 130, 34, gid="w2")
    qe = 60 + f.tw("WHERE title = '", 34)
    ew = f.tw(EVIL, 34)
    pad = 0.45 * 34
    s0 = qe + 6
    sw = ew + 2 * pad
    f.write("'", s0 + sw + 6, 130, 34, gid="w3")
    f.at(16, "单引号")
    evil = f.card(EVIL, 200, 470, 34, gid="evil", box_color=S.RED)
    f.at(17)
    f.drag(evil, to=(s0 + sw / 2, 147), dur=1.2)
    tx = s0 + pad
    f.at(17, "提前")
    qx = tx + f.tw("x'", 34) - f.tw("'", 34) / 2
    f.draw(S.circle(qx, 146, 13, 28), gid="quote_ring")
    f.at(18, "后面")
    b0 = tx + f.tw("x' ", 34)
    b1 = s0 + sw + 6 + f.tw("'", 34)
    f.draw(S.brace(b0, b1, 196, color=S.RED), gid="sql_brace")
    f.write("当成 SQL", (b0 + b1) / 2, 220, 28, gid="sql_label", color=S.RED, align="center")
    f.at(19, "永远")
    f.write("永远成立", (b0 + b1) / 2, 264, 28, gid="true_label", color=S.RED, align="center")
    f.at(19, "每")
    f.draw(S.table(900, 140, (300,), 70, 3), gid="rows")
    for r in range(3):
        f.draw(S.check(1050, 140 + 70 * r + 38, 32, color=S.RED), gid=f"ok{r}")
    f.write("每一行", 1050, 364, 30, gid="every", color=S.GRAY, align="center")
    f.at(20, "结构")
    f.write("SQL 注入", 760, 476, 46, gid="inj", color=S.RED, align="center")

    # ---- 5. prepared statements, other defences, this lab
    f.scene()
    f.at(21)
    f.write("预处理语句", 60, 48, 34, gid="p_title")
    f.draw(S.underline(56, 60 + f.tw("预处理语句", 34) + 8, 98, color=S.GRAY), gid="p_line")
    f.at(22)
    f.write("WHERE title =", 60, 140, 36, gid="pq")
    qx = 60 + f.tw("WHERE title = ", 36) + 14
    f.write("?", qx, 140, 36, gid="pq_mark")
    f.at(22, "占位")
    f.draw(S.circle(qx + f.tw("?", 36) / 2, 158, 19, 30), gid="ph_ring")
    f.at(23, "固定")
    f.draw(S.lock(qx + 92, 150, 46), gid="p_lock")
    f.write("已固定", qx + 128, 140, 26, gid="p_fixed", color=S.GRAY)
    f.at(24)
    f.card(EVIL, 74, 268, 30, gid="pv")
    f.at(24, "永远")
    f.write("只是一个值", 74 + f.tw(EVIL, 30) + 40, 268, 26, gid="pv_note", color=S.GRAY)
    f.at(25)
    f.write("另外：转义、输入验证、", 60, 416, 30, gid="d1")
    f.write("最小权限", 60, 470, 30, gid="d2")
    f.at(26)
    f.write("本实验", 820, 48, 34, gid="l_title")
    f.draw(S.underline(816, 820 + f.tw("本实验", 34) + 8, 98, color=S.GRAY), gid="l_line")
    f.at(26, "管理员")
    f.write("以管理员登录", 820, 150, 32, gid="l1")
    f.at(27)
    f.write("修改工资", 820, 240, 32, gid="l2")
    f.at(27, "修复")
    f.write("修复代码", 820, 330, 32, gid="l3")
