#!/bin/bash
# check-injected.sh N: passes when server N has run a command from the
# student's payload: its log shows that command's output (SEED's default
# command prints "Hello 64"; `id` prints "uid=0(root) gid=0(root) ..."), or a
# program the payload started, such as a reverse shell, is still running.
# The output ends a line: the command's text in the payload is followed by
# spaces and a "*", and format's own output has no newline before it.
n=$1
log=/var/log/seed/fmt-server-$n.log
if grep -a -E 'Hello 64$|uid=0\(root\) gid=0\(root\)' "$log" >/dev/null 2>&1; then
	echo "Server $n ran your shellcode's command (see $log)."
	exit 0
fi
pid=$(cat "/run/seed/fmt-server-$n.pid" 2>/dev/null)
if [ -n "$pid" ] && ps -o comm= --ppid "$pid" | grep -vxE 'server|format' >/dev/null; then
	echo "A program your payload started is running on server $n (a reverse shell?)."
	exit 0
fi
echo "Server $n has not run a command from your payload yet. The end of its log:"
tail -n 8 "$log" 2>/dev/null | cut -c 1-120
echo "Look for the output of your shellcode's command. If you used a reverse shell, keep it open while you press Check."
exit 1
