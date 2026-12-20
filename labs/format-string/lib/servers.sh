#!/bin/bash
# Shared by setup.sh and install-servers.sh (sourced; lab.sh is already
# sourced). server-N, N = 1 or 2, runs SEED's `server` and `format` from
# /opt/seed/run/server-N and logs to /var/log/seed/fmt-server-N.log.

# fmt_prebuilt: put the lab's programs in the servers' folders when the bundle
# has new ones (or a folder has none), and otherwise leave what is there: a
# `make install` by the student is kept across restarts.
fmt_prebuilt() {
	local sum n dir
	sum=$(cat /opt/seed/lab/prebuilt/server /opt/seed/lab/prebuilt/format-64 | sha256sum)
	mkdir -p /var/lib/seed
	for n in 1 2; do
		dir=/opt/seed/run/server-$n
		if [ "$(cat /var/lib/seed/fmt-prebuilt.sum 2>/dev/null)" != "$sum" ] || [ ! -x "$dir/server" ] || [ ! -x "$dir/format" ]; then
			seed_install /opt/seed/lab/prebuilt/server "$dir/server"
			seed_install /opt/seed/lab/prebuilt/format-64 "$dir/format"
		fi
	done
	echo "$sum" >/var/lib/seed/fmt-prebuilt.sum
}

# fmt_start N: start server N unless it runs.
fmt_start() {
	local n=$1
	# SEED's server pads format's environment by a random length, so students
	# see different addresses. The length is kept, so they stay the same.
	[ -s "/var/lib/seed/fmt-random-$n" ] || shuf -i 1-1999 -n 1 >"/var/lib/seed/fmt-random-$n"
	seed_daemon "fmt-server-$n" "server-$n" "/opt/seed/run/server-$n" env "SEED_RANDOM_N=$(cat "/var/lib/seed/fmt-random-$n")" ./server
}
