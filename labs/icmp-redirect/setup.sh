#!/bin/bash
# ICMP Redirect Attack: the attacker is the main namespace (10.9.0.1) on the
# bridge seednet, as SEED's host-mode attacker. victim, mal-router and router
# are hosts on seednet; router also has an interface on lan60, where host-b1
# and host-b2 are. Sysctls are per host, as SEED's Compose sysctls are.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
# The guest has no network. Name the machines in /etc/hosts, and give each host
# a resolv.conf that points at its gateway, which refuses at once, so that mtr
# and ping do not wait for reverse lookups.
for entry in "10.9.0.5 victim" "10.9.0.11 router" "10.9.0.111 mal-router" "192.168.60.5 host-b1" "192.168.60.6 host-b2"; do
	grep -qE "^${entry% *}[[:space:]]+${entry#* }([[:space:]]|\$)" /etc/hosts || echo "$entry" >>/etc/hosts
done
for h in "victim 10.9.0.1" "mal-router 10.9.0.1" "router 10.9.0.1" "host-b1 192.168.60.11" "host-b2 192.168.60.11"; do
	[ -e "/etc/netns/${h% *}/resolv.conf" ] || { install -d -m 0755 "/etc/netns/${h% *}" && echo "nameserver ${h#* }" >"/etc/netns/${h% *}/resolv.conf"; }
done
seed_lan seednet 10.9.0.1/24
seed_lan lan60
seed_host victim seednet 10.9.0.5/24
seed_host mal-router seednet 10.9.0.111/24
seed_host router seednet 10.9.0.11/24 10.9.0.1
seed_link router eth1 lan60 192.168.60.11/24
seed_host host-b1 lan60 192.168.60.5/24
seed_host host-b2 lan60 192.168.60.6/24
ip -n victim route replace 192.168.60.0/24 via 10.9.0.11
ip -n mal-router route replace 192.168.60.0/24 via 10.9.0.11
ip -n host-b1 route replace 10.9.0.0/24 via 192.168.60.11
ip -n host-b2 route replace 10.9.0.0/24 via 192.168.60.11
ip route replace 192.168.60.0/24 via 10.9.0.11
ip netns exec victim sysctl -qw net.ipv4.conf.all.accept_redirects=1
ip netns exec mal-router sysctl -qw net.ipv4.ip_forward=1
for k in all default eth0; do
	ip netns exec mal-router sysctl -qw "net.ipv4.conf.$k.send_redirects=0"
done
ip netns exec router sysctl -qw net.ipv4.ip_forward=1
