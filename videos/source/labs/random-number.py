"""Pseudo Random Number Generation: why keys need randomness, PRNGs and seeds, time seeds, entropy, CSPRNGs.

Source: labs/random-number/learn.md (concepts) and tasks/ (what the lab asks; Task 2's file time is
2018-04-17 23:08:49 New York time, Unix time 1524020929).
"""
TITLE = "Pseudo Random Number Generation Lab"
POSTER = 3          # the time-seeded key, guessed

LINES = [
    "Programs that make encryption keys need random numbers.",           # 0
    "If an attacker can guess the numbers,",                             # 1
    "the attacker can guess the keys.",                                  # 2
    "True random numbers come from physical events,",                    # 3
    ("like electrical noise or key-press timing.",
     "like electrical noise, or key press timing."),                     # 4
    "Software alone cannot make them,",                                  # 5
    "so it uses a pseudo-random number generator, or PRNG.",             # 6
    "It computes each number from a state, then updates it.",           # 7
    "The seed sets the starting state,",                                 # 8
    "so the same seed always gives the same numbers.",                   # 9
    "A key is then only as hard to guess as its seed.",                  # 10
    "Sixteen bytes look like a 128-bit key,",                            # 11
    "but a million seeds give at most a million keys.",                  # 12
    "A common seed is Unix time, the seconds since 1970.",               # 13
    "But the time is not secret.",                                       # 14
    "Knowing roughly when a key was made",                               # 15
    "narrows its seed to a small set you can try.",                      # 16
    "Entropy is how hard a value is to guess, in bits:",                 # 17
    ("n bits are as hard to guess as n coin flips.",
     "N bits are as hard to guess as N coin flips."),                    # 18
    "Linux gathers it from key presses, interrupts",                     # 19
    "and disk requests.",                                                # 20
    "It mixes them into an entropy pool.",                               # 21
    ("/dev/random and /dev/urandom give out bytes made from it.",
     "dev random and dev U random give out bytes made from it."),        # 22
    "Keys need a cryptographically secure PRNG,",                        # 23
    "whose earlier output does not help predict the next bit.",          # 24
    "With rand, a run of output can predict the rest.",                  # 25
    "In this lab you break a clock-seeded key,",                         # 26
    "then study the kernel's entropy and its random devices.",           # 27
]


def bolt(S, x, y, s=64):
    """A lightning bolt: an interrupt."""
    pts = [(x + 0.16 * s, y - 0.5 * s), (x - 0.16 * s, y + 0.04 * s), (x + 0.10 * s, y + 0.02 * s), (x - 0.14 * s, y + 0.5 * s)]
    return S.Shape([S.P(pts, "object")])


def pool(S, cx, cy, rx, ry):
    """The entropy pool: a wide basin with a stir inside."""
    rim = S.P(S.circle_path(cx, cy, rx, ry, start=-90, sweep=364), "object")
    return S.Shape([rim]) + S.arc_arrow(cx, cy + 4, rx * 0.42, 200, 500, head=12, ry=ry * 0.40)


