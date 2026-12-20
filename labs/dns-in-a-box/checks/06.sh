#!/bin/bash
# Task 6: the VM resolves www.example.edu through the local DNS server, with no @ in the dig command.
# dig reads /etc/resolv.conf, and its SERVER line says which server answered.
. /opt/seed/lab/lib/dns.sh
verify_hosts
check_chain
check_resolver
OUT=$(dig "$NAME" A +time=3 +tries=1 +noall +comments +answer +stats 2>&1) || true
STATUS=$(sed -n 's/.*status: \([A-Z]*\).*/\1/p' <<<"$OUT" | head -n 1)
FLAGS=$(sed -n 's/^;; flags: \([a-z ]*\);.*/\1/p' <<<"$OUT" | head -n 1)
server=$(sed -n 's/^;; SERVER: \([0-9.]*\)#.*/\1/p' <<<"$OUT" | head -n 1)
[ "$server" = $A_LOCAL ] || fail "A plain dig of $NAME in the VM was answered by ${server:-nobody}, not by the local DNS server ($A_LOCAL)." "Look at the first nameserver line of /etc/resolv.conf."
[ "$STATUS" = NOERROR ] && has_flag ra && ! has_flag aa || fail "The local DNS server's reply to the VM's own query for $NAME is not a resolved answer ($STATUS)."
[ "$(rrs ANSWER | awk -v n="$NAME." '$1 == n && $2 == "A" { print $3 }' | sort)" = "$ANSWERS" ] || fail "The VM's answer for $NAME is not the address $DOM's server gives."
echo "dig $NAME in the VM was answered by $server."
