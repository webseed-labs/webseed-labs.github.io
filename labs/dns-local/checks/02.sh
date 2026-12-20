#!/bin/bash
# Task 2: local-server's cache holds www.example.com with an address other than the real one.
# Needs local-server unchanged (see lib/dns.sh). Never flushes the cache.
. /opt/seed/lab/lib/dns.sh
verify_server
dump_cache
addrs=$(cache_rrs www.example.com. A <<<"$DUMP")
[ -n "$addrs" ] || fail "The local DNS server's cache has no record for www.example.com."
while read -r a; do
	[[ $a =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]] || continue
	[ "$a" != "$REAL" ] && { echo "The cache holds www.example.com as $a."; exit 0; }
done <<<"$addrs"
fail "The cache holds www.example.com only with its real address ($REAL)."
