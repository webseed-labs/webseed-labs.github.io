#!/bin/bash
# Firewall Exploration: two LANs, seednet (10.9.0.0/24, outside) and lan60
# (192.168.60.0/24, inside), joined by router, as in SEED's Compose file. hosta
# is outside; host1 to host3 are inside, with router as their gateway. Every
# host runs a telnet server (inetd). The main namespace is only the bridges'
# owner (10.9.0.1, router's default gateway).
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
# The guest has no network. Name the machines in /etc/hosts (the telnet
# servers look up their clients), and give each host a resolv.conf that points
# at its gateway, which has no DNS server and refuses at once.
for entry in "10.9.0.1 vm" "10.9.0.5 hosta" "10.9.0.11 router" "192.168.60.11 router" "192.168.60.5 host1" "192.168.60.6 host2" "192.168.60.7 host3"; do
	grep -qE "^${entry% *}[[:space:]]+${entry#* }([[:space:]]|\$)" /etc/hosts || echo "$entry" >>/etc/hosts
done
for h in "hosta 10.9.0.1" "router 10.9.0.1" "host1 192.168.60.11" "host2 192.168.60.11" "host3 192.168.60.11"; do
	[ -e "/etc/netns/${h% *}/resolv.conf" ] || { install -d -m 0755 "/etc/netns/${h% *}" && echo "nameserver ${h#* }" >"/etc/netns/${h% *}/resolv.conf"; }
done
seed_lan seednet 10.9.0.1/24
seed_lan lan60
seed_host hosta seednet 10.9.0.5/24 10.9.0.1
seed_host router seednet 10.9.0.11/24 10.9.0.1
seed_link router eth1 lan60 192.168.60.11/24
seed_host host1 lan60 192.168.60.5/24 192.168.60.11
seed_host host2 lan60 192.168.60.6/24 192.168.60.11
seed_host host3 lan60 192.168.60.7/24 192.168.60.11
ip -n hosta route replace 192.168.60.0/24 via 10.9.0.11
ip netns exec hosta sysctl -qw net.ipv4.ip_forward=1
ip netns exec router sysctl -qw net.ipv4.ip_forward=1
# Keep connection tracking on in router even when the student has no rule that
# needs it (Task 3.A lists the tracked connections): a rule in the raw table
# that matches no traffic. The student's `iptables -F` does not touch that table.
ip netns exec router iptables -t raw -S PREROUTING | grep -F conntrack >/dev/null ||
	ip netns exec router iptables -t raw -A PREROUTING -p 253 -m conntrack --ctstate NEW -j ACCEPT
for host in hosta router host1 host2 host3; do
	seed_daemon "inetd-$host" "$host" / /usr/sbin/inetd -i
done
for host in hosta router host1 host2 host3; do
	seed_wait_tcp "$host" 23
done
