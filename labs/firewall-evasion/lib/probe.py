#!/usr/bin/env python3
# probe.py ADDR PORT [watch]: connect to a telnet server, read until its login prompt, and (with
# "watch") list the connections hostb1's telnet server gained while this one was open. With "sshd" too,
# each is marked "sshd" when the connection's other end, inside hostb, belongs to a process named sshd*. Run in the namespace of the machine the connection starts from, by checks/*.sh. Exit 0 only with the prompt.
#   stdout: "banner", then "own PORT" (this connection's source port) and "new ADDR PORT [sshd]" for
#   each connection hostb1 gained (watch only)
import socket
import subprocess
import sys
import time

IAC, DONT, DO, WONT, WILL = 255, 254, 253, 252, 251
addr, port = sys.argv[1], int(sys.argv[2])
watch = len(sys.argv) > 3 and sys.argv[3] == "watch"
want_sshd = len(sys.argv) > 4 and sys.argv[4] == "sshd"


def peers():
    r = subprocess.run(["ip", "netns", "exec", "hostb1", "ss", "-Htn", "state", "established", "( sport = :23 )"],
                       capture_output=True, text=True, timeout=5)
    found = set()
    for line in r.stdout.splitlines():
        f = line.split()
        if f:
            found.add(f[-1])
    return found


def sshd_owned(peer):
    # peer is hostb1's view of the connection (hostb's address and port); ss in hostb lists it as its local end.
    r = subprocess.run(["ip", "netns", "exec", "hostb", "ss", "-Htnp", "state", "established"],
                       capture_output=True, text=True, timeout=5)
    for line in r.stdout.splitlines():
        f = line.split()
        if len(f) >= 5 and f[2] == peer and f[3].endswith(":23") and 'users:(("sshd' in line:
            return True
    return False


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
    print("own", s.getsockname()[1])
    for p in sorted(peers() - before):
        addr, pt = p.rsplit(":", 1)
        print("new", addr, pt, "sshd" if want_sshd and sshd_owned(p) else "")
s.close()
