#!/bin/bash
# Shared by the checks. Sourced by checks/NN.sh, as root.
#
# A plain route is not a VPN. So that "ping 192.168.60.5" can only pass through a tunnel, a Check
#  1. needs the source's route to 192.168.60.5 to leave through a TUN device (vpn_need_tun), and
#  2. for the length of its probe, makes the routers drop plain forwarding between their
#     10.9.0.0/24 side (eth0) and their private side (eth1) (vpn_guard). Tunnel traffic enters or
#     leaves a router on a TUN device, not on eth0 and eth1, so it is not affected.
# The rules carry a comment and are removed when the Check ends, even on failure; a Check also
# removes any a killed earlier Check left behind.
# A ping or connection must also be seen by host1 (vpn_sniff): a tunnel program that answers
# locally, or a forged reply, never reaches host1.

VPN_TAG="webseed-vpn"
VPN_GUARDED=""

fail() {
	echo "$1"
	exit 1
}

vpn_purge() {
	local host rule
	for host in router crouter; do
		while IFS= read -r rule; do
			# shellcheck disable=SC2086
			ip netns exec "$host" iptables ${rule/-A/-D} 2>/dev/null || true
		done < <(ip netns exec "$host" iptables -S FORWARD 2>/dev/null | grep -F -e "--comment $VPN_TAG-" || true)
	done
}

vpn_unguard() {
	[ -n "$VPN_GUARDED" ] || return 0
	local host
	for host in $VPN_GUARDED; do
		ip netns exec "$host" iptables -D FORWARD -i eth0 -o eth1 -m comment --comment "$VPN_TAG-$$" -j DROP 2>/dev/null || true
		ip netns exec "$host" iptables -D FORWARD -i eth1 -o eth0 -m comment --comment "$VPN_TAG-$$" -j DROP 2>/dev/null || true
	done
	VPN_GUARDED=""
}

# vpn_guard HOST...: block plain forwarding in these routers until the Check ends.
vpn_guard() {
	local host
	vpn_purge
	trap 'vpn_unguard' EXIT
	trap 'vpn_unguard; exit 1' INT TERM
	for host in "$@"; do
		VPN_GUARDED="$VPN_GUARDED $host"
		ip netns exec "$host" iptables -I FORWARD -i eth0 -o eth1 -m comment --comment "$VPN_TAG-$$" -j DROP
		ip netns exec "$host" iptables -I FORWARD -i eth1 -o eth0 -m comment --comment "$VPN_TAG-$$" -j DROP
	done
}

# vpn_need_tun HOST DEST WHAT: HOST's route to DEST must leave through a TUN device.
vpn_need_tun() {
	local host=$1 dest=$2 what=$3 dev flags
	dev=$(ip -n "$host" -4 route get "$dest" 2>/dev/null | awk '{for (i = 1; i < NF; i++) if ($i == "dev") {print $(i + 1); exit}}')
	[ -n "$dev" ] || fail "$what has no route to $dest."
	flags=$(ip netns exec "$host" cat "/sys/class/net/$dev/tun_flags" 2>/dev/null) || flags=
	if [ -z "$flags" ] || [ $((flags & 1)) -eq 0 ]; then
		fail "$what does not send packets for $dest into a TUN interface, so they cannot go through a tunnel."
	fi
}

# vpn_sniff_start PREFIX LENGTH: host1 listens for one echo request of this IP length.
vpn_sniff_start() {
	local out=$1 len=$2 i
	: >"$out"
	ip netns exec host1 timeout 8 tcpdump -l -n -c 1 -i eth0 "icmp[icmptype] = 8 and ip[2:2] = $len and dst host 192.168.60.5" >"$out" 2>&1 &
	VPN_SNIFFER=$!
	for i in $(seq 40); do
		grep -F listening "$out" >/dev/null && return 0
		sleep 0.1
	done
	return 0
}

# vpn_ping HOST [noreply]: three echo requests of a size picked at random from HOST to 192.168.60.5.
# Passes only if a reply came back (unless "noreply") and host1 saw a request of that size.
# Returns 1 for no reply, 2 for no request at host1.
vpn_ping() {
	local host=$1 need=${2:-reply} size out got
	size=$((100 + RANDOM % 800))
	out=$(mktemp)
	vpn_sniff_start "$out" $((size + 28))
	if ip netns exec "$host" ping -n -c 3 -i 0.4 -W 1 -s "$size" 192.168.60.5 >/dev/null 2>&1; then got=1; else got=0; fi
	sleep 0.3
	kill "$VPN_SNIFFER" 2>/dev/null || true
	wait "$VPN_SNIFFER" 2>/dev/null || true
	if [ "$got" = 0 ] && [ "$need" = reply ]; then
		rm -f "$out"
		return 1
	fi
	if ! grep -F "ICMP echo request" "$out" >/dev/null; then
		rm -f "$out"
		return 2
	fi
	rm -f "$out"
	return 0
}

# Remove rules a killed Check left behind.
vpn_purge
