#!/bin/bash
# Task 1: passes when a format program on either server has crashed: the
# server's events file (root only, written by the server, not by anything sent
# to it) has a child that was running the format program and was killed by a
# crash signal (SIGILL 4, SIGABRT 6, SIGBUS 7, SIGFPE 8, SIGSEGV 11).
# An event is "pid how N name": how is "exit" or "signal".
for n in 1 2; do
	if awk '$2 == "signal" && $3 ~ /^(4|6|7|8|11)$/ && $4 == "format" {f = 1} END {exit !f}' "/var/log/seed/fmt-events-$n.log" 2>/dev/null; then
		echo "A format program on server $n crashed (see /var/log/seed/fmt-server-$n.log)."
		exit 0
	fi
done
echo "No format program has crashed yet. The server's log says how each one ended; the end of server 1's log:"
tail -n 6 /var/log/seed/fmt-server-1.log 2>/dev/null | cut -c 1-120
exit 1
