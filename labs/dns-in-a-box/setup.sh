#!/bin/bash
# DNS in a Box. SEED's four containers are hosts on the LAN seednet (10.9.0.0/24): the example.edu name
# server example-edu 10.9.0.65, the edu server edu-server 10.9.0.60, the root server root-server 10.9.0.30
# and the local DNS server local-dns 10.9.0.53. The main namespace is the VM (10.9.0.1), where the student
# runs dig.
# Each host has its own /etc/bind, because the student edits it: ip netns exec mounts
# /etc/netns/<host>/bind over /etc/bind for a host's processes, its servers (seed_daemon) and its terminal
# (seedsh). The files are copied there from the bundle once, so that the student's edits stay across
# restarts. Each named keeps its working directory, dump file, pid file and session key in its /etc/bind
# (named.conf.options), so the four do not share any.
# The guest has no network: there is no Internet behind the root server, so a name that needs a real server
# (www.example.com) gets SERVFAIL.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
SRC=/opt/seed/lab/prebuilt

# Name the machines in /etc/hosts so tools do not wait for reverse lookups.
for entry in "10.9.0.65 example-edu" "10.9.0.60 edu-server" "10.9.0.30 root-server" "10.9.0.53 local-dns"; do
	grep -qE "^${entry% *}[[:space:]]+${entry#* }([[:space:]]|\$)" /etc/hosts || echo "$entry" >>/etc/hosts
done

# Each host's /etc/bind: copied from the bundle once, so that the student's edits stay. "Once" is a marker
# written after the copy has reached the disk: the data disk is written back lazily, and a start that
# came right after a stop could find the files there with no contents (the marker is the proof that they
# are whole). Without the marker the files are copied again.
for h in example-edu edu-server root-server local-dns; do
	install -d -m 0755 "/etc/netns/$h" "/etc/netns/$h/bind"
	if [ ! -e "/var/lib/seed-bind-$h" ]; then
		for f in "$SRC/$h"/*; do
			install -m 0644 "$f" "/etc/netns/$h/bind/${f##*/}"
		done
		sync
		: >"/var/lib/seed-bind-$h"
		sync
	fi
done

seed_lan seednet 10.9.0.1/24
seed_host example-edu seednet 10.9.0.65/24
seed_host edu-server seednet 10.9.0.60/24
seed_host root-server seednet 10.9.0.30/24
seed_host local-dns seednet 10.9.0.53/24

# SEED's containers run "service named start"; here named runs in the foreground (-f) so seed_daemon's pid is named's.
for h in example-edu edu-server root-server local-dns; do
	seed_daemon "$h" "$h" / named -f -c /etc/bind/named.conf
done
seed_wait_tcp example-edu 53 10.9.0.65
seed_wait_tcp edu-server 53 10.9.0.60
seed_wait_tcp root-server 53 10.9.0.30
seed_wait_tcp local-dns 53 10.9.0.53
