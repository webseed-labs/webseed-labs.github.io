#!/bin/bash
# Mitnick Attack Lab: the attacker is the main namespace (10.9.0.1) on the bridge seednet, as SEED's
# host-mode attacker. X-Terminal and the trusted server are hosts on it, each running an rsh server
# (inetd with its own configuration, so only rshd answers).
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
# The guest has no network, but its resolver points at 1.1.1.1. rshd looks up each client's name, and
# without an answer a connection waits about 20 s. Name every machine, with SEED's names too.
for entry in "10.9.0.1 attacker seed-attacker" "10.9.0.5 x-terminal X-terminal x-terminal-10.9.0.5" "10.9.0.6 trusted trusted-server trusted-server-10.9.0.6"; do
	grep -qE "^${entry%% *}[[:space:]]+$(cut -d' ' -f2 <<<"$entry")([[:space:]]|\$)" /etc/hosts || echo "${entry%% *} ${entry#* }" >>/etc/hosts
done
# The wrapper and its configuration are root's, outside the student's reach.
install -d -m 0755 /usr/local/lib/seed-mitnick
seed_install "$SEED_LAB/lib/rshd-wrap" /usr/local/lib/seed-mitnick/rshd-wrap
install -m 0644 "$SEED_LAB/lib/inetd.conf" /usr/local/lib/seed-mitnick/inetd.conf
# The Checks' record of connections (see lib/rshd-wrap), and when this boot's setup began.
install -d -m 0700 /var/lib/seed /var/lib/seed/mitnick
[ -e /var/lib/seed/mitnick/sessions ] || install -m 0600 /dev/null /var/lib/seed/mitnick/sessions
install -d -m 0755 /run/seed
[ -e /run/seed/mitnick-setup ] || date +%s.%N >/run/seed/mitnick-setup
seed_lan seednet 10.9.0.1/24
seed_host x-terminal seednet 10.9.0.5/24 10.9.0.1
seed_host trusted seednet 10.9.0.6/24 10.9.0.1
for host in x-terminal trusted; do
	seed_daemon "inetd-$host" "$host" / /usr/sbin/inetd -i /usr/local/lib/seed-mitnick/inetd.conf
done
for host in x-terminal trusted; do
	seed_wait_tcp "$host" 514
done
# WebSeed: after an attack the trusted server never answers X-Terminal's last packets (it is muted), so
# the finished session would linger for minutes in FIN-WAIT-1 and X-Terminal would ignore a repeat attack
# on the same ports. Make it give up in a few seconds.
ip netns exec x-terminal sysctl -qw net.ipv4.tcp_orphan_retries=3
