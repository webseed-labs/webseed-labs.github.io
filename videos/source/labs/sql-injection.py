"""SQL Injection: web app and database, SQL basics, code and data in one string, injection, prepared statements.

Source: labs/sql-injection/learn.md (concepts) and tasks/ (what the lab asks).
The running example is learn.md's books table; the lab's own login query is left for the student.
"""
TITLE = "SQL Injection Attack Lab"
POSTER = 4          # the injected input in the query's slot, read as SQL

# Captions use the caption font, which has no = ( ) { } ; _ (those appear only on the board).
LINES = [
    "In this lab you attack a web application with SQL injection.",       # 0
    "Your browser sends what you type in a form",                         # 1
    "to a web application,",                                              # 2
    "which builds a SQL query from it for its database.",                 # 3
    "The database runs every query it gets,",                             # 4
    "with the application's rights, not knowing who typed what.",         # 5
    "A table has named columns, and one row per record.",                 # 6
    "SELECT returns the rows that match its WHERE condition,",            # 7
    "and UPDATE changes the rows that match.",                            # 8
    "Text values sit between single quotes.",                             # 9
    "The program joins your input into its query text.",                  # 10
    "The developer writes the code,",                                     # 11
    "and your input fills the slot between the quotes.",                  # 12
    "Ordinary input, like Emma, stays one value.",                        # 13
    "The database parses the whole string,",                              # 14
    "so it cannot see where your part began.",                            # 15
    "Now an attacker types input with a single quote in it.",             # 16
    "The quote ends the value early,",                                    # 17
    "and whatever follows is read as SQL:",                               # 18
    "a condition that is always true, so every row matches.",             # 19
    "The input changed the query's structure: that is SQL injection.",    # 20
    "The reliable fix is a prepared statement.",                          # 21
    "The query goes first, with a placeholder for each value,",           # 22
    "and the database fixes its structure.",                              # 23
    "Values follow on their own, never parsed as SQL.",                   # 24
    "Escaping, input validation and least privilege also help.",          # 25
    "In this lab you log in as admin without the password,",              # 26
    "change salaries, then fix the code.",                                # 27
]

EVIL = "x' OR 'a'='a"


