#!/bin/bash
# Task 2, Step 1: at the same time, hosta's entry for hostb and hostb's entry for hosta have hostm's MAC.
. /opt/seed/lab/lib/arp.sh
ok=0
arp_poisoned hosta 10.9.0.6 || ok=1
arp_poisoned hostb 10.9.0.5 || ok=1
[ "$ok" = 0 ] && exit 0
echo "Both caches have to be poisoned at once. Send the packets again every 5 seconds, and Check."
exit 1
