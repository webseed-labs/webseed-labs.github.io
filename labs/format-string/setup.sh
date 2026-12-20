#!/bin/bash
# Format String: SEED's two servers, each on its own host (server-1 at 10.9.0.5
# and server-2 at 10.9.0.6), listening on port 9090 and running `format`. The
# main namespace is the attacker, 10.9.0.1. Each server logs to
# /var/log/seed/fmt-server-N.log.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
. /opt/seed/lab/lib/servers.sh
seed_lab_files
seed_lan seednet 10.9.0.1/24
for n in 1 2; do
	seed_host "server-$n" seednet "10.9.0.$((n + 4))/24" 10.9.0.1
done
fmt_prebuilt
for n in 1 2; do
	fmt_start "$n"
done
for n in 1 2; do
	seed_wait_tcp "server-$n" 9090
done
