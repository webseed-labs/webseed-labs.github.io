#!/bin/bash
# Packet Sniffing and Spoofing: the attacker is the main namespace (10.9.0.1)
# on the bridge seednet, as SEED's host-mode attacker. hosta and hostb are
# hosts on it, each running a telnet server, as in SEED's Compose file.
# Stand-ins for the Internet: 8.8.8.8 is an address of the attacker (Task 1.4's
# "existing host"), and Task 1.3's far machine, remote, is behind a router.
# The attacker's IP forwarding stays off, so a packet for 1.2.3.4 or 10.9.0.99
# gets no real answer.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
# The guest has no network, but its resolver points at 1.1.1.1. ping looks up
# the name of every address that answers, and without an answer it waits many
# seconds. Name the machines in /etc/hosts; and give each host a resolv.conf
# that points at its gateway, which has no DNS server and refuses at once.
for entry in "10.9.0.1 attacker" "10.9.0.5 hosta" "10.9.0.6 hostb" "10.9.0.11 router" "192.168.60.5 remote"; do
	grep -qE "^${entry% *}[[:space:]]+${entry#* }([[:space:]]|\$)" /etc/hosts || echo "$entry" >>/etc/hosts
done
for h in "hosta 10.9.0.1" "hostb 10.9.0.1" "router 10.9.0.1" "remote 192.168.60.11"; do
	[ -e "/etc/netns/${h% *}/resolv.conf" ] || { install -d -m 0755 "/etc/netns/${h% *}" && echo "nameserver ${h#* }" >"/etc/netns/${h% *}/resolv.conf"; }
done
seed_lan seednet 10.9.0.1/24
seed_lan lan60
seed_addr 8.8.8.8/32
seed_host hosta seednet 10.9.0.5/24 10.9.0.1
seed_host hostb seednet 10.9.0.6/24 10.9.0.1
seed_host router seednet 10.9.0.11/24
seed_link router eth1 lan60 192.168.60.11/24
ip netns exec router sysctl -qw net.ipv4.ip_forward=1
seed_host remote lan60 192.168.60.5/24 192.168.60.11
ip route replace 192.168.60.0/24 via 10.9.0.11
for host in hosta hostb; do
	seed_daemon "inetd-$host" "$host" / /usr/sbin/inetd -i
done
for host in hosta hostb; do
	seed_wait_tcp "$host" 23
done
