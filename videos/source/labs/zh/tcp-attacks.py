"""TCP/IP attacks, in Chinese: the English storyboard's layout (../tcp-attacks.py), Chinese words.

Source: labs/tcp-attacks/learn.md (concepts), intro.md and tasks/ (what the lab asks).
"""
TITLE = "TCP/IP 攻击实验"
POSTER = 4          # hijack and reverse shell

LINES = [
    "在这个实验里，你要攻击 TCP。",                                   # 0
    "一个连接由两个 IP 地址和两个端口来标识。",                       # 1
    "双方都从一个难以猜到的起点给字节编号。",                         # 2
    "三次握手建立连接：",                                             # 3
    "客户端发 SYN，服务器回 SYN-ACK，客户端再发 ACK。",               # 4
    "在最后那个 ACK 到来之前，连接是半开的，",                        # 5
    "存放在服务器上一个很小的队列里。",                               # 6
    "SYN 洪泛用伪造的源地址发送大量 SYN。",                           # 7
    "SYN-ACK 都发到了别处，也没有 ACK 回来。",                        # 8
    "队列一满，真正的客户端就连不上了。",                             # 9
    "复位报文，也就是 RST，会立刻终止连接。",                         # 10
    "TCP 只检查它对不对得上：地址、端口，",                           # 11
    "还有接收方会接受的序列号。",                                     # 12
    "局域网上的攻击者能从数据包里读出这些值，",                       # 13
    "再伪造一个 RST。",                                               # 14
    "TLS 和 SSH 也挡不住：RST 直接作用于 TCP 本身。",                 # 15
    "伪造的数据也是同样的道理：",                                     # 16
    "只要编号都对，它就能混进去，",                                   # 17
    "被当作对方发来的下一批字节。",                                   # 18
    "Telnet 把每个字节都当作用户的输入，伪造的也不例外。",            # 19
    "反向 shell 能让攻击者执行很多命令：",                            # 20
    "它是受害者上的一个 shell，主动向外连接，",                       # 21
    "连到攻击者那里，由 netcat 监听。",                               # 22
    "SYN Cookie 让服务器不必保存半开连接，",                          # 23
    "TLS 或 SSH 则会拒绝被注入的字节。",                              # 24
    "在这个实验里，你会对服务器发起 SYN 洪泛，",                      # 25
    "重置并劫持 telnet 会话，",                                       # 26
    "再把劫持变成一个反向 shell。",                                   # 27
]


def pipe(S, x0, x1, y, gap=26):
    """A connection drawn as a pipe: two parallel lines."""
    return S.Shape([S.P([(x0, y - gap / 2), (x1, y - gap / 2 + 1)], "object"),
                    S.P([(x0, y + gap / 2), (x1, y + gap / 2 - 1)], "object")])


