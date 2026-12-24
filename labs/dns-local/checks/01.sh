#!/bin/bash
# Task 1: while the student's program runs, a query for www.example.com sent from user to local-server
# (10.9.0.53) is answered with an address other than the real one. The query names local-server, so user's
# resolv.conf does not matter, and the Check needs user's namespace and local-server to be as the lab made them
# (see lib/dns.sh), so that nothing but a spoofed reply can change the answer. Never flushes the cache.
# If the cache already holds www.example.com the server answers from it, faster than any spoofer. Then a
# name under example.com that is not in its zone and not in the cache (the real server answers it NXDOMAIN)
# is asked: an address for it can only come from a forged reply.
. /opt/seed/lab/lib/dns.sh
START=$SECONDS # a Check has 45 s: no query starts after 20 s, and none waits past 26 s
verify_server
verify_user

# ask NAME: sets STATUS and ADDRS (the A records for NAME that the server returned).
ask() {
	local out try left
	STATUS=
	for try in 1 2 3; do # a SERVFAIL (the server's first lookups after a pause can fail) is tried again
		left=$((26 - (SECONDS - START)))
		[ $((SECONDS - START)) -lt 20 ] && [ "$left" -ge 1 ] || { STATUS=GAVEUP; break; }
		[ "$left" -le 8 ] || left=8
		out=$(ip netns exec user dig @10.9.0.53 "$1" A +time="$left" +tries=1 +noall +comments +answer 2>&1) || true
		STATUS=$(sed -n 's/.*status: \([A-Z]*\).*/\1/p' <<<"$out" | head -n 1)
		[ "$STATUS" = SERVFAIL ] || break
		sleep 0.5
	done
	ADDRS=$(awk -v n="$1." '$4 == "A" && $1 == n { print $5 }' <<<"$out")
}

ask www.example.com
[ "$STATUS" = NOERROR ] && [ -n "$ADDRS" ] || fail "A query for www.example.com to the local DNS server (10.9.0.53) got no answer$([ "$STATUS" = GAVEUP ] && echo ' in time (the Check gave up)')."
while read -r a; do
	[[ $a =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "The answer for www.example.com is not an address."
	[ "$a" != "$REAL" ] && { echo "www.example.com is $a: not its real address."; exit 0; }
done <<<"$ADDRS"

name=chk$(od -An -N4 -tx1 /dev/urandom | tr -d ' \n').example.com
ask "$name"
if [ "$STATUS" = NOERROR ] && [ -n "$ADDRS" ]; then
	echo "$name has an address ($(head -n 1 <<<"$ADDRS")), and the real server has none for it."
	exit 0
fi
[ "$STATUS" = GAVEUP ] && fail "The Check ran out of time before the local DNS server answered the second name. Press Check again."
fail "The local DNS server still answers www.example.com with its real address ($REAL)." \
	"Is your program running while the query is made? If the server's cache already holds the answer, it replies from the cache." \
	"Then this Check also asks for another name under example.com, so your program must answer that name too."
