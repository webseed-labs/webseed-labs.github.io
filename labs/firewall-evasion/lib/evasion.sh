#!/bin/bash
# Shared by the Checks. Sourced by checks/NN.sh, as root.
#
# Every host terminal is a root shell, so a student could make a connection work by weakening the
# router's firewall, or by connecting some other way. So each Check
#  1. first confirms the router's firewall still works (a plain connection that SEED's rules stop
#     must still be stopped), and
#  2. needs evidence that the traffic took the student's tunnel: an ssh process that listens, and a
#     connection that the far end sees arriving from where a tunnel's far end would be.

fail() {
	echo "$1"
	exit 1
}

nsx() {
	local h=$1
	shift
	ip netns exec "$h" "$@"
}

PROBE=/opt/seed/lab/lib/probe.py

# guard_ingress: hosta1 has no tunnel, and SEED's ingress rules must still stop its telnet connection to hostb1.
guard_ingress() {
	if nsx hosta1 python3 "$PROBE" 192.168.20.5 23 >/dev/null 2>&1; then
		fail "hosta1 can reach hostb1's telnet server (192.168.20.5, port 23) directly. Either the router's ingress firewall has been weakened (put its rules back), or another route, such as a VPN from an earlier task that is still running, carries this traffic (take it down while this Check runs). The tunnel you are testing must be what gets through."
	fi
}

# guard_egress: hostb1 has no tunnel, and SEED's egress rule must still stop its request to www.example.com.
guard_egress() {
	if nsx hostb1 curl -s -o /dev/null --max-time 2 http://www.example.com/ >/dev/null 2>&1; then
		fail "hostb1 can reach www.example.com directly. Either the router's egress firewall has been weakened (put its rules back), or another route, such as a VPN from an earlier task that is still running, carries this traffic (take it down while this Check runs). The tunnel you are testing must be what gets through."
	fi
}

# ssh_listeners HOST: "PORT ADDR" for each TCP port that an ssh process in HOST listens on, IPv4 first, at most 3.
ssh_listeners() {
	nsx "$1" ss -Hltnp 2>/dev/null | awk '
		/users:\(\("ssh",/ {
			n = split($4, a, ":"); port = a[n]; addr = substr($4, 1, length($4) - length(port) - 1)
			if (addr == "127.0.0.1" || addr == "[::1]") next
			if (!(port in seen)) { seen[port] = 1; print port }
		}' | head -n 3
}
