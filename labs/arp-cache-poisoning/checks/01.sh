#!/bin/bash
# Task 1: hosta's entry for hostb's address has hostm's MAC, learned from ARP packets.
. /opt/seed/lab/lib/arp.sh
if arp_poisoned hosta 10.9.0.6; then exit 0; fi
echo "Poison hosta's cache from hostm, then Check while the entry is still there."
exit 1
