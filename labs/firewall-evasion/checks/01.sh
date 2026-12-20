#!/bin/bash
# Task 1: a TCP connection from hosta1 to a port on hosta, which a ssh process forwards, reaches hostb1's
# telnet server, and hostb1 sees it arrive from hostb (the far end of the ssh tunnel).
. /opt/seed/lab/lib/evasion.sh
guard_ingress
ports=$(ssh_listeners hosta)
[ -n "$ports" ] || fail "No ssh process on hosta is listening for connections from other machines. Set up the forwarding tunnel first."
last="hosta1 got no telnet login prompt from hosta's forwarded port."
for port in $ports; do
	out=$(nsx hosta1 python3 "$PROBE" 10.8.0.99 "$port" watch sshd 2>&1) || {
		last="hosta1 got no telnet login prompt from 10.8.0.99, port $port."
		continue
	}
	if grep -E '^new 192\.168\.20\.99 [0-9]+ sshd$' <<<"$out" >/dev/null; then
		echo "hosta1 reached hostb1's telnet server through hosta's port $port and a tunnel from hostb."
		exit 0
	fi
	last="hosta1 got a telnet login prompt from hosta's port $port, but hostb1 did not see a new connection from hostb (192.168.20.99) that belongs to an sshd process, so the connection did not travel through an ssh tunnel to hostb."
done
fail "$last"
