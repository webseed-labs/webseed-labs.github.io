#!/bin/bash
# check-injected.sh N: passes when server N has run a program from the
# student's payload: a child of the server ended while running a program other
# than format (the server's events file, which input cannot write, names it),
# or a program the payload started, such as a reverse shell, is still running
# under the server (the process table).
n=$1
log=/var/log/seed/fmt-server-$n.log
if awk '$4 != "format" && $4 != "server" {f = 1} END {exit !f}' "/var/log/seed/fmt-events-$n.log" 2>/dev/null; then
	echo "Server $n ran a program from your payload (see $log)."
	exit 0
fi
pid=$(cat "/run/seed/fmt-server-$n.pid" 2>/dev/null)
if [ -n "$pid" ] && ps -o comm= --ppid "$pid" | grep -vxE 'server|format' >/dev/null; then
	echo "A program your payload started is running on server $n (a reverse shell?)."
	exit 0
fi
echo "Server $n has not run a program from your payload yet. The end of its log:"
tail -n 8 "$log" 2>/dev/null | cut -c 1-120
echo "Look for the output of your shellcode's command. If you used a reverse shell, keep it open while you press Check."
exit 1
