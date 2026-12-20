#!/bin/bash
# VPN Lab: SEED's three machines (VPN client, VPN server, Host V) as hosts, plus a second client for
# Task 6. seednet (10.9.0.0/24) is "the Internet"; the main namespace is its gateway, 10.9.0.1, which
# client, client2 and server use as their default. lan60 is the private network behind server, where
# host-v runs telnet. Forwarding is on in server, as a gateway needs.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
# The guest has no network. Name every machine in /etc/hosts, and give each host a resolv.conf that
# points at its gateway (which refuses at once), so lookups do not wait about 20 s.
for entry in "10.9.0.5 client" "10.9.0.6 client2" "10.9.0.11 server" "192.168.60.5 host-v"; do
	grep -qE "^${entry% *}[[:space:]]+${entry#* }([[:space:]]|\$)" /etc/hosts || echo "$entry" >>/etc/hosts
done
for h in "client 10.9.0.1" "client2 10.9.0.1" "server 10.9.0.1" "host-v 192.168.60.11"; do
	[ -e "/etc/netns/${h% *}/resolv.conf" ] || { install -d -m 0755 "/etc/netns/${h% *}" && echo "nameserver ${h#* }" >"/etc/netns/${h% *}/resolv.conf"; }
done
seed_lan seednet 10.9.0.1/24
seed_lan lan60
seed_host client seednet 10.9.0.5/24 10.9.0.1
seed_host client2 seednet 10.9.0.6/24 10.9.0.1
seed_host server seednet 10.9.0.11/24 10.9.0.1
seed_link server eth1 lan60 192.168.60.11/24
seed_host host-v lan60 192.168.60.5/24 192.168.60.11
ip netns exec server sysctl -qw net.ipv4.ip_forward=1
seed_daemon inetd-host-v host-v / /usr/sbin/inetd -i
seed_wait_tcp host-v 23
