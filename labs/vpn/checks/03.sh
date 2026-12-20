#!/bin/bash
# Task 3: the same ping as Task 2, and while it runs, all IP traffic on seednet is captured. What crosses between 10.9.0.5 and
# 10.9.0.11 must be TLS, and the ping must show in no packet from any address (lib/tlscap.py judges the capture).
. /opt/seed/lab/lib/vpn.sh
vpn_need_tun client 192.168.60.5 "client"
vpn_guard server
size=$((300 + RANDOM % 500))
pat=$(head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n')
pcap=$(mktemp)
log=$(mktemp)
VPN_TMP="$VPN_TMP $pcap $log"
tcpdump --immediate-mode -U -n -Z root -i seednet -w "$pcap" ip >"$log" 2>&1 &
VPN_BG="$VPN_BG $!"
cap=$!
for _ in $(seq 40); do
	grep -F listening "$log" >/dev/null && break
	sleep 0.1
done
vpn_ping client "$size" 4 "$pat"
rc=$?
sleep 0.3
kill "$cap" 2>/dev/null || true
wait "$cap" 2>/dev/null || true
case $rc in
1) fail "client's ping to 192.168.60.5 got no reply. Is the tunnel running at both ends, and can the reply find its way back?" ;;
2) fail "client got a reply, but host-v never received the request, so the packets did not travel through a tunnel to host-v." ;;
esac
if out=$(python3 /opt/seed/lab/lib/tlscap.py "$pcap" "$pat" $((size * 4))); then
	echo "client pinged 192.168.60.5, and the tunnel's traffic on seednet is TLS."
else
	fail "$out"
fi
