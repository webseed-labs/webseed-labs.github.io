#!/bin/bash
# Task 4: client can ping 192.168.60.5, through a tunnel (a TUN device on client, and plain
# forwarding in router blocked while this runs), and host1 sees the request.
. /opt/seed/lab/lib/vpn.sh
vpn_need_tun client 192.168.60.5 "client"
vpn_guard router
vpn_ping client
case $? in
0) echo "client pinged 192.168.60.5 through the tunnel." ;;
1) fail "client's ping to 192.168.60.5 got no reply. Is the tunnel running at both ends, and can the reply find its way back?" ;;
*) fail "client got a reply, but host1 never received the request, so the packets did not travel through a tunnel to host1." ;;
esac
