#!/bin/bash
# Task 2.B: passes when a server's log has the secret message, which ends with
# this lab's random word (kept in a root-only file, so typing the message does not pass).
word=$(cat /var/lib/seed/fmt-secret 2>/dev/null)
for n in 1 2; do
	log=/var/log/seed/fmt-server-$n.log
	if [ -n "$word" ] && grep -a -F "A secret message $word" "$log" >/dev/null 2>&1; then
		echo "Server $n printed its secret message (see $log)."
		exit 0
	fi
done
echo "No server has printed its secret message yet. The end of server 1's log:"
tail -n 8 /var/log/seed/fmt-server-1.log 2>/dev/null | cut -c 1-120
exit 1
