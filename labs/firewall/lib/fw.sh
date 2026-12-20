#!/bin/bash
# Shared by the Firewall lab's Checks. Every host terminal is a root shell, so
# a student could make a connection fail with rules on the machine that makes
# it or receives it, or by taking an interface or route down. The lab's
# firewall is router: the Checks first confirm that the other machines are as
# setup.sh made them, and that each telnet server answers from its own network,
# so that a connection that does not get through was stopped by router.

PROBE_DIR=$(mktemp -d /run/fwcheck.XXXXXX)
LISTENER_PID=
cleanup() {
	[ -z "$LISTENER_PID" ] || kill "$LISTENER_PID" 2>/dev/null || true
	for f in "$PROBE_DIR"/*.pid; do
		[ -e "$f" ] || continue
		kill "$(cat "$f")" 2>/dev/null || true
	done
	rm -rf "$PROBE_DIR"
}
trap cleanup EXIT

PROBLEMS=()
PROBE_PIDS=()
problem() { PROBLEMS+=("$1"); }
finish() {
	[ "${#PROBLEMS[@]}" -eq 0 ] && return 0
	printf '%s\n' "${PROBLEMS[@]}" | head -n 20
	return 1
}

# nsx HOST COMMAND...: run in HOST's namespace ("main": the VM's own).
nsx() {
	local h=$1
	shift
	if [ "$h" = main ]; then "$@"; else ip netns exec "$h" "$@"; fi
}

# rules_in HOST: any firewall or NAT rule, user chain or non-ACCEPT policy in any table.
rules_in() {
	nsx "$1" iptables-save 2>/dev/null | grep -Ev '^(#|\*|COMMIT|:[A-Z]+ ACCEPT)' | grep . >/dev/null
}

# want_routes HOST ADDR: an end host's routes as setup.sh made them.
want_routes() {
	case $1 in
	hosta) printf '%s\n' "default via 10.9.0.1 dev eth0" "10.9.0.0/24 dev eth0 proto kernel scope link src 10.9.0.5" "192.168.60.0/24 via 10.9.0.11 dev eth0" ;;
	*) printf '%s\n' "default via 192.168.60.11 dev eth0" "192.168.60.0/24 dev eth0 proto kernel scope link src $2" ;;
	esac
}

# untouched HOST ADDR: HOST has no firewall rules, and its links, addresses, routes and policy rules are as setup.sh made them.
untouched() {
	local h=$1 addr=$2 have
	if rules_in "$h"; then problem "$h has firewall or NAT rules. Put the rules on router, and remove these."; fi
	have=$(nsx "$h" ip -o link show | awk '{ n = $2; sub(/[:@].*/, "", n); m = $0; sub(/.* mtu /, "", m); sub(/ .*/, "", m); s = $0; sub(/.* state /, "", s); sub(/ .*/, "", s); print n, m, s }' | sort)
	[ "$have" = "$(printf '%s\n' "eth0 1500 UP" "lo 65536 UNKNOWN")" ] || problem "$h's network interfaces have been changed. Put them back."
	have=$(nsx "$h" ip -4 -o addr show | awk '{print $2, $4}' | sort)
	[ "$have" = "$(printf '%s\n' "eth0 $addr/24" "lo 127.0.0.1/8")" ] || problem "$h's addresses have been changed. Put them back."
	have=$(nsx "$h" ip -4 route show table all | grep -v ' table local' | sed 's/[[:space:]]*$//' | sort)
	[ "$have" = "$(want_routes "$h" "$addr" | sort)" ] || problem "$h's routes have been changed. Put them back."
	[ "$(nsx "$h" ip -4 rule show | wc -l)" = 3 ] || problem "$h has extra routing rules. Remove them."
}

