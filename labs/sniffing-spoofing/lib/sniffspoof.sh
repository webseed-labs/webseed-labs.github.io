#!/bin/bash
# Shared by Checks 01 and 02 (Tasks 1.4 and 2.3): passes while a program on
# the attacker answers hosta's pings of 1.2.3.4, an address that exists
# nowhere. The Check pings as root in hosta, so what it sees is the outcome,
# whichever language the program is in.
# The addresses are checked first: the replies must be forged, so a student
# who gives 1.2.3.4 to some machine (or rewrites it with NAT, or turns on
# forwarding) does not pass.
TARGET=1.2.3.4

sniffspoof_check() {
	local ns found
	# 1.2.3.4 is not an address of the attacker or of any host.
	found=$(ip -o -4 addr show | awk -v t="$TARGET" '{ sub(/\/.*/, "", $4); if ($4 == t) print "main" }')
	for ns in $(ip netns list | awk '{print $1}'); do
		found+=$(ip -n "$ns" -o -4 addr show | awk -v t="$TARGET" -v n="$ns" '{ sub(/\/.*/, "", $4); if ($4 == t) print n }')
	done
	if [ -n "$found" ] || ip route get "$TARGET" 2>/dev/null | grep -E '^(local|broadcast)' >/dev/null; then
		echo "$TARGET is an address of one of the machines. It must not exist: the reply has to be forged."
		return 1
	fi
	if [ "$(cat /proc/sys/net/ipv4/ip_forward)" != 0 ]; then
		echo "The attacker's IP forwarding is on. Turn it off: the reply has to be forged."
		return 1
	fi
	if iptables-save 2>/dev/null | grep -E '^-A' >/dev/null; then
		echo "The attacker has firewall or NAT rules. Remove them: the reply has to be forged."
		return 1
	fi
	# The machines the Check looks through are plain too: no rules on hosta, hostb, router or remote, and
	# hosta reaches 1.2.3.4 only through the attacker, with no fixed neighbour entries.
	for ns in hosta hostb router remote; do
		if ip netns exec "$ns" iptables-save 2>/dev/null | grep -E '^-A' >/dev/null; then
			echo "$ns has firewall or NAT rules. Remove them: the reply has to be forged."
			return 1
		fi
	done
	if ip -n hosta neigh show nud permanent | grep . >/dev/null; then
		echo "hosta has fixed neighbour entries. Remove them: the reply has to be forged."
		return 1
	fi
	if ! ip -n hosta route get "$TARGET" 2>/dev/null | head -n 1 | grep -E "^$TARGET via 10\.9\.0\.1 " >/dev/null; then
		echo "hosta must reach $TARGET through the attacker (10.9.0.1). Remove any other route or rule for it."
		return 1
	fi
	if ip netns exec hosta ping -n -c 2 -W 3 "$TARGET" >/dev/null 2>&1; then
		echo "hosta's pings of $TARGET were answered."
		return 0
	fi
	echo "hosta's ping of $TARGET got no reply."
	echo "Run your sniff-and-spoof program on the attacker first, then Check."
	return 1
}
