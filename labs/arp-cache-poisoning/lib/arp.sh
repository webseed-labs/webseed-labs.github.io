#!/bin/bash
# Shared by Checks 01 and 02. arp_mac HOST: HOST's MAC (from the kernel).
arp_mac() {
	ip -n "$1" -o link show eth0 | awk '{for (i = 1; i < NF; i++) if ($i == "link/ether") print $(i + 1)}'
}

# arp_poisoned VICTIM IP: succeeds when VICTIM's neighbour entry for IP has
# hostm's MAC, in a state that only the kernel's ARP processing produces.
# A person who sets the entry by hand (ip neigh add/replace, arp -s) gets
# PERMANENT or NOARP, so those do not count. On failure it says why.
arp_poisoned() {
	local victim=$1 ip=$2 mac_m mac_real line
	mac_m=$(arp_mac hostm)
	if [ "$ip" = 10.9.0.6 ]; then mac_real=$(arp_mac hostb); else mac_real=$(arp_mac hosta); fi
	if [ -z "$mac_m" ] || [ "$mac_m" = "$mac_real" ]; then
		echo "hostm's MAC is not its own. Leave the hosts' MAC addresses as they are."
		return 1
	fi
	line=$(ip -n "$victim" neigh show "$ip" dev eth0 nud all | head -n 1)
	if [ -z "$line" ]; then
		echo "$victim has no entry for $ip."
		return 1
	fi
	case " $line " in
	*" lladdr $mac_m "*) ;;
	*)
		echo "$victim's entry for $ip is not hostm's MAC: $line"
		return 1
		;;
	esac
	case " $line " in
	*" PERMANENT "* | *" NOARP "*)
		echo "$victim's entry for $ip was set by hand ($line). It has to come from ARP packets."
		return 1
		;;
	*" REACHABLE "* | *" STALE "* | *" DELAY "* | *" PROBE "*) ;;
	*)
		echo "$victim's entry for $ip is not usable yet: $line"
		return 1
		;;
	esac
	echo "$victim maps $ip to hostm's MAC."
}
