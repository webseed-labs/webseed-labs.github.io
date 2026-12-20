#!/bin/bash
# ARP Cache Poisoning: three hosts on the bridge seednet, as in SEED's Compose
# file: hosta (10.9.0.5) and hostb (10.9.0.6) run telnet servers, and hostm
# (10.9.0.105) is the attacker. The main namespace has no address on the
# bridge: it only stands for the switch, so tcpdump on seednet sees every frame.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
# The guest has no network. telnetd and tcpd look up each client's name, and
# without an answer a login waits about 20 s. Name the machines in /etc/hosts.
for entry in "10.9.0.5 hosta" "10.9.0.6 hostb" "10.9.0.105 hostm"; do
	grep -qE "^${entry% *}[[:space:]]+${entry#* }([[:space:]]|\$)" /etc/hosts || echo "$entry" >>/etc/hosts
done
seed_lan seednet
seed_host hosta seednet 10.9.0.5/24
seed_host hostb seednet 10.9.0.6/24
seed_host hostm seednet 10.9.0.105/24
# SEED's containers get Docker's MACs (02:42 and the address). Give the hosts
# the same, so the MAC_A and MAC_B in SEED's code skeleton are right.
ip -n hosta link set eth0 address 02:42:0a:09:00:05
ip -n hostb link set eth0 address 02:42:0a:09:00:06
ip -n hostm link set eth0 address 02:42:0a:09:00:69
for host in hosta hostb; do
	seed_daemon "inetd-$host" "$host" / /usr/sbin/inetd -i
done
for host in hosta hostb; do
	seed_wait_tcp "$host" 23
done
