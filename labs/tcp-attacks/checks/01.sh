#!/bin/bash
# Passes while the victim's telnet port has at least min(20, its backlog)
# half-open connections. (WebSeed: on this kernel ss falls back to /proc for
# state syn-recv and prints a harmless RTNETLINK error, and the fallback does
# not carry a listener's backlog; so count SYN_RECV (state 03) on local port 23
# (hex 0017) straight from /proc/net/tcp, and use the backlog only when ss
# gives a positive integer.)
n=$(ip netns exec victim awk 'NR > 1 && $4 == "03" && $2 ~ /:0017$/' /proc/net/tcp | wc -l)
backlog=$(ip netns exec victim ss -Hltn '( sport = :23 )' 2>/dev/null | awk 'NR == 1 {print $3}')
need=20
case $backlog in
'' | *[!0-9]*) ;;
*) [ "$backlog" -lt 1 ] || [ "$backlog" -ge "$need" ] || need=$backlog ;;
esac
if [ "$n" -ge "$need" ] && [ "$n" -ge 1 ]; then
	echo "The victim has $n half-open telnet connections, which meets what the task asks for."
	exit 0
fi
echo "The victim has $n half-open telnet connections ($need needed). Run Check while your SYN flood is running."
exit 1
