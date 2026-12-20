#!/bin/bash
# Task 4: passes while a process running as www-data has an established TCP
# connection to 10.9.0.1, port 9090 (the reverse shell, with nc listening).
set -uo pipefail
lines=$(ss -Htnp state established dst 10.9.0.1:9090 2>/dev/null)
pids=$(grep -o 'pid=[0-9]*' <<<"$lines" | cut -d= -f2 | sort -u)
for pid in $pids; do
	[ "$(ps -o user= -p "$pid" 2>/dev/null | tr -d ' ')" = www-data ] && exit 0
done
echo "No process of the web server (www-data) is connected to 10.9.0.1, port 9090."
echo "Keep the reverse shell open while you press Check."
exit 1
