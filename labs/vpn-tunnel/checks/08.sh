#!/bin/bash
# Task 8: hosta can ping 192.168.60.5 through a tunnel between crouter and router (a TUN device
# on crouter, and plain forwarding in both routers blocked while this runs).
. /opt/seed/lab/lib/vpn.sh
vpn_need_tun crouter 192.168.60.5 "crouter"
vpn_guard router crouter
vpn_ping hosta
case $? in
0) echo "hosta pinged 192.168.60.5 through the tunnel between crouter and router." ;;
1) fail "hosta's ping to 192.168.60.5 got no reply. Is the tunnel between crouter and router running, and can the reply find its way back?" ;;
*) fail "hosta got a reply, but host1 never received the request, so the packets did not travel through a tunnel to host1." ;;
esac
