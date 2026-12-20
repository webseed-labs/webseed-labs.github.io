#!/bin/bash
# Task 1: passes when a format program on either server has crashed: the server's
# log says its child was killed by a crash signal (SIGILL 4, SIGABRT 6, SIGBUS 7,
# SIGFPE 8, SIGSEGV 11).
for n in 1 2; do
	log=/var/log/seed/fmt-server-$n.log
	if grep -a -E 'ended: killed by signal (4|6|7|8|11) ' "$log" >/dev/null 2>&1; then
		echo "A format program on server $n crashed (see $log)."
		exit 0
	fi
done
echo "No format program has crashed yet. The server's log says how each one ended; the end of server 1's log:"
tail -n 6 /var/log/seed/fmt-server-1.log 2>/dev/null | cut -c 1-120
exit 1
