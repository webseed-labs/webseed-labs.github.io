"""CSRF: session cookies, cross-site requests, forged requests, the bank example, defences.

Source: labs/csrf/learn.md (concepts) and tasks/ (what the lab asks).
The running example is learn.md's bank that moves money on a GET request; the lab's own Elgg requests are left for the student.
"""
TITLE = "Cross-Site Request Forgery (CSRF) Attack Lab"
POSTER = 4          # the attacker's page makes the customer's browser send the bank a request with the bank's cookie

URL = "bank.com/pay?to=eve&amt=500"

# Captions use the caption font, which has no < > = & (those appear only on the board).
LINES = [
    "In this lab you attack Elgg with cross-site request forgery.",        # 0
    "At login, the site gives your browser a session cookie,",             # 1
    "a random value that the server links to your account.",               # 2
    "Every request that carries it counts as yours.",                      # 3
    "The browser picks a request's cookies by where it goes,",             # 4
    "not by which page caused it.",                                        # 5
    "A page can make your browser send requests to any site.",             # 6
    "Its images are fetched with GET requests, wherever they point.",      # 7
    "A form sends a GET or POST request,",                                 # 8
    "and a script can submit it with no click from you.",                  # 9
    "Such a request is cross-site: another site's page sent it.",          # 10
    "A forged request comes from the victim's own browser,",               # 11
    "with their cookie, and the same address and parameters",              # 12
    "as the site's own requests.",                                         # 13
    "A server that checks only the cookie cannot tell them apart,",        # 14
    "so it acts as if the victim had sent it.",                            # 15
    "Say a bank moves money on a request like this one.",                  # 16
    "The attacker's page holds an image with that address.",               # 17
    "When a logged-in customer opens it, the browser fetches it,",         # 18
    "adding the bank's cookie, so the money moves.",                       # 19
    "The attacker never learns the cookie: the browser adds it.",          # 20
    "Defences: a secret token in the site's own forms,",                   # 21
    "which forged requests lack,",                                         # 22
    ("SameSite cookies, and checking the Origin header.",
     "Same-site cookies, and checking the Origin header."),                # 23
    "In this lab you forge Elgg requests,",                                # 24
    ("then try its secret tokens and SameSite cookies.",
     "then try its secret tokens and same-site cookies."),                 # 25
]


def page(f, S, cx, cy, w, h, url, gid, color=None):
    """A browser page: a box with an address bar holding url. Lighter to draw than S.window. Returns the body's top-left."""
    color = color or S.INK
    x0, y0 = cx - w / 2, cy - h / 2
    f.draw(S.box(x0, y0, w, h, r=7, color=color) + S.line((x0 + 2, y0 + 34), (x0 + w - 2, y0 + 34), role="detail",
                                                          color=color), gid=gid)
    f.write(url, x0 + 14, y0 + 8, 20, gid=gid + "_url", color=color)
    return x0 + 16, y0 + 48


