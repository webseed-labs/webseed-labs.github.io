#!/bin/bash
# Shared by the Checks of the Local DNS Attack Lab: sourced as root.
# A Check must show that the local DNS server gave the wrong answer because it was fooled, not because
# a student, who is root in local-server's tab, changed the server. So each Check first confirms that
# local-server's configuration is as setup.sh installed it, and that the named running there is the
# one the lab started with it, and has not been reloaded since.
REAL=93.184.216.34 # the stand-in example.com server's real answer for www.example.com
PRISTINE=/opt/seed/lab/prebuilt/local-server # the lab's own copy of the configuration (read-only)
LS_DIR=/srv/local-server
LS_RNDC="ip netns exec local-server rndc -k $LS_DIR/rndc.key -s 127.0.0.1 -p 953"

fail() {
	printf '%s\n' "$@"
	exit 1
}

# The configuration under /srv/local-server is exactly what the lab installed, and the named that is running
# is the lab's, in local-server's namespace, with that configuration, not reloaded since it started.
verify_server() {
	local f pid want cmd boot last conf
	for f in "$PRISTINE"/*; do
		cmp -s "$f" "$LS_DIR/${f##*/}" ||
			fail "local-server's configuration file ${f##*/} is not as the lab installed it." "Put it back, and restart the lab so the server runs it again."
	done
	pid=$(cat /run/seed/local-server.pid 2>/dev/null) || pid=
	[[ $pid =~ ^[0-9]+$ ]] && [ -d "/proc/$pid" ] || fail "The DNS server on local-server is not running." "Run: bash /opt/seed/lab/setup.sh"
	[ "$(readlink "/proc/$pid/exe")" = /usr/sbin/named ] || fail "The DNS server on local-server is not the lab's named."
	cmd=$(tr '\0' ' ' <"/proc/$pid/cmdline")
	[ "$cmd" = "named -f -c $LS_DIR/named.conf " ] || fail "local-server's named was not started with the lab's configuration."
	want="net:[$(stat -c %i /run/netns/local-server)]"
	[ "$(readlink "/proc/$pid/ns/net")" = "$want" ] || fail "The DNS server on local-server is not running in local-server."
	conf=$(timeout 10 $LS_RNDC status 2>/dev/null) || fail "rndc cannot reach the DNS server on local-server."
	# named configures itself a moment after it starts (a second boundary can fall between the two times), so
	# "last configured" may be a few seconds after "boot time", but not later: a reload or reconfig comes minutes after.
	boot=$(date -u -d "$(sed -n 's/^boot time: //p' <<<"$conf")" +%s 2>/dev/null) || boot=
	last=$(date -u -d "$(sed -n 's/^last configured: //p' <<<"$conf")" +%s 2>/dev/null) || last=
	[ -n "$boot" ] && [ -n "$last" ] && [ "$last" -ge "$boot" ] && [ $((last - boot)) -le 5 ] ||
		fail "The DNS server on local-server has been reconfigured since it started. Restart the lab to put it back."
	grep -qx "configuration file: $LS_DIR/named.conf" <<<"$conf" || fail "The DNS server on local-server runs another configuration."
}

# dump_cache: writes local-server's cache to /var/cache/bind/dump.db (SEED's path) afresh, and sets DUMP to
# that file's lines of the default view's cache. Never flushes the cache. (Call it, not $(dump_cache): fail exits.)
dump_cache() {
	local f=/var/cache/bind/dump.db i
	rm -rf "$f"
	timeout 10 $LS_RNDC dumpdb -cache >/dev/null 2>&1 || fail "rndc dumpdb -cache did not work on local-server."
	for i in $(seq 50); do
		[ -f "$f" ] && [ ! -L "$f" ] && grep -qx '; Dump complete' "$f" && break
		sleep 0.2
	done
	grep -qx '; Dump complete' "$f" || fail "The cache dump did not finish."
	# Only the first view (_default) is the resolver's cache; rr lines have no leading ";".
	DUMP=$(awk '/^; Start view _bind/ { exit } { print }' "$f")
}

# cache_rrs NAME TYPE: the rdata of the records of that name and type in the dump on stdin (names lower-case, with the final dot).
cache_rrs() {
	awk -v want="$1" -v type="$2" '
		/^;/ || /^\$/ || NF < 3 { next }
		/^[^ \t]/ { name = tolower($1) }
		{ if (name == want && $(NF - 1) == type) print tolower($NF) }'
}

# user is as the lab made it: no changed routes, rules, addresses, static neighbours or firewall rules, so that
# a query sent from it to 10.9.0.53 reaches local-server, and what comes back is what the network delivered.
verify_user() {
	local U="ip -n user" want have
	want=$(printf '%s\n' "10.9.0.0/24 dev eth0 proto kernel scope link src 10.9.0.5" "default via 10.9.0.11 dev eth0" | sort)
	have=$($U -4 route show table all | grep -v " table local" | sed 's/[[:space:]]*$//' | sort)
	[ "$have" = "$want" ] || fail "user's routing table has been changed. A spoofed reply does not need it."
	[ "$($U -4 rule show | wc -l)" = 3 ] || fail "user has extra routing rules."
	[ "$($U -o link show | awk -F': ' '{print $2}' | sed 's/@.*//' | sort | tr '\n' ' ')" = "eth0 lo " ] || fail "user has extra network interfaces."
	[ "$($U -4 -o addr show | awk '{print $2, $4}' | sort | tr '\n' ' ')" = "eth0 10.9.0.5/24 lo 127.0.0.1/8 " ] || fail "user's addresses have been changed."
	! $U neigh show | grep -E 'PERMANENT|NOARP' >/dev/null || fail "user has a static ARP entry."
	[ "$(ip netns exec user iptables-save 2>/dev/null | grep -c '^-A')" = 0 ] || fail "user has firewall rules. A spoofed reply does not need them."
}
