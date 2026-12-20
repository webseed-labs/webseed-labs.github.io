#!/bin/bash
# Task 3.1: hosta's route to hostb1 leaves through a TUN interface, hosta gets hostb1's telnet login prompt,
# and hostb1 sees the connection arrive, from the same source port, from an address that is not hosta's outside address.
. /opt/seed/lab/lib/evasion.sh
guard_ingress
dev=$(ip -n hosta -4 route get 192.168.20.5 2>/dev/null | awk '{for (i = 1; i < NF; i++) if ($i == "dev") {print $(i + 1); exit}}')
[ -n "$dev" ] || fail "hosta has no route to 192.168.20.5."
flags=$(nsx hosta cat "/sys/class/net/$dev/tun_flags" 2>/dev/null) || flags=
if [ -z "$flags" ] || [ $((flags & 1)) -eq 0 ]; then
	fail "hosta does not send packets for 192.168.20.5 into a TUN interface, so they cannot go through a VPN tunnel."
fi
out=$(nsx hosta python3 "$PROBE" 192.168.20.5 23 watch 2>&1) || fail "hosta got no telnet login prompt from 192.168.20.5, port 23. Does a ping through the tunnel work first?"
own=$(awk '$1 == "own" {print $2; exit}' <<<"$out")
new=$(awk -v own="$own" '$1 == "new" && $3 == own && $2 !~ /^10\.8\.0\./ && $2 != "192.168.20.11" {print $2}' <<<"$out")
[ -n "$new" ] || fail "hosta got a login prompt, but hostb1 did not see this connection (same source port) arrive from inside the tunnel, so the connection did not travel through a VPN tunnel."
echo "hosta got the telnet login prompt from 192.168.20.5 through a VPN tunnel."