def film(f, S):
    RED, GRAY = S.RED, S.GRAY

    # ---- 1. keys need random numbers; guess them and you have the key
    f.scene()
    f.at(0)
    f.title()
    f.at(1)
    f.draw(S.dice(230, 360, 230, n=5), gid="dice1", speed=1.6)
    f.draw(S.arrow((372, 360), (520, 360)), gid="a1")
    f.draw(S.key(690, 356, 340), gid="key1", speed=1.6)
    f.at(1, "attacker")
    f.draw(S.person(1130, 600, 320, pose="hold_l", face="sly", hat="beanie", facing=-1), gid="att", speed=1.5)
    f.at(1, "numbers")
    f.draw(S.circle(230, 360, 156, 150), gid="guess_ring", speed=1.5)
    f.at(2, "attacker")
    f.write("attacker", 1130, 214, 34, gid="att_l", color=RED, align="center")
    f.at(2, "keys")
    f.draw(S.key(980, 410, 150, color=RED), gid="key2")

    # ---- 2. physical randomness vs a PRNG: state, update, seed
    f.scene()
    f.at(3)
    f.write("physical", 60, 46, 32, gid="phys")
    f.at(3, "events")
    f.draw(S.wave(60, 300, 168, amp=32, periods=5), gid="noise")
    f.at(4, "key")
    f.draw(S.cbox(400, 168, 100, 92), gid="keycap")
    f.write("A", 400, 152, 36, gid="keycap_a", align="center")
    f.draw(S.clock(540, 168, 52), gid="kclock")
    f.at(5)
    f.write("software", 740, 46, 32, gid="sw")
    f.draw(S.gear(796, 170, 62), gid="sw_gear")
    f.at(5, "them")
    f.draw(S.arrow((876, 170), (966, 170)), gid="sw_arrow")
    d = f.draw(S.dice(1054, 170, 100, n=3), gid="sw_dice")
    f.draw(S.strike(d, pad=8), gid="sw_x")

    f.at(6, "pseudo")
    f.draw(S.box(390, 290, 500, 290), gid="prng", speed=1.4)
    f.at(6, "PRNG")
    f.write("PRNG", 640, 310, 36, gid="prng_t", align="center")
    f.at(7, "computes")
    f.draw(S.arrow((902, 404), (980, 388)), gid="out1_a")
    f.write("41  7  93", 1000, 368, 34, gid="out1")
    f.at(7, "state")
    f.card("state", 640, 430, 32, gid="state", align="center")
    f.at(7, "updates")
    f.draw(S.arc_arrow(640, 448, 124, 200, 520, ry=66), gid="update")
    f.at(8, "seed")
    c1 = f.card("seed 42", 70, 378, 32, gid="seed1")
    f.draw(S.arrow((f.box(c1)[2] + 12, 396), (376, 410)), gid="seed1_a")
    f.at(9, "same")
    c2 = f.card("seed 42", 70, 492, 32, gid="seed2")
    f.draw(S.arrow((f.box(c2)[2] + 12, 508), (376, 480)), gid="seed2_a")
    f.at(9, "gives")
    f.draw(S.arrow((902, 476), (980, 500)), gid="out2_a")
    f.write("41  7  93", 1000, 484, 34, gid="out2", color=RED)

    # ---- 3. a key is only as strong as its seed; the time is a guessable seed
    f.scene()
    f.at(10)
    f.write("seed", 240, 60, 30, gid="slot_l", color=GRAY, align="center")
    f.draw(S.box(80, 108, 320, 88), gid="slot", speed=1.5)
    f.at(10, "hard")
    f.draw(S.arrow((414, 152), (488, 152)), gid="s_a1")
    f.draw(S.cbox(610, 152, 230, 120), gid="g3", speed=1.4)
    f.write("PRNG", 610, 136, 36, gid="g3_t", align="center")
    f.draw(S.arrow((734, 152), (820, 152)), gid="s_a2")
    f.draw(S.key(950, 146, 220), gid="key3", speed=1.2)
    f.at(11, "128")
    f.write("128-bit?", 1074, 112, 30, gid="k128", color=GRAY)
    f.at(12, "million")
    f.write("1 million seeds", 240, 228, 30, gid="m_seeds", color=RED, align="center")
    f.at(12, "most")
    f.write("1 million keys", 950, 228, 30, gid="m_keys", color=RED, align="center")

    f.at(13)
    f.draw(S.clock(120, 446, 74), gid="clock3", speed=1.3)
    f.write("Unix time", 230, 346, 34, gid="unix_l")
    f.at(13, "seconds")
    tcard = f.card("1524020929", 244, 418, 32, gid="tval")
    f.write("since 1970", 230, 488, 28, gid="since", color=GRAY)
    f.at(14)
    f.draw(S.arrow((600, 486), (1236, 486), head=14), gid="timeline", speed=1.6)
    f.draw(S.line((1140, 468), (1140, 504), role="detail"), gid="tick")
    f.draw(S.document(1140, 552, 76, 96, lines=2), gid="file")
    f.at(14, "secret")
    f.write("not secret", 230, 544, 32, gid="notsecret", color=RED)
    f.at(15)
    f.draw(S.brace(750, 1138, 452), gid="window", speed=1.4)
    f.write("2 hours = 7200 seeds", 944, 396, 30, gid="w_l", color=RED, align="center")
    f.at(16, "seed")
    f.drag(tcard, to=(240, 152), dur=1.2)
    f.draw(S.check(950, 64, 40), gid="found")

    # ---- 4. entropy, and where the kernel gets it
    f.scene()
    f.at(17)
    f.write("Entropy", 60, 44, 36, gid="ent_h")
    f.at(17, "guess")
    for i, side in enumerate("HTH"):
        cx = 340 + i * 92
        f.draw(S.ring(cx, 66, 36, seed=i), gid=f"coin{i}")
        f.write(side, cx, 52, 30, gid=f"coin{i}_s", align="center")
    f.at(18)
    f.write("n bits = n coin flips", 630, 50, 30, gid="ent_n", color=GRAY)

    f.at(19, "key")
    f.draw(S.cbox(110, 232, 96, 88), gid="src_key", speed=1.3)
    f.write("A", 110, 216, 34, gid="src_key_a", align="center")
    f.write("keys", 186, 216, 32, gid="src_key_l", color=GRAY)
    f.at(19, "interrupts")
    f.draw(bolt(S, 110, 380, 110), gid="src_irq")
    f.write("interrupts", 186, 364, 32, gid="src_irq_l", color=GRAY)
    f.at(20, "disk")
    f.draw(S.database(110, 530, 90, 104), gid="src_disk", speed=1.3)
    f.write("disks", 186, 514, 32, gid="src_disk_l", color=GRAY)
    f.at(21)
    f.draw(S.vbrace(440, 180, 580, depth=28), gid="in_brace", speed=1.5)
    f.draw(S.arrow((484, 380), (560, 380)), gid="in_a")
    f.draw(pool(S, 740, 384, 170, 84), gid="pool", speed=1.5)
    f.at(21, "pool")
    f.write("entropy pool", 740, 494, 34, gid="pool_l", align="center")
    f.at(22)
    f.draw(S.arrow((914, 352), (980, 284), bend=0.08), gid="out_r")
    f.write("/dev/random", 966, 236, 34, gid="dr")
    f.at(22, "U")
    f.draw(S.arrow((914, 416), (980, 484), bend=-0.08), gid="out_u")
    f.write("/dev/urandom", 950, 490, 32, gid="du")

    # ---- 5. generators for keys (right, so the pen starts near where scene 4 ended), and this lab
    f.scene()
    f.at(23)
    f.draw(S.shield(740, 196, 170), gid="cs_icon", speed=1.6)
    f.write("CSPRNG", 864, 116, 40, gid="cs")
    f.at(24, "earlier")
    f.write("0 1 1 0 1", 864, 206, 40, gid="cs_bits")
    f.at(24, "predict")
    f.write("?", 864 + f.tw("0 1 1 0 1", 40) + 28, 206, 40, gid="cs_next", color=RED)
    f.at(25, "rand")
    f.draw(S.eye(740, 470, 170), gid="rand_icon", speed=1.6)
    f.write("rand", 864, 396, 40, gid="rand")
    f.at(25, "run")
    f.write("0 1 1 0 1", 864, 486, 40, gid="r_bits")
    f.at(25, "predict")
    f.write("1 0 0", 864 + f.tw("0 1 1 0 1", 40) + 28, 486, 40, gid="r_next", color=RED)

    f.at(26)
    f.write("This lab", 60, 64, 38, gid="lab_h")
    f.draw(S.underline(56, 60 + f.tw("This lab", 38) + 8, 114, color=GRAY), gid="lab_line")
    f.at(26, "break")
    f.write("1  clock-seeded key", 60, 206, 36, gid="t1")
    f.at(27, "kernel")
    f.write("2  kernel entropy", 60, 346, 36, gid="t2")
    f.at(27, "random")
    f.write("3  random devices", 60, 486, 36, gid="t3")
