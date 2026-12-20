#!/bin/bash
# Task 3: local-server's cache holds example.com's name server as ns.attacker32.com.
# Needs local-server unchanged (see lib/dns.sh). Never flushes the cache.
. /opt/seed/lab/lib/dns.sh
verify_server
dump_cache
ns=$(cache_rrs example.com. NS <<<"$DUMP")
[ -n "$ns" ] || fail "The local DNS server's cache has no name server for example.com."
grep -qx 'ns\.attacker32\.com\.' <<<"$ns" && { echo "The cache holds ns.attacker32.com as a name server of example.com."; exit 0; }
fail "The cache holds no ns.attacker32.com among example.com's name servers."
