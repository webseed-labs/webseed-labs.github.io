#!/bin/bash
# Shared by the checks. Sourced by checks/NN.sh, as root.
#
# A plain route is not a VPN. So that "ping 192.168.60.5" can only pass through a tunnel, a Check
#  1. needs the source's route to 192.168.60.5 to leave through a TUN device (vpn_need_tun), and
#  2. for the length of its probe, makes server drop plain forwarding between its 10.9.0.0/24 side
#     (eth0) and its private side (eth1) (vpn_guard). Tunnel traffic enters or leaves server on a
#     TUN device, not on eth0 and eth1, so it is not affected.
# The rules carry a comment and are removed when the Check ends, even on failure; a Check also
# removes any a killed earlier Check left behind.
# A ping must also be seen by host-v (vpn_sniff_start): a tunnel program that answers locally, or
# a forged reply, never reaches host-v.

VPN_TAG="webseed-vpn"
VPN_GUARDED=""
VPN_TMP=""
VPN_BG=""

fail() {
	echo "$1"
	exit 1
}

vpn_purge() {
	local host rule
	for host in server; do
		while IFS= read -r rule; do
			# shellcheck disable=SC2086
			ip netns exec "$host" iptables ${rule/-A/-D} 2>/dev/null || true
		done < <(ip netns exec "$host" iptables -S FORWARD 2>/dev/null | grep -F -e "--comment $VPN_TAG-" || true)
	done
}

vpn_cleanup() {
	local host pid
	for pid in $VPN_BG; do
		kill "$pid" 2>/dev/null || true
		wait "$pid" 2>/dev/null || true
	done
	VPN_BG=""
	[ -z "$VPN_TMP" ] || rm -f $VPN_TMP
	VPN_TMP=""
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
	trap 'vpn_cleanup' EXIT
	trap 'vpn_cleanup; exit 1' INT TERM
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

# vpn_sniff_start OUTFILE LENGTH: host-v listens for one echo request of this IP length.
vpn_sniff_start() {
	local out=$1 len=$2 i
	: >"$out"
	ip netns exec host-v timeout 8 tcpdump -l -n -c 1 -i eth0 "icmp[icmptype] = 8 and ip[2:2] = $len and dst host 192.168.60.5" >"$out" 2>&1 &
	VPN_SNIFFER=$!
	VPN_BG="$VPN_BG $VPN_SNIFFER"
	for i in $(seq 40); do
		grep -F listening "$out" >/dev/null && return 0
		sleep 0.1
	done
	return 0
}

# vpn_ping HOST SIZE COUNT [PATTERN]: COUNT echo requests with SIZE data bytes (and the given
# 16-byte hex pad pattern) from HOST to 192.168.60.5. Returns 0 only if a reply came back and
# host-v saw a request of that size; 1 if there was no reply; 2 if host-v saw nothing.
vpn_ping() {
	local host=$1 size=$2 count=$3 pat=${4:-} out got opt=()
	[ -z "$pat" ] || opt=(-p "$pat")
	out=$(mktemp)
	VPN_TMP="$VPN_TMP $out"
	vpn_sniff_start "$out" $((size + 28))
	if ip netns exec "$host" ping -n -c "$count" -i 0.4 -W 1 -s "$size" "${opt[@]}" 192.168.60.5 >/dev/null 2>&1; then got=1; else got=0; fi
	sleep 0.3
	kill "$VPN_SNIFFER" 2>/dev/null || true
	wait "$VPN_SNIFFER" 2>/dev/null || true
	[ "$got" = 1 ] || return 1
	grep -F "ICMP echo request" "$out" >/dev/null || return 2
	return 0
}

# Remove rules a killed Check left behind.
vpn_purge
