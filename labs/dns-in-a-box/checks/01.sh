#!/bin/bash
# Task 1: the example.edu server (10.9.0.65) answers authoritatively for the records of example.edu.
. /opt/seed/lab/lib/dns.sh
NAME=www.example.edu TLD=edu DOM=example.edu
verify_hosts
authoritative $A_DOM "$NAME" "The $DOM server"
ask $A_DOM "$DOM" +norec
[ "$STATUS" = NOERROR ] && has_flag aa && [ -n "$(rrs ANSWER | awk -v n="$DOM." '$1 == n && $2 == "A" { print $3 }')" ] ||
	fail "The $DOM server answers $NAME, but not $DOM itself (the zone's own name) with an address."
echo "$NAME is $(head -n 1 <<<"$ANSWERS"), answered by the $DOM server itself."
