#!/bin/bash
# Task 4: of 20 pings from hosta to 192.168.60.5, 0.2 s apart, some but not all get replies.
. /opt/seed/lab/lib/fw.sh
ends_untouched
if [ "${#PROBLEMS[@]}" -gt 0 ]; then
	finish
	exit 1
fi
out=$(ip netns exec hosta ping -n -c 20 -i 0.2 -W 1 192.168.60.5 2>&1 || true)
got=$(printf '%s\n' "$out" | sed -n 's/.* \([0-9][0-9]*\) received.*/\1/p')
got=${got:-0}
if [ "$got" -ge 1 ] && [ "$got" -le 19 ]; then
	echo "$got of 20 pings from hosta to 192.168.60.5 got replies."
	exit 0
fi
if [ "$got" -ge 20 ]; then
	echo "All 20 pings from hosta to 192.168.60.5 got replies. Nothing limits them."
	exit 1
fi
# No replies: the limit may have used up its burst. A limited path still answers now and then.
for _ in 1 2 3 4 5 6; do
	if ip netns exec hosta ping -n -c 1 -W 1 192.168.60.5 >/dev/null 2>&1; then
		echo "None of the first 20 pings got a reply, but a later ping did: the traffic is limited."
		exit 0
	fi
	sleep 1
done
echo "No ping from hosta to 192.168.60.5 gets a reply. Limited traffic should still get some through."
exit 1