def film(f, S):
    # ---- 1. the web application and its database
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    f.draw(S.laptop(220, 470, 330), gid="browser")
    f.at(1, "form")
    f.write("Emma", 220, 338, 42, gid="field_text", align="center")
    f.at(2, "application")
    f.draw(S.arrow((396, 380), (522, 380)), gid="to_server")
    f.draw(S.server(610, 510, 160, 270), gid="server")
    f.at(3, "builds")
    f.draw(S.arrow((702, 380), (958, 380)), gid="to_db")
    f.write("SQL query", 830, 330, 30, gid="query_label", align="center")
    f.at(3, "database")
    f.write("web app", 610, 526, 30, gid="server_label", align="center")
    f.draw(S.database(1090, 380, 220, 270), gid="db")
    f.write("database", 1090, 528, 30, gid="db_label", align="center")
    f.at(5, "rights")
    f.write("app's rights", 1090, 196, 30, gid="key_label", color=S.GRAY, align="center")
    f.at(5, "who")
    f.write("who typed it?", 1090, 566, 26, gid="who", color=S.GRAY, align="center")

    # ---- 2. SQL basics
    f.scene()
    f.at(6)
    ty = 130
    tb = f.draw(S.table(40, ty, (284, 284), 130, 2), gid="table")
    f.at(6, "named")
    f.write("title", tb["c0_0"][0], tb["c0_0"][1] + 2, 42, gid="h0", color=S.GRAY)
    f.write("author", tb["c0_1"][0], tb["c0_1"][1] + 2, 42, gid="h1", color=S.GRAY)
    f.at(6, "row")
    f.write("Emma", tb["c1_0"][0], tb["c1_0"][1] + 2, 42, gid="r1a")
    f.write("Austen", tb["c1_1"][0], tb["c1_1"][1] + 2, 42, gid="r1b")
    f.at(7)
    sx = 668
    f.write("SELECT * FROM books", sx, ty + 10, 34, gid="sel1")
    f.at(7, "rows")
    f.write("WHERE author = 'Austen'", sx, ty + 74, 34, gid="sel2")
    f.at(7, "condition")
    f.draw(S.check(638, ty + 195, 40, color=S.RED), gid="match")
    f.at(8, "UPDATE")
    f.write("UPDATE ... WHERE ...", sx, ty + 330, 34, gid="upd")
    f.at(9)
    lx = sx + f.tw("WHERE author = ", 34)
    f.draw(S.underline(lx - 2, sx + f.tw("WHERE author = 'Austen'", 34) + 4, ty + 122), gid="lit_line")
    f.write("string literal", sx + f.tw("WHERE author = 'Austen'", 34), ty + 138, 30, gid="lit", color=S.GRAY,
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
    f.at(10, "input")
    f.draw(S.person(110, 600, 230, pose="type_r", face="happy", facing=1), gid="user3")
    emma = f.card("Emma", 220, 440, z, gid="emma")
    f.at(11, "developer")
    f.draw(S.brace(60, qe, qy + 62, color=S.GRAY), gid="code_brace")
    f.write("code", (60 + qe) / 2, qy + 90, 30, gid="code_label", color=S.GRAY, align="center")
    f.at(12, "slot")
    f.write("you", 110, 330, 30, gid="user3_label", align="center")
    f.draw(S.box(s0, qy - 18, slot_w, z + 36, role="detail", color=S.GRAY), gid="slot")
    f.drag(emma, to=(s0 + slot_w / 2, qy + 0.5 * z), dur=1.1)
    f.at(13, "Emma")
    f.draw(S.brace(s0, s0 + slot_w, qy + 70, color=S.GRAY), gid="val_brace")
    f.write("one value", s0 + slot_w / 2, qy + 98, 30, gid="val_label", color=S.GRAY, align="center")
    f.at(14)
    f.draw(S.arrow((s0 + slot_w + 48, qy + 34), (930, 300), bend=-0.1), gid="to_db3")
    f.draw(S.database(1060, 390, 240, 280), gid="db3")
    f.at(15, "see")
    f.write("which part is input?", 1000, 552, 30, gid="which", color=S.GRAY, align="center")

    # ---- 4. a quote ends the value early
    f.scene()
    f.at(16)
    f.draw(S.person(110, 600, 230, pose="type_r", face="sly", hat="beanie", facing=1), gid="att")
    f.write("attacker", 110, 330, 30, gid="att_label", color=S.RED, align="center")
    f.at(16, "types")
    f.write("WHERE title = '", 60, 130, 34, gid="w2")
    qe = 60 + f.tw("WHERE title = '", 34)
    ew = f.tw(EVIL, 34)
    pad = 0.45 * 34
    s0 = qe + 6
    sw = ew + 2 * pad
    f.write("'", s0 + sw + 6, 130, 34, gid="w3")
    f.at(16, "quote")
    evil = f.card(EVIL, 200, 470, 34, gid="evil", box_color=S.RED)
    f.at(17)
    f.drag(evil, to=(s0 + sw / 2, 147), dur=1.2)
    tx = s0 + pad
    f.at(17, "early")
    qx = tx + f.tw("x'", 34) - f.tw("'", 34) / 2
    f.draw(S.circle(qx, 146, 13, 28), gid="quote_ring")
    f.at(18, "follows")
    b0 = tx + f.tw("x' ", 34)
    b1 = s0 + sw + 6 + f.tw("'", 34)
    f.draw(S.brace(b0, b1, 196, color=S.RED), gid="sql_brace")
    f.write("read as SQL", (b0 + b1) / 2, 222, 28, gid="sql_label", color=S.RED, align="center")
    f.at(19, "always")
    f.write("always true", (b0 + b1) / 2, 264, 28, gid="true_label", color=S.RED, align="center")
    f.at(19, "every")
    f.draw(S.table(900, 140, (300,), 70, 3), gid="rows")
    for r in range(3):
        f.draw(S.check(1050, 140 + 70 * r + 38, 32, color=S.RED), gid=f"ok{r}")
    f.write("every row", 1050, 366, 30, gid="every", color=S.GRAY, align="center")
    f.at(20, "structure")
    f.write("SQL injection", 760, 480, 46, gid="inj", color=S.RED, align="center")

    # ---- 5. prepared statements, other defences, this lab
    f.scene()
    f.at(21)
    f.write("Prepared statement", 60, 50, 34, gid="p_title")
    f.draw(S.underline(56, 60 + f.tw("Prepared statement", 34) + 8, 94, color=S.GRAY), gid="p_line")
    f.at(22)
    f.write("WHERE title =", 60, 140, 36, gid="pq")
    qx = 60 + f.tw("WHERE title = ", 36) + 14
    f.write("?", qx, 140, 36, gid="pq_mark")
    f.at(22, "placeholder")
    f.draw(S.circle(qx + f.tw("?", 36) / 2, 158, 19, 30), gid="ph_ring")
    f.at(23, "fixes")
    f.draw(S.lock(qx + 92, 150, 46), gid="p_lock")
    f.write("fixed", qx + 128, 140, 26, gid="p_fixed", color=S.GRAY)
    f.at(24)
    f.card(EVIL, 74, 268, 30, gid="pv")
    f.at(24, "never")
    f.write("only a value", 74 + f.tw(EVIL, 30) + 40, 268, 26, gid="pv_note", color=S.GRAY)
    f.at(25)
    f.write("also: escaping, validation,", 60, 420, 30, gid="d1")
    f.write("least privilege", 60, 474, 30, gid="d2")
    f.at(26)
    f.write("This lab", 820, 50, 34, gid="l_title")
    f.draw(S.underline(816, 820 + f.tw("This lab", 34) + 8, 94, color=S.GRAY), gid="l_line")
    f.at(26, "admin")
    f.write("log in as admin", 820, 150, 32, gid="l1")
    f.at(27)
    f.write("change salaries", 820, 240, 32, gid="l2")
    f.at(27, "fix")
    f.write("fix the code", 820, 330, 32, gid="l3")
