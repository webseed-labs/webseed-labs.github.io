#!/bin/bash
# Task 5: the local DNS server (10.9.0.53) resolves www.example.edu by recursion, from the root server.
# See lib/dns.sh check_resolver for what is tested, and why a shortcut does not pass.
. /opt/seed/lab/lib/dns.sh
verify_hosts
check_chain
check_resolver
echo "The local DNS server resolved $NAME from the root server: $(head -n 1 <<<"$ANSWERS")."