# ends_untouched: the VM and every end host are as setup.sh made them, and no host filters by name.
ends_untouched() {
	untouched hosta 10.9.0.5
	untouched host1 192.168.60.5
	untouched host2 192.168.60.6
	untouched host3 192.168.60.7
	if rules_in main; then problem "The VM (seed@VM) has firewall or NAT rules. Remove them: the firewall is router."; fi
	if grep -Ev '^[[:space:]]*(#|$)' /etc/hosts.allow /etc/hosts.deny 2>/dev/null | grep . >/dev/null; then problem "/etc/hosts.allow or /etc/hosts.deny has rules. Remove them."; fi
	[ "$(grep -Ev '^[[:space:]]*(#|$)' /etc/inetd.conf | wc -l)" = 1 ] || problem "/etc/inetd.conf has been changed."
}

# probe NAME HOST ADDR PORT: try a TCP connection in the background; its result is in $PROBE_DIR/NAME ("ok" or "no").
probe() {
	(
		if nsx "$2" nc -z -w 3 "$3" "$4" >/dev/null 2>&1; then echo ok >"$PROBE_DIR/$1"; else echo no >"$PROBE_DIR/$1"; fi
	) &
	PROBE_PIDS+=($!)
}
wait_probes() {
	wait "${PROBE_PIDS[@]}"
	PROBE_PIDS=()
}
result() { cat "$PROBE_DIR/$1" 2>/dev/null; }

# start_listener: a TCP server of the Check's own on host1, port 9099 (not a telnet port).
start_listener() {
	# ip netns exec replaces itself with nc, so $! is the server itself (not a subshell that cleanup would leave it behind).
	ip netns exec host1 nc -lk -p 9099 >/dev/null 2>&1 </dev/null &
	LISTENER_PID=$!
	local i
	for i in $(seq 50); do
		nsx host1 ss -Hltn | awk '{n = split($4, a, ":"); if (a[n] == "9099") up = 1} END {exit !up}' && return 0
		sleep 0.1
	done
	return 1
}

# telnet_policy INSIDE_TO_OUTSIDE: shared by Checks 02 and 03. INSIDE_TO_OUTSIDE is "no" (Task 2.C)
# or "yes" (Task 3.B): whether host1 can reach hosta's telnet server.
telnet_policy() {
	local inside_out=$1 n
	ends_untouched
	# Each telnet server answers from its own network, so a failure below is router's doing.
	probe live5 host2 192.168.60.5 23
	probe live6 host3 192.168.60.6 23
	probe live7 host1 192.168.60.7 23
	probe liveA main 10.9.0.5 23
	probe inside host1 192.168.60.6 23
	start_listener || problem "The Check could not start its own test server on host1."
	probe rate_in host2 192.168.60.5 9099
	wait_probes
	for n in live5:192.168.60.5 live6:192.168.60.6 live7:192.168.60.7 liveA:10.9.0.5; do
		[ "$(result "${n%%:*}")" = ok ] || problem "The telnet server at ${n#*:} does not answer from its own network. Restore it."
	done
	[ "$(result rate_in)" = ok ] || problem "The Check's test server on host1 does not answer from its own network."
	[ "$(result inside)" = ok ] || problem "host1 cannot telnet to 192.168.60.6, a host on its own network."
	if [ "${#PROBLEMS[@]}" -gt 0 ]; then
		finish
		return
	fi
	probe a5 hosta 192.168.60.5 23
	probe a6 hosta 192.168.60.6 23
	probe a7 hosta 192.168.60.7 23
	probe a5x hosta 192.168.60.5 9099
	probe h1a host1 10.9.0.5 23
	wait_probes
	[ "$(result a5)" = ok ] || problem "From hosta, telnet to 192.168.60.5 does not connect. It should."
	[ "$(result a6)" = no ] || problem "From hosta, telnet to 192.168.60.6 connects. It should not."
	[ "$(result a7)" = no ] || problem "From hosta, telnet to 192.168.60.7 connects. It should not."
	[ "$(result a5x)" = no ] || problem "From hosta, a TCP connection to another server on 192.168.60.5 connects. It should not."
	if [ "$inside_out" = yes ]; then
		[ "$(result h1a)" = ok ] || problem "From host1, telnet to 10.9.0.5 does not connect. It should."
	else
		[ "$(result h1a)" = no ] || problem "From host1, telnet to 10.9.0.5 connects. It should not."
	fi
	finish
}
