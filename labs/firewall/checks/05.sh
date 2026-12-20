#!/bin/bash
# Task 5: UDP datagrams from hosta to 10.9.0.11:8080 reach host1, host2 and host3 through router's DNAT.
# The datagrams carry a random token and each uses a new source port (the kernel
# keeps one address translation per flow). Each host counts the datagrams with
# that token that arrive from 10.9.0.5 for its own address: a forwarded packet,
# not one a relay on router sent.
. /opt/seed/lab/lib/fw.sh
ends_untouched
if [ "${#PROBLEMS[@]}" -gt 0 ]; then
	finish
	exit 1
fi
# A correct random-mode split sends each datagram to each host with probability 1/3. A host gets
# fewer than MIN of TOTAL with probability at most 3 * P(Binomial(60, 1/3) < 3), about 4e-8
# (under one run in 20 million). A host that gets none always fails.
TOTAL=60
MIN=3
token=$(head -c 8 /dev/urandom | od -An -tx1 | tr -d ' \n')
ADDR_host1=192.168.60.5 ADDR_host2=192.168.60.6 ADDR_host3=192.168.60.7
for h in host1 host2 host3; do
	a=ADDR_$h
	ip netns exec "$h" tcpdump -Z root -U -n -i eth0 -w "$PROBE_DIR/$h.pcap" "udp and src host 10.9.0.5 and dst host ${!a} and dst port 8080" >/dev/null 2>"$PROBE_DIR/$h.err" &
	echo $! >"$PROBE_DIR/$h.pid"
done
for _ in $(seq 100); do
	ready=1
	for h in host1 host2 host3; do grep -F 'listening on' "$PROBE_DIR/$h.err" >/dev/null 2>&1 || ready=0; done
	[ "$ready" = 1 ] && break
	sleep 0.1
done
if [ "$ready" != 1 ]; then
	for h in host1 host2 host3; do kill "$(cat "$PROBE_DIR/$h.pid")" 2>/dev/null || true; done
	echo "The check could not start its packet counter on one of the inside hosts; press Check again."
	exit 1
fi
ip netns exec hosta python3 - "$token" "$TOTAL" <<'PY'
import socket, sys, time
token, total = sys.argv[1], int(sys.argv[2])
for i in range(total):
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.sendto(("%s-%d" % (token, i)).encode(), ("10.9.0.11", 8080))
    s.close()
    time.sleep(0.03)
PY
sleep 1
for h in host1 host2 host3; do kill "$(cat "$PROBE_DIR/$h.pid")" 2>/dev/null || true; done
sleep 0.5
bad=0
for h in host1 host2 host3; do
	n=$(tcpdump -n -A -r "$PROBE_DIR/$h.pcap" 2>/dev/null | grep -o "$token-[0-9]*" | sort -u | wc -l)
	echo "$h received $n of $TOTAL datagrams."
	[ "$n" -ge "$MIN" ] || bad=1
done
if [ "$bad" = 1 ]; then
	echo "Each of host1, host2 and host3 should receive a share of the datagrams sent from hosta to 10.9.0.11 port 8080."
	exit 1
fi
