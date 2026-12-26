"""CSRF, in Chinese: the English storyboard's layout (../csrf.py), Chinese words.

Source: labs/csrf/learn.md (concepts) and tasks/ (what the lab asks).
The running example is learn.md's bank that moves money on a GET request; the lab's own Elgg requests are left for the student.
"""
TITLE = "跨站请求伪造（CSRF）攻击实验"
POSTER = 4          # the attacker's page makes the customer's browser send the bank a request with the bank's cookie

URL = "bank.com/pay?to=eve&amt=500"

# One caption cue per entry: "text", or ("caption", "spoken") where the voice needs a different spelling.
LINES = [
    "在这个实验里，你要用跨站请求伪造攻击 Elgg。",                     # 0
    "登录时，网站会给你的浏览器一个会话 Cookie，",                     # 1
    "一个随机值，服务器把它和你的账户关联起来。",                      # 2
    "每个带着它的请求，都算你发的。",                                  # 3
    "浏览器按请求发往哪里来挑选 Cookie，",                             # 4
    "而不是看哪个网页引发了它。",                                      # 5
    "一个网页可以让你的浏览器向任何网站发请求。",                      # 6
    "它的图片会用 GET 请求去获取，不管指向哪里。",                     # 7
    "表单会发 GET 或 POST 请求，",                                     # 8
    "而脚本可以提交它，不用你点击。",                                # 9
    "这样的请求是跨站的：由另一个网站的网页发出。",                    # 10
    "伪造的请求，来自受害者自己的浏览器，",                            # 11
    "带着受害者的 Cookie，而且地址和参数",                             # 12
    "也跟网站自己发出的请求完全一样。",                                # 13
    "只检查 Cookie 的服务器分不清这两者，",                            # 14
    "于是就当成受害者本人发的来处理。",                                # 15
    "假设一家银行凭这样一个请求转账。",                                # 16
    "攻击者的网页里放了一张图片，地址就是它。",                        # 17
    "已登录的客户打开这个网页时，浏览器就去获取它，",                  # 18
    "还带上银行的 Cookie，钱就转走了。",                               # 19
    "攻击者从来不知道这个 Cookie：是浏览器加上的。",                   # 20
    "防御：在网站自己的表单里放一个秘密令牌，",                        # 21
    "伪造的请求没有它，",                                              # 22
    ("还有 SameSite Cookie，以及检查 Origin 头部。", "还有 Same Site Cookie，以及检查 Origin 头部。"),  # 23
    "在这个实验里，你要伪造 Elgg 的请求，",                            # 24
    ("再试试它的秘密令牌和 SameSite Cookie。", "再试试它的秘密令牌和 Same Site Cookie。"),            # 25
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
    f.at(1, "会话")
    f.draw(S.cookie(820, 300, 34), gid="ck")
    f.write("7f3a9c", 866, 284, 30, gid="ck_id")
    f.at(2)
    f.drag(["ck", "ck_id"], to=lap["screen"], dur=1.1)
    f.at(2, "关联")
    f.write("7f3a9c = 你", 1040, 556, 30, gid="link", color=S.GRAY, align="center")
    f.at(3)
    f.draw(S.arrow((450, 410), (945, 410)), gid="req")
    f.draw(S.cookie(565, 384, 18), gid="ck_small")
    f.write("请求", 597, 362, 30, gid="req_label")
    f.at(3, "算")
    f.draw(S.check(1178, 380, 36), gid="ok_req")
    f.at(4, "哪里")
    f.write("发往 bank.com", 700, 430, 30, gid="dest", align="center")
    f.at(5)
    f.write("来自任何网页", 700, 476, 30, gid="anypage", color=S.GRAY, align="center")

    # ---- 2. cross-site requests
    f.scene()
    f.at(6)
    bx, by = page(f, S, 360, 320, 560, 500, "other.com", "other")
    f.at(6, "网站")
    f.draw(S.server(1120, 460, 170, 280), gid="bank2")
    f.at(7, "图片")
    f.draw(S.box(bx + 10, by + 10, 160, 110, role="detail"), gid="img")
    f.at(7, "GET")
    f.draw(S.arrow((bx + 190, by + 64), (1030, 250), bend=-0.08), gid="img_req")
    f.write("GET", 800, 134, 30, gid="get1")
    f.at(7, "指向")
    f.write("bank.com", 1120, 476, 32, gid="bank2_label", align="center")
    f.at(8)
    fy = by + 190
    f.draw(S.box(bx + 10, fy + 40, 240, 44, role="detail"), gid="field0")
    f.card("发送", bx + 286, fy + 64, 30, gid="send")
    f.at(8, "POST")
    f.draw(S.arrow((bx + 400, fy + 80), (1030, 390), bend=0.05), gid="form_req")
    f.write("GET 或 POST", 790, 412, 30, gid="post1", align="center")
    f.at(9, "脚本")
    f.write("<script>", bx + 10, by + 330, 34, gid="scr")
    f.draw(S.arrow((bx + 170, by + 344), (bx + 320, fy + 118), bend=-0.3, color=S.GRAY), gid="submit")
    f.at(9, "点击")
    f.write("不用点击", bx + 330, by + 334, 30, gid="noclick", color=S.GRAY)
    f.at(10, "跨站")
    f.write("跨站", 820, 290, 38, gid="xsite", align="center")

    # ---- 3. a forged request looks like a real one
    f.scene()
    f.at(11)
    f.draw(S.laptop(190, 440, 300), gid="lap3")
    f.draw(S.server(1110, 470, 170, 280), gid="bank3")
    f.write("bank.com", 1110, 486, 30, gid="bank3_label", align="center")
    f.at(11, "来自")
    f.draw(S.envelope(410, 420, 120, 78, color=S.RED), gid="env_f")
    f.write("攻击者的网页", 410, 476, 30, gid="forged_label", color=S.RED, align="center")
    f.at(12)
    f.draw(S.cookie(410, 420, 20), gid="ck_f")
    f.write("受害者", 190, 454, 30, gid="lap3_label", align="center")
    f.at(12, "而且")
    f.draw(S.arrow((350, 280), (1015, 290), bend=-0.05, color=S.GRAY), gid="r_path")
    f.draw(S.envelope(670, 266, 120, 78), gid="env_r")
    f.draw(S.cookie(670, 266, 20), gid="ck_r")
    f.at(13)
    f.write("银行的网页", 670, 168, 30, gid="real_label", color=S.GRAY, align="center")
    f.at(13, "一样")
    f.write("一样", 670, 328, 30, gid="same", color=S.GRAY, align="center")
    f.at(14)
    f.drag(["env_f", "ck_f", "forged_label"], to=(720, 450), dur=1.2)
    f.at(14, "分")
    f.draw(S.arrow((350, 410), (1015, 400)), gid="f_path")
    f.write("?", 1222, 210, 50, gid="q", color=S.GRAY)
    f.at(15)
    f.write("当成受害者", 1110, 530, 30, gid="as_victim", color=S.RED, align="center")

    # ---- 4. the bank example
    f.scene()
    f.at(16)
    z = 30
    uw = f.tw(URL, z)
    x0, y0, pw, ph = 40, 90, uw + 80, 220
    f.write(URL, x0 + 40, y0 + 112, z, gid="url")
    f.at(17)
    f.draw(S.box(x0, y0, pw, ph, r=7, color=S.RED), gid="apage")
    f.at(17, "图片")
    f.write('<img src="', x0 + 22, y0 + 44, z, gid="tag_a", color=S.RED)
    f.write('">', x0 + 40 + uw + 4, y0 + 112, z, gid="tag_b", color=S.RED)
    f.draw(S.server(1155, 360, 160, 280), gid="bank4")
    f.write("bank.com", 1155, 376, 30, gid="bank4_label", align="center")
    ax0, ax1, ay = x0 + pw + 12, 1062, 200
    f.at(18, "客户")
    f.draw(S.person(640, 600, 230, pose="stand", face="happy"), gid="cust")
    f.write("客户", 640, 312, 30, gid="cust_label", align="center")
    f.at(18, "获取")
    f.draw(S.arrow((ax0, ay), (ax1, ay), color=S.RED), gid="fetch")
    f.at(19, "Cookie")
    f.draw(S.cookie((ax0 + ax1) / 2, ay, 22), gid="ck4")
    f.at(19, "钱")
    f.write("500 给 eve", 1155, 418, 28, gid="moved", color=S.RED, align="center")
    f.at(20)
    f.draw(S.person(150, 600, 230, pose="shrug", face="sly", hat="beanie"), gid="att")
    f.write("攻击者", 232, 438, 30, gid="att_label", color=S.RED)
    f.at(20, "浏览器")
    f.write("浏览器加上的", (ax0 + ax1) / 2, ay + 32, 26, gid="added", color=S.GRAY, align="center")

    # ---- 5. defences, this lab
    f.scene()
    f.at(21)
    f.write("防御", 60, 48, 36, gid="d_title")
    f.draw(S.underline(56, 60 + f.tw("防御", 36) + 8, 96, color=S.GRAY), gid="d_line")
    f.at(21, "放")
    f.write("秘密令牌", 60, 150, 34, gid="d1")
    f.draw(S.key(60 + f.tw("秘密令牌", 34) + 70, 172, 80), gid="d1_key")
    f.at(22)
    f.write("伪造的请求没有它", 60, 214, 28, gid="d1_note", color=S.GRAY)
    f.at(23)
    f.write("SameSite Cookie", 60, 330, 34, gid="d2")
    f.at(23, "检查")
    f.write("检查 Origin", 60, 450, 34, gid="d3")
    f.at(24)
    f.write("本实验", 800, 48, 36, gid="l_title")
    f.draw(S.underline(796, 800 + f.tw("本实验", 36) + 8, 96, color=S.GRAY), gid="l_line")
    f.at(24, "伪造")
    f.write("伪造 GET、POST", 800, 150, 34, gid="l1")
    f.at(25, "秘密")
    f.write("秘密令牌", 800, 270, 34, gid="l2")
    f.at(25, "Same")
    f.write("SameSite Cookie", 800, 390, 34, gid="l3")
