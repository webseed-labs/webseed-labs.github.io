#!/bin/bash
# Task 4: client's route to 192.168.60.5 leaves through a TUN device, plain forwarding in router
# is blocked while this runs, and host1 itself receives the echo request. SEED's Task 4 does not
# expect a reply yet (the return path is Task 5), so a reply is neither required nor a failure.
. /opt/seed/lab/lib/vpn.sh
vpn_need_tun client 192.168.60.5 "client"
vpn_guard router
vpn_ping client noreply
case $? in
0) echo "host1 received client's ping through the tunnel." ;;
*) fail "host1 never received client's ping. Is the tunnel running at both ends, and does client send packets for 192.168.60.0/24 into it?" ;;
esac
