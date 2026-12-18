#!/bin/bash
# TCP Attacks: the attacker is the main namespace (10.9.0.1) on the bridge
# seednet, as SEED's host-mode attacker. The victim and two users are hosts
# on it, each running a telnet server, as in SEED's Compose file.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
# The guest has no network, but its resolver points at 1.1.1.1. telnetd and
# tcpd look up each client's name, and without an answer a login waits about
# 20 s. Name the LAN's machines in /etc/hosts so the lookups answer at once.
for entry in "10.9.0.1 attacker" "10.9.0.5 victim" "10.9.0.6 user1" "10.9.0.7 user2"; do
	grep -qE "^${entry% *}[[:space:]]+${entry#* }([[:space:]]|\$)" /etc/hosts || echo "$entry" >>/etc/hosts
done
seed_lan seednet 10.9.0.1/24
seed_host victim seednet 10.9.0.5/24 10.9.0.1
seed_host user1 seednet 10.9.0.6/24 10.9.0.1
seed_host user2 seednet 10.9.0.7/24 10.9.0.1
for host in victim user1 user2; do
	seed_daemon "inetd-$host" "$host" / /usr/sbin/inetd -i
done
for host in victim user1 user2; do
	seed_wait_tcp "$host" 23
done