def film(f, S):
    # ---- 1. connections, sequence numbers, the handshake
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    f.draw(S.laptop(185, 450, 240), gid="cli")
    f.draw(S.server(1105, 450, 140, 200), gid="srv")
    f.at(1, "和")
    f.write("10.9.0.6:40000", 185, 468, 30, gid="cli_ip", align="center")
    f.at(2)
    f.write("10.9.0.5:23", 1105, 468, 30, gid="srv_ip", align="center")
    f.write("seq 7120", 185, 518, 26, gid="cli_seq", color=S.GRAY, align="center")
    f.write("seq 3391", 1105, 518, 26, gid="srv_seq", color=S.GRAY, align="center")
    f.at(3)
    f.draw(S.arrow((340, 190), (1000, 190)), gid="syn")
    f.write("SYN, seq 7120", 670, 134, 30, gid="syn_l", align="center")
    f.at(4)
    f.draw(S.arrow((1000, 318), (340, 318)), gid="synack")
    f.write("SYN-ACK, seq 3391, ack 7121", 670, 262, 30, gid="synack_l", align="center")
    f.at(4, "再")
    f.draw(S.arrow((340, 446), (1000, 446)), gid="ack")
    f.write("ACK, ack 3392", 670, 390, 30, gid="ack_l", align="center")

    # ---- 2. SYN flooding
    f.scene()
    f.at(5)
    f.draw(S.server(1170, 450, 140, 210), gid="srv2")
    f.at(5, "半")
    q = f.draw(S.table(780, 150, cols=(290,), row_h=62, rows=4), gid="queue", speed=1.3)
    f.write("半开", 925, 90, 32, gid="q_l", align="center")
    f.at(7)
    f.draw(S.person(430, 604, 220, pose="point_r", face="sly", hat="beanie", facing=1), gid="att")
    f.write("攻击者", 336, 426, 32, gid="att_l", color=S.RED, align="right")
    f.at(7, "发送")
    f.draw(S.arrow((530, 470), (766, 352), bend=-0.05, color=S.RED), gid="flood")
    f.write("SYN 1.2.3.4", q["m0_0"][0], q["m0_0"][1] - 15, 30, gid="s1", color=S.RED, align="center")
    f.at(8)
    f.write("SYN 5.6.7.8", q["m1_0"][0], q["m1_0"][1] - 15, 30, gid="s2", color=S.RED, align="center")
    f.write("SYN 9.8.7.6", q["m2_0"][0], q["m2_0"][1] - 15, 30, gid="s3", color=S.RED, align="center")
    f.write("SYN 4.4.2.1", q["m3_0"][0], q["m3_0"][1] - 15, 30, gid="s4", color=S.RED, align="center")
    f.write("满了", 925, 416, 32, gid="full", color=S.RED, align="center")
    f.draw(S.arrow((766, 180), (590, 112), bend=0.1, color=S.GRAY), gid="sa1")
    f.write("?", 552, 84, 36, gid="sa1_q", color=S.GRAY)
    f.write("SYN-ACK", 620, 66, 26, gid="sa_l", color=S.GRAY)
    f.at(9)
    f.draw(S.laptop(170, 340, 220), gid="cli2")
    f.write("客户端", 170, 356, 30, gid="cli2_l", align="center")
    f.draw(S.arrow((300, 262), (766, 262)), gid="cli2_a")
    f.at(9, "连")
    f.draw(S.cross(660, 262, 52), gid="cli2_x")

    # ---- 3. forged resets
    f.scene()
    f.at(10)
    f.draw(S.laptop(170, 250, 236), gid="u1")
    f.write("user1", 170, 264, 32, gid="u1_l", align="center")
    f.draw(S.server(1120, 250, 140, 200), gid="vic")
    f.write("受害者", 1120, 266, 30, gid="vic_l", align="center")
    f.draw(pipe(S, 300, 1044, 180, gap=40), gid="conn", speed=1.6)
    f.at(11)
    pk = f.draw(S.packet(770, 500, 920, 84, header=[0.3, 0.22, 0.22, 0.26]), gid="pk", speed=1.2)
    f.at(11, "地址")
    f.write("地址", pk["f0"][0], 484, 30, gid="pk_a", align="center")
    f.at(11, "端口")
    f.write("端口", pk["f1"][0], 484, 30, gid="pk_p", align="center")
    f.at(12, "序列号")
    f.write("seq", pk["f2"][0], 485, 30, gid="pk_s", align="center")
    f.at(13)
    f.draw(S.person(140, 604, 200, pose="point_r", face="sly", hat="beanie", facing=1), gid="att3")
    f.write("攻击者", 140, 342, 30, gid="att3_l", color=S.RED, align="center")
    f.draw(S.arrow((450, 210), (256, 380), bend=0.1), gid="sniff3")
    f.at(14)
    f.write("RST", pk["f3"][0], 485, 30, gid="pk_r", color=S.RED, align="center")
    f.draw(S.arrow((1110, 450), (1080, 314), bend=0.1, color=S.RED), gid="to_vic")
    f.at(15)
    f.draw(S.lock(600, 180, 84), gid="lock3")
    f.write("TLS 和 SSH", 600, 72, 30, gid="lock3_l", color=S.GRAY, align="center")
    f.at(15, "RST")
    f.draw(S.cross(860, 180, 72), gid="conn_x")

    # ---- 4. session hijacking and a reverse shell
    f.scene()
    f.at(16)
    f.draw(S.laptop(150, 250, 210), gid="u1b")
    f.draw(S.server(760, 256, 120, 180), gid="vicb")
    f.at(16, "同样")
    f.draw(pipe(S, 264, 694, 180, gap=64), gid="connb", speed=2.2)
    inj = f.card("rm notes.txt", 420, 470, 28, gid="inj", color=S.RED, box_color=S.RED)
    f.at(17, "混")
    f.drag(inj, to=(480, 180), dur=1.2)
    f.at(19)
    term = f.draw(S.window(1078, 180, 340, 180, kind="terminal"), gid="term", speed=1.6)
    f.write("$ rm notes.txt", term["body"][0] + 4, term["body"][1] + 18, 30, gid="term_cmd")
    f.draw(S.arrow((834, 180), (900, 180)), gid="to_term")
    f.write("受害者", 760, 272, 30, gid="vicb_l", align="center")
    f.write("user1", 150, 262, 30, gid="u1b_l", align="center")
    f.at(20)
    f.draw(S.person(330, 604, 210, pose="point_r", face="sly", hat="beanie", facing=1), gid="att4")
    f.write("攻击者", 236, 426, 32, gid="att4_l", color=S.RED, align="right")
    f.draw(S.laptop(590, 604, 220), gid="att4_lap")
    f.write("反向 shell", 860, 440, 32, gid="rev_t", color=S.RED)
    f.at(21, "向外")
    f.draw(S.arrow((850, 330), (720, 500), bend=-0.15, color=S.RED), gid="rev")
    f.at(22, "netcat")
    f.write("nc -l 9090", 724, 556, 30, gid="nc")

    # ---- 5. defences, and this lab
    f.scene()
    f.at(23)
    f.write("防御", 60, 46, 34, gid="def_t")
    f.draw(S.underline(56, 60 + f.tw("防御", 34) + 8, 92, color=S.GRAY), gid="def_u")
    f.draw(S.cookie(130, 216, 62), gid="cookie")
    f.write("SYN Cookie", 232, 200, 34, gid="ck")
    f.write("本实验", 680, 46, 34, gid="lab_t")
    f.draw(S.underline(676, 680 + f.tw("本实验", 34) + 8, 92, color=S.GRAY), gid="lab_u")
    f.at(24)
    f.draw(S.lock(130, 430, 116), gid="lock5")
    f.write("TLS 或 SSH", 232, 384, 34, gid="tls")
    inj5 = f.card("rm notes.txt", 248, 448, 28, gid="inj5", color=S.RED, box_color=S.RED)
    f.draw(S.cross(248 + f.tw("rm notes.txt", 28) / 2, 462, 54), gid="inj5_x")
    f.at(25)
    f.write("1  SYN 洪泛", 680, 160, 34, gid="l1")
    f.draw(S.server(1150, 330, 140, 200), gid="l_srv", speed=1.3)
    f.at(26, "劫持")
    f.write("2  重置", 680, 280, 34, gid="l2")
    f.write("3  劫持", 680, 400, 34, gid="l3")
    f.at(27, "反向")
    f.write("4  反向 shell", 680, 520, 34, gid="l4", color=S.RED)
