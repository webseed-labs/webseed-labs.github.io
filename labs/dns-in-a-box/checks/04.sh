#!/bin/bash
# Task 4: the root server (10.9.0.30) delegates edu to the edu server, with its address.
. /opt/seed/lab/lib/dns.sh
NAME=www.example.edu TLD=edu DOM=example.edu
verify_hosts
refers $A_ROOT "$NAME" "$TLD" $A_TLD "The root server"
echo "The root server delegates $TLD to $(head -n 1 <<<"$NS"), $A_TLD."