def film(f, S):
    # ---- 1. session cookies, picked by destination
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    lap = f.draw(S.laptop(240, 500, 380), gid="lap")
    f.draw(S.server(1040, 500, 170, 280), gid="bank")
    f.write("bank.com", 1040, 516, 30, gid="bank_label", align="center")
    f.at(1, "session")
    f.draw(S.cookie(820, 300, 34), gid="ck")
    f.write("7f3a9c", 866, 284, 30, gid="ck_id")
    f.at(2)
    f.drag(["ck", "ck_id"], to=lap["screen"], dur=1.1)
    f.at(2, "links")
    f.write("7f3a9c = you", 1040, 558, 30, gid="link", color=S.GRAY, align="center")
    f.at(3)
    f.draw(S.arrow((450, 410), (945, 410)), gid="req")
    f.draw(S.cookie(565, 384, 18), gid="ck_small")
    f.write("request", 597, 366, 30, gid="req_label")
    f.at(3, "yours")
    f.draw(S.check(1178, 380, 36), gid="ok_req")
    f.at(4, "where")
    f.write("to bank.com", 700, 432, 30, gid="dest", align="center")
    f.at(5)
    f.write("from any page", 700, 476, 30, gid="anypage", color=S.GRAY, align="center")

    # ---- 2. cross-site requests
    f.scene()
    f.at(6)
    bx, by = page(f, S, 360, 320, 560, 500, "other.com", "other")
    f.at(6, "site")
    f.draw(S.server(1120, 460, 170, 280), gid="bank2")
    f.at(7, "fetched")
    f.draw(S.box(bx + 10, by + 10, 160, 110, role="detail"), gid="img")
    f.at(7, "GET")
    f.draw(S.arrow((bx + 190, by + 64), (1030, 250), bend=-0.08), gid="img_req")
    f.write("GET", 800, 134, 30, gid="get1")
    f.at(7, "point")
    f.write("bank.com", 1120, 476, 32, gid="bank2_label", align="center")
    f.at(8)
    fy = by + 190
    f.draw(S.box(bx + 10, fy + 40, 240, 44, role="detail"), gid="field0")
    f.card("Send", bx + 286, fy + 64, 30, gid="send")
    f.at(8, "POST")
    f.draw(S.arrow((bx + 400, fy + 80), (1030, 390), bend=0.05), gid="form_req")
    f.write("GET or POST", 790, 412, 30, gid="post1", align="center")
    f.at(9, "script")
    f.write("<script>", bx + 10, by + 330, 34, gid="scr")
    f.draw(S.arrow((bx + 170, by + 344), (bx + 320, fy + 118), bend=-0.3, color=S.GRAY), gid="submit")
    f.at(9, "click")
    f.write("no click", bx + 350, by + 336, 30, gid="noclick", color=S.GRAY)
    f.at(10)
    f.write("cross-site", 820, 296, 38, gid="xsite", align="center")

    # ---- 3. a forged request looks like a real one
    f.scene()
    f.at(11)
    f.draw(S.laptop(190, 440, 300), gid="lap3")
    f.draw(S.server(1110, 470, 170, 280), gid="bank3")
    f.at(11, "forged")
    f.write("bank.com", 1110, 486, 30, gid="bank3_label", align="center")
    f.draw(S.envelope(410, 420, 120, 78, color=S.RED), gid="env_f")
    f.write("attacker's page", 410, 478, 30, gid="forged_label", color=S.RED, align="center")
    f.at(12)
    f.draw(S.cookie(410, 420, 20), gid="ck_f")
    f.write("victim", 190, 456, 30, gid="lap3_label", align="center")
    f.at(12, "same")
    f.draw(S.arrow((350, 280), (1015, 290), bend=-0.05, color=S.GRAY), gid="r_path")
    f.draw(S.envelope(670, 266, 120, 78), gid="env_r")
    f.draw(S.cookie(670, 266, 20), gid="ck_r")
    f.at(13)
    f.write("bank's page", 670, 174, 30, gid="real_label", color=S.GRAY, align="center")
    f.at(13, "own")
    f.write("same", 670, 330, 30, gid="same", color=S.GRAY, align="center")
    f.at(14)
    f.drag(["env_f", "ck_f", "forged_label"], to=(720, 450), dur=1.2)
    f.at(14, "apart")
    f.draw(S.arrow((350, 410), (1015, 400)), gid="f_path")
    f.write("?", 1222, 210, 50, gid="q", color=S.GRAY)
    f.at(15)
    f.write("as the victim", 1110, 532, 30, gid="as_victim", color=S.RED, align="center")

    # ---- 4. the bank example
    f.scene()
    f.at(16)
    z = 30
    uw = f.tw(URL, z)
    x0, y0, pw, ph = 40, 90, uw + 80, 220
    f.write(URL, x0 + 40, y0 + 112, z, gid="url")
    f.at(17)
    f.draw(S.box(x0, y0, pw, ph, r=7, color=S.RED), gid="apage")
    f.at(17, "image")
    f.write('<img src="', x0 + 22, y0 + 44, z, gid="tag_a", color=S.RED)
    f.write('">', x0 + 40 + uw + 4, y0 + 112, z, gid="tag_b", color=S.RED)
    f.draw(S.server(1155, 360, 160, 280), gid="bank4")
    f.write("bank.com", 1155, 376, 30, gid="bank4_label", align="center")
    ax0, ax1, ay = x0 + pw + 12, 1062, 200
    f.at(18, "customer")
    f.draw(S.person(640, 600, 230, pose="stand", face="happy"), gid="cust")
    f.write("customer", 640, 330, 30, gid="cust_label", align="center")
    f.at(18, "fetches")
    f.draw(S.arrow((ax0, ay), (ax1, ay), color=S.RED), gid="fetch")
    f.at(19, "cookie")
    f.draw(S.cookie((ax0 + ax1) / 2, ay, 22), gid="ck4")
    f.at(19, "money")
    f.write("500 to eve", 1155, 418, 28, gid="moved", color=S.RED, align="center")
    f.at(20)
    f.draw(S.person(150, 600, 230, pose="shrug", face="sly", hat="beanie"), gid="att")
    f.write("attacker", 232, 440, 30, gid="att_label", color=S.RED)
    f.at(20, "browser")
    f.write("browser adds it", (ax0 + ax1) / 2, ay + 34, 26, gid="added", color=S.GRAY, align="center")

    # ---- 5. defences, this lab
    f.scene()
    f.at(21)
    f.write("Defences", 60, 50, 36, gid="d_title")
    f.draw(S.underline(56, 60 + f.tw("Defences", 36) + 8, 96, color=S.GRAY), gid="d_line")
    f.at(21, "token")
    f.write("secret token", 60, 150, 34, gid="d1")
    f.draw(S.key(60 + f.tw("secret token", 34) + 70, 172, 80), gid="d1_key")
    f.at(22)
    f.write("forged requests lack it", 60, 210, 28, gid="d1_note", color=S.GRAY)
    f.at(23)
    f.write("SameSite cookies", 60, 330, 34, gid="d2")
    f.at(23, "checking")
    f.write("Origin check", 60, 450, 34, gid="d3")
    f.at(24)
    f.write("This lab", 800, 50, 36, gid="l_title")
    f.draw(S.underline(796, 800 + f.tw("This lab", 36) + 8, 96, color=S.GRAY), gid="l_line")
    f.at(24, "forge")
    f.write("forge GET, POST", 800, 150, 34, gid="l1")
    f.at(25, "secret")
    f.write("secret tokens", 800, 270, 34, gid="l2")
    f.at(25, "same")
    f.write("SameSite cookies", 800, 390, 34, gid="l3")
