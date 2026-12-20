#!/bin/bash
# Task 2: client can ping 192.168.60.5, through a tunnel (a TUN device on client, and plain
# forwarding in server blocked while this runs), and host-v sees the request.
. /opt/seed/lab/lib/vpn.sh
vpn_need_tun client 192.168.60.5 "client"
vpn_guard server
vpn_ping client $((100 + RANDOM % 800)) 3
case $? in
0) echo "client pinged 192.168.60.5 through the tunnel." ;;
1) fail "client's ping to 192.168.60.5 got no reply. Is the tunnel running at both ends, and can the reply find its way back?" ;;
*) fail "client got a reply, but host-v never received the request, so the packets did not travel through a tunnel to host-v." ;;
esac
