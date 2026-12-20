#!/bin/bash
# install-servers.sh DIR: what `make install` runs (as root, through sudo).
# Puts DIR's `server` and `format-64` where the two servers run them, and
# restarts both servers. Like restarting SEED's containers, it ends every
# process in the servers' hosts, so a connection left open cannot hold port 9090.
set -euo pipefail
dir=${1:?usage: install-servers.sh DIR}
for f in server format-64; do
	[ -x "$dir/$f" ] || {
		echo "install: $dir/$f is missing: run make first." >&2
		exit 1
	}
done
. /usr/local/lib/seed/lab.sh
. /opt/seed/lab/lib/servers.sh
for n in 1 2; do
	# shellcheck disable=SC2046
	pids=$(ip netns pids "server-$n" 2>/dev/null || true)
	[ -z "$pids" ] || kill -9 $pids 2>/dev/null || true
done
for i in $(seq 50); do
	left=0
	for n in 1 2; do
		[ -z "$(ip netns pids "server-$n" 2>/dev/null || true)" ] || left=1
	done
	[ $left = 0 ] && break
	sleep 0.1
done
for n in 1 2; do
	run=/opt/seed/run/server-$n
	# Copy, then rename: a program that is still running cannot be overwritten.
	install -m 0755 "$dir/server" "$run/.server.new"
	mv -f "$run/.server.new" "$run/server"
	install -m 0755 "$dir/format-64" "$run/.format.new"
	mv -f "$run/.format.new" "$run/format"
	fmt_start "$n"
done
for n in 1 2; do
	seed_wait_tcp "server-$n" 9090
done
echo "Both servers run the programs from $dir."
