#!/bin/bash
# Task 5: client can open a TCP connection to 192.168.60.5:23 and gets the telnet login prompt,
# through a tunnel; host1 must show the same connection (same client address and port) as established.
. /opt/seed/lab/lib/vpn.sh
vpn_need_tun client 192.168.60.5 "client"
vpn_guard router
out=$(ip netns exec client python3 - <<'PY' 2>&1
import socket, subprocess, sys, time
IAC, DONT, DO, WONT, WILL = 255, 254, 253, 252, 251
end = time.time() + 6
try:
    s = socket.create_connection(("192.168.60.5", 23), timeout=3)
except OSError as e:
    print("no connection: %s" % e)
    sys.exit(1)
peer = "%s:%d" % s.getsockname()[:2]
s.settimeout(0.5)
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
    # Answer the server's option requests with a refusal, as a minimal client does.
    while len(buf) >= 3 and buf[0] == IAC and buf[1] in (DO, WILL):
        s.sendall(bytes([IAC, WONT if buf[1] == DO else DONT, buf[2]]))
        buf = buf[3:]
    i = buf.find(bytes([IAC]))
    seen += buf if i < 0 else buf[:i]
    buf = b"" if i < 0 else buf[i:]
if b"login:" not in seen:
    print("no login prompt")
    sys.exit(1)
r = subprocess.run(["ip", "netns", "exec", "host1", "ss", "-Htn", "state", "established", "( sport = :23 )"],
                   capture_output=True, text=True)
ok = any(l.split()[-1] == peer for l in r.stdout.splitlines() if l.split())
print("seen" if ok else "unseen")
PY
)
case $out in
seen) echo "client got the telnet login prompt from 192.168.60.5 through the tunnel." ;;
unseen) fail "client got a login prompt, but host1 has no matching connection, so the connection did not travel through a tunnel to host1." ;;
*) fail "client could not get host1's telnet login prompt (port 23). Does a ping work first?" ;;
esac
