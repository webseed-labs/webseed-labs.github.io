"""Make medians.json, the Chinese films' handwriting, from Make Me a Hanzi's graphics.txt.

    python3 make_medians.py path/to/graphics.txt > medians.json

graphics.txt (https://github.com/skishore/makemeahanzi) is derived from the Arphic PL KaitiM GB and
UKai fonts, under the Arphic Public License (ARPHICPL.TXT, beside this file). Its section 2a asks
each modified file to say how and when it was changed: medians.json says so in its "_notice" entry.
"""
import json
import sys

NOTICE = ("Derived from Make Me a Hanzi's graphics.txt (https://github.com/skishore/makemeahanzi), which is "
          "derived from the Arphic PL KaitiM GB and Arphic PL UKai fonts and is under the Arphic Public "
          "License (ARPHICPL.TXT, beside this file). Changed on 2026-12-26 by make_medians.py: only each "
          "character's stroke medians are kept, as {character: [[[x, y], ...] per stroke]}, with each "
          "point cut to whole units of the 1024 box; the stroke outlines are dropped.")


def main(path):
    table = {"_notice": NOTICE}
    with open(path, encoding="utf-8") as f:
        for line in f:
            if line.strip():
                entry = json.loads(line)
                table[entry["character"]] = [[[int(x), int(y)] for x, y in stroke] for stroke in entry["medians"]]
    sys.stdout.write(json.dumps(table, ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    main(sys.argv[1])
