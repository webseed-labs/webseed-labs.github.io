#!/bin/bash
# Task 7: host1 has no default route, and client's ping through the tunnel still gets replies.
. /opt/seed/lab/lib/vpn.sh
[ -z "$(ip -n host1 -4 route show default)" ] || fail "host1 still has a default route."
vpn_need_tun client 192.168.60.5 "client"
vpn_guard router
vpn_ping client
case $? in
0) echo "host1 has no default route and still answers client's ping through the tunnel." ;;
1) fail "client's ping to 192.168.60.5 got no reply. host1 has no default route: can its replies find their way back?" ;;
*) fail "client got a reply, but host1 never received the request, so the packets did not travel through a tunnel to host1." ;;
esac
