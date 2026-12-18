#!/bin/bash
# Buffer Overflow (ARM64): SEED's four servers, each on its own host (server-1
# to server-4 at 10.9.0.5 to 10.9.0.8), listening on port 9090. The main
# namespace is the attacker, 10.9.0.1. Each server logs to
# /var/log/seed/bof-server-N.log.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
seed_lan seednet 10.9.0.1/24
mkdir -p /var/lib/seed
for n in 1 2 3 4; do
	host=server-$n
	dir=/opt/seed/run/server-$n
	seed_host "$host" seednet "10.9.0.$((n + 4))/24" 10.9.0.1
	seed_install /opt/seed/lab/prebuilt/server "$dir/server"
	seed_install "/opt/seed/lab/prebuilt/stack-L$n" "$dir/stack"
	# SEED's server pads stack's environment by a random length, so students
	# see different addresses. The length is kept, so they stay the same.
	[ -s "/var/lib/seed/bof-random-$n" ] || shuf -i 1-1999 -n 1 >"/var/lib/seed/bof-random-$n"
	seed_daemon "bof-server-$n" "$host" "$dir" env "SEED_RANDOM_N=$(cat "/var/lib/seed/bof-random-$n")" ./server
done
for n in 1 2 3 4; do
	seed_wait_tcp "server-$n" 9090
done
