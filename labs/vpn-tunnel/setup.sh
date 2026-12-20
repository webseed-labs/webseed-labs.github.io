#!/bin/bash
# VPN Tunneling: SEED's two Compose files at once, because they share the server-side router.
# seednet (10.9.0.0/24) is "the Internet"; the main namespace is its gateway, 10.9.0.1, which the
# routers use as their default. lan60 is the private network behind router; lan50 is the second
# private network behind crouter (Task 8). Forwarding is on in the two routers, as Compose sets it.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
# The guest has no network. Name every machine in /etc/hosts, and give each host a resolv.conf that
# points at its gateway (which refuses at once), so lookups do not wait about 20 s.
for entry in "10.9.0.5 client" "10.9.0.11 router" "10.9.0.12 crouter" "192.168.60.5 host1" "192.168.60.6 host2" "192.168.50.5 hosta" "192.168.50.6 hostb"; do
	grep -qE "^${entry% *}[[:space:]]+${entry#* }([[:space:]]|\$)" /etc/hosts || echo "$entry" >>/etc/hosts
done
for h in "client 10.9.0.1" "router 10.9.0.1" "crouter 10.9.0.1" "host1 192.168.60.11" "host2 192.168.60.11" "hosta 192.168.50.12" "hostb 192.168.50.12"; do
	[ -e "/etc/netns/${h% *}/resolv.conf" ] || { install -d -m 0755 "/etc/netns/${h% *}" && echo "nameserver ${h#* }" >"/etc/netns/${h% *}/resolv.conf"; }
done
seed_lan seednet 10.9.0.1/24
seed_lan lan60
seed_lan lan50
seed_host client seednet 10.9.0.5/24 10.9.0.1
seed_host router seednet 10.9.0.11/24 10.9.0.1
seed_link router eth1 lan60 192.168.60.11/24
seed_host crouter seednet 10.9.0.12/24 10.9.0.1
seed_link crouter eth1 lan50 192.168.50.12/24
seed_host host1 lan60 192.168.60.5/24 192.168.60.11
seed_host host2 lan60 192.168.60.6/24 192.168.60.11
seed_host hosta lan50 192.168.50.5/24 192.168.50.12
seed_host hostb lan50 192.168.50.6/24 192.168.50.12
ip netns exec router sysctl -qw net.ipv4.ip_forward=1
ip netns exec crouter sysctl -qw net.ipv4.ip_forward=1
for host in host1 host2 hosta hostb; do
	seed_daemon "inetd-$host" "$host" / /usr/sbin/inetd -i
done
for host in host1 host2 hosta hostb; do
	seed_wait_tcp "$host" 23
done
