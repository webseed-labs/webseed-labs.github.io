#!/bin/bash
# Shared by the Checks of the Local DNS Attack Lab: sourced as root.
# A Check must show that the local DNS server gave the wrong answer because it was fooled, not because
# a student, who is root in any host's tab (and, with `sudo seedsh`, on router and internet too), changed
# a server or the network. So each Check first confirms that local-server's, and the stand-in Internet's,
# configuration is as setup.sh installed it, that the named running there is the one the lab started with it
# and has not been reloaded since, and that local-server's, router's and internet's firewall rules, routes and addresses are
# as setup.sh made them.
REAL=93.184.216.34 # the stand-in example.com server's real answer for www.example.com
PRISTINE=/opt/seed/lab/prebuilt/local-server # the lab's own copy of the configuration (read-only)
LS_DIR=/srv/local-server
LS_RNDC="ip netns exec local-server rndc -k $LS_DIR/rndc.key -s 127.0.0.1 -p 953"
BASE=/run/seed/base # setup.sh's record of local-server's, router's and internet's network state (root only)

fail() {
	printf '%s\n' "$@"
	exit 1
}

# verify_named HOST: the configuration under /srv/HOST is exactly what the lab installed, and the named that
# is running there is the lab's, in HOST's namespace, with that configuration, not reloaded since it started.
verify_named() {
	local h=$1 dir=/srv/$1 f pid want cmd boot last conf rndc
	rndc="ip netns exec $h rndc -k $dir/rndc.key -s 127.0.0.1 -p 953"
	for f in /opt/seed/lab/prebuilt/$h/*; do
		cmp -s "$f" "$dir/${f##*/}" ||
			fail "$h's configuration file ${f##*/} is not as the lab installed it." "Put it back, and restart the lab so the server runs it again."
	done
	pid=$(cat /run/seed/$h.pid 2>/dev/null) || pid=
	[[ $pid =~ ^[0-9]+$ ]] && [ -d "/proc/$pid" ] || fail "The DNS server on $h is not running." "In the seed@VM tab, run: sudo bash /opt/seed/lab/setup.sh"
	[ "$(readlink "/proc/$pid/exe")" = /usr/sbin/named ] || fail "The DNS server on $h is not the lab's named."
	cmd=$(tr '\0' ' ' <"/proc/$pid/cmdline")
	[ "$cmd" = "named -f -c $dir/named.conf " ] || fail "$h's named was not started with the lab's configuration."
	want="net:[$(stat -c %i /run/netns/$h)]"
	[ "$(readlink "/proc/$pid/ns/net")" = "$want" ] || fail "The DNS server on $h is not running in $h."
	conf=$(timeout 10 $rndc status 2>/dev/null) || fail "rndc cannot reach the DNS server on $h."
	# named configures itself a moment after it starts (a second boundary can fall between the two times), so
	# "last configured" may be a few seconds after "boot time", but not later: a reload or reconfig comes minutes after.
	boot=$(date -u -d "$(sed -n 's/^boot time: //p' <<<"$conf")" +%s 2>/dev/null) || boot=
	last=$(date -u -d "$(sed -n 's/^last configured: //p' <<<"$conf")" +%s 2>/dev/null) || last=
	[ -n "$boot" ] && [ -n "$last" ] && [ "$last" -ge "$boot" ] && [ $((last - boot)) -le 5 ] ||
		fail "The DNS server on $h has been reconfigured or reloaded since it started. Restart the lab to put it back."
	grep -qx "configuration file: $dir/named.conf" <<<"$conf" || fail "The DNS server on $h runs another configuration."
}

# net_state HOST: HOST's IPv4 firewall rules (every table, no counters), routes, rules, addresses, interfaces and
# static neighbours, as text. setup.sh saves it for local-server, router and internet, and the Checks compare.
net_state() {
	local h=$1
	echo "--- iptables"
	{ ip netns exec "$h" iptables-save 2>/dev/null || true; } |
		awk '/^\*/ { t = substr($0, 2) } /^:/ { if ($2 != "ACCEPT") print t, $1, $2 } /^-A/ { sub(/[ \t]+$/, ""); print t, $0 }'
	echo "--- route"
	{ ip -n "$h" -4 route show table all || true; } | grep -v ' table local' | sed 's/[[:space:]]*$//' | sort
	echo "--- rule"
	ip -n "$h" -4 rule show | sed 's/[[:space:]]*$//'
	echo "--- addr"
	ip -n "$h" -4 -o addr show | awk '{print $2, $4}' | sort
	echo "--- link"
	ip -n "$h" -o link show | awk -F': ' '{print $2}' | sed 's/@.*//' | sort
	echo "--- neigh"
	ip -n "$h" neigh show nud permanent | sort
}

# verify_net HOST: HOST's network state is what setup.sh saved.
verify_net() {
	local h=$1
	[ -f "$BASE/$h" ] || fail "The lab has no record of $h's network. In the seed@VM tab, run: sudo bash /opt/seed/lab/setup.sh"
	[ "$(net_state "$h")" = "$(cat "$BASE/$h")" ] ||
		fail "$h's firewall rules, routes or addresses have been changed. A spoofed reply does not need that." "Put them back."
}

# The relay in front of example.com's server is the one setup.sh started, with its own file.
verify_relay() {
	local pid cmd
	pid=$(cat /run/seed/relay.pid 2>/dev/null) || pid=
	[[ $pid =~ ^[0-9]+$ ]] && [ -d "/proc/$pid" ] || fail "The relay on internet is not running." "In the seed@VM tab, run: sudo bash /opt/seed/lab/setup.sh"
	case $(readlink "/proc/$pid/exe") in /usr/bin/python3*) ;; *) fail "The relay on internet is not the lab's." ;; esac
	cmd=$(tr '\0' ' ' <"/proc/$pid/cmdline")
	[[ $cmd =~ ^python3\ -u\ /srv/internet/relay\.py\ 10\.8\.0\.23\ 127\.0\.0\.23\ [0-9]+\  ]] || fail "The relay on internet was not started by the lab."
	[ "$(readlink "/proc/$pid/ns/net")" = "net:[$(stat -c %i /run/netns/internet)]" ] || fail "The relay is not running in internet."
}

# The stand-in example.com server gives the real answers right now, whatever was done to its zone and put back.
# It is asked directly where named listens (127.0.0.23 in internet), past the relay, with a short timeout. This
# catches what the reload checks cannot: a single-zone reload (rndc reload example.com) of an edited zone.
verify_truth() {
	local q
	q() { timeout 5 ip netns exec internet dig @127.0.0.23 "$1" A +time=2 +tries=1 +short 2>/dev/null | sort | tr '\n' ' '; }
	[ "$(q www.example.com)" = "$REAL " ] && [ "$(q ns.example.com)" = "10.8.0.23 " ] ||
		fail "The example.com server on internet does not give its real answers: its zone was changed and loaded." "Restart the lab to put internet back."
}

# Everything a Check relies on is as the lab made it: local-server, the stand-in Internet, and the router between them.
verify_server() {
	verify_named local-server
	verify_named internet
	verify_relay
	verify_net local-server
	verify_net router
	verify_net internet
	verify_truth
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
