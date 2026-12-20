#!/bin/bash
# Task 2.1: through the SOCKS port that a ssh process on hostb listens on, a request from hostb1 gets
# www.example.com's page, and the web server saw that request arrive from hosta (the far end of the tunnel).
. /opt/seed/lab/lib/evasion.sh
guard_egress
ports=$(ssh_listeners hostb)
[ -n "$ports" ] || fail "No ssh process on hostb is listening for connections from other machines. Set up the dynamic forwarding tunnel first."
LOG=/var/lib/seed/evasion/requests.log
last="hostb1 got no page from www.example.com through hostb's proxy port."
for port in $ports; do
	token=$(head -c 8 /dev/urandom | od -An -tx1 | tr -d ' \n')
	page=$(nsx hostb1 curl -s --max-time 5 --proxy "socks5h://192.168.20.99:$port" "http://www.example.com/fe-$token" 2>/dev/null) || {
		last="hostb1 got no page from www.example.com through the proxy at 192.168.20.99, port $port."
		continue
	}
	grep -F www.example.com <<<"$page" >/dev/null || {
		last="hostb1 got a reply through the proxy at port $port, but not www.example.com's page."
		continue
	}
	if awk -v p="/fe-$token" '$2 == p && $1 == "10.8.0.99" {f = 1} END {exit !f}' "$LOG"; then
		echo "hostb1 got www.example.com's page through hostb's proxy port $port, and the request left from hosta."
		exit 0
	fi
	last="hostb1 got www.example.com's page, but the web site did not see the request come from hosta (10.8.0.99), so it did not travel through a tunnel from hostb to hosta."
done
fail "$last"
