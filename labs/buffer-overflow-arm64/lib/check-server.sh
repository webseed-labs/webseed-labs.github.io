#!/bin/bash
# check-server.sh N: passes when server N has run a command from the
# student's payload: its log shows that command's output (SEED's
# "(^_^) SUCCESS SUCCESS (^_^)", "Hello 64", or id's "uid=0(root)"), or a
# program the payload started, such as a reverse shell, is still running.
n=$1
log=/var/log/seed/bof-server-$n.log
if grep -E 'SUCCESS SUCCESS|Hello 64|uid=0\(root\)' "$log" >/dev/null 2>&1; then
	echo "Server $n ran your shellcode's command (see $log)."
	exit 0
fi
pid=$(cat "/run/seed/bof-server-$n.pid" 2>/dev/null)
if [ -n "$pid" ] && ps -o comm= --ppid "$pid" | grep -vxE 'stack|server' >/dev/null; then
	echo "A program your payload started is running on server $n (a reverse shell?)."
	exit 0
fi
echo "Server $n has not run a command from your payload yet. The end of its log:"
tail -n 5 "$log" 2>/dev/null
echo "If you used a reverse shell, keep it open while you press Check."
exit 1
