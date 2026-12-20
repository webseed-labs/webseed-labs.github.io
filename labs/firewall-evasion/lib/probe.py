#!/usr/bin/env python3
# probe.py ADDR PORT [watch]: connect to a telnet server, read until its login prompt, and (with
# "watch") list the connections hostb1's telnet server gained while this one was open. Run in the
# namespace of the machine the connection starts from, by checks/*.sh. Exit 0 only with the prompt.
#   stdout: "banner", then "new ADDR" for each connection hostb1 gained (watch only)
import socket
import subprocess
import sys
import time

IAC, DONT, DO, WONT, WILL = 255, 254, 253, 252, 251
addr, port = sys.argv[1], int(sys.argv[2])
watch = len(sys.argv) > 3 and sys.argv[3] == "watch"


def peers():
    r = subprocess.run(["ip", "netns", "exec", "hostb1", "ss", "-Htn", "state", "established", "( sport = :23 )"],
                       capture_output=True, text=True, timeout=5)
    found = set()
    for line in r.stdout.splitlines():
        f = line.split()
        if f:
            found.add(f[-1])
    return found


before = peers() if watch else set()
try:
    s = socket.create_connection((addr, port), timeout=2)
except OSError as e:
    print("no connection: %s" % e)
    sys.exit(1)
s.settimeout(0.5)
end = time.time() + 3
seen = b""
buf = b""
while time.time() < end and b"login:" not in seen:
    try:
        chunk = s.recv(512)
    except socket.timeout:
        continue
    if not chunk:
        break
    buf += chunk
    while len(buf) >= 3 and buf[0] == IAC and buf[1] in (DO, WILL):
        s.sendall(bytes([IAC, WONT if buf[1] == DO else DONT, buf[2]]))
        buf = buf[3:]
    i = buf.find(bytes([IAC]))
    seen += buf if i < 0 else buf[:i]
    buf = b"" if i < 0 else buf[i:]
if b"login:" not in seen:
    print("no prompt")
    sys.exit(1)
print("banner")
if watch:
    for p in sorted(peers() - before):
        print("new", p.rsplit(":", 1)[0])
s.close()
