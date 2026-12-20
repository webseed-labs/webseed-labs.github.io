#!/bin/bash
# Task 2: the edu server (10.9.0.60) delegates example.edu to the example.edu server, with its address.
. /opt/seed/lab/lib/dns.sh
NAME=www.example.edu TLD=edu DOM=example.edu
verify_hosts
refers $A_TLD "$NAME" "$DOM" $A_DOM "The $TLD server"
echo "The $TLD server delegates $DOM to $(head -n 1 <<<"$NS"), $A_DOM."
