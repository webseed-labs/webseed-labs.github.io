#!/bin/bash
# Task 1: the victim's route to 192.168.60.5 goes via 10.9.0.111 because the kernel accepted an
# ICMP redirect, not because a route was added by hand. The victim is root in its own namespace,
# so the routing table must be exactly as the lab set it up, and the route must be the kernel's
# learned exception ("cache <redirected>").
V="ip netns exec victim"
fail() {
	echo "$1"
	exit 1
}
# The tables (every table except the local one, which only lists addresses) hold
# the two routes of a fresh lab, and nothing else: no host route, no changed /24 route.
want=$(printf '%s\n' "10.9.0.0/24 dev eth0 proto kernel scope link src 10.9.0.5" "192.168.60.0/24 via 10.9.0.11 dev eth0")
have=$($V ip -4 route show table all | grep -v " table local" | sed "s/[[:space:]]*\$//" | sort)
[ "$have" = "$(printf '%s\n' "$want" | sort)" ] ||
	fail "The victim's routing table has been changed. A redirect must not change it: it only adds a short-lived entry to the routing cache."
[ "$($V ip -4 rule show | wc -l)" = 3 ] || fail "The victim has extra routing rules. Remove them."
route=$($V ip route get 192.168.60.5 2>&1)
case $route in
*"via 10.9.0.111 "*) ;;
*) fail "The victim still sends packets for 192.168.60.5 via the router, not via 10.9.0.111. The redirect has not been accepted, or it has expired." ;;
esac
case $route in
*"<redirected>"*) ;;
*) fail "The route via 10.9.0.111 is not one the kernel learned from an ICMP redirect." ;;
esac
$V ip route show cache | grep -F 'via 10.9.0.111' >/dev/null || fail "The routing cache has no entry via 10.9.0.111."
echo "The victim's route to 192.168.60.5 goes via 10.9.0.111 (learned from a redirect)."
