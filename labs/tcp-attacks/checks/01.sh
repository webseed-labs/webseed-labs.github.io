#!/bin/bash
# Passes while the victim's telnet port has as many half-open connections as
# its queue allows, or at least 20. (WebSeed: on this kernel ss prints a
# harmless RTNETLINK error for state syn-recv and falls back to /proc, so the
# first ss has its stderr dropped.)
n=$(ip netns exec victim ss -Hn state syn-recv '( sport = :23 )' 2>/dev/null | wc -l)
backlog=$(ip netns exec victim ss -Hltn '( sport = :23 )' | awk 'NR == 1 {print $3}')
need=20
[ -z "$backlog" ] || [ "$backlog" -ge "$need" ] || need=$backlog
if [ "$n" -ge "$need" ]; then
	echo "The victim has $n half-open telnet connections: its queue is full."
	exit 0
fi
echo "The victim has $n half-open telnet connections ($need needed). Run Check while your SYN flood is running."
exit 1
