#!/bin/bash
# Task 3.C: passes when a format program has held the value Task 3.C asks for
# in `target` after printf(), as 64 bits: 0x00000000aabbccdd. format writes the
# value to a file only root can read (/var/log/seed/fmt-target.log, one line of
# 16 hex digits per run), so text sent to a server cannot fake it.
rec=/var/log/seed/fmt-target.log
if awk '$0 == "00000000aabbccdd" {f = 1} END {exit !f}' "$rec" 2>/dev/null; then
	echo "A format program on a server had the value Task 3.C asks for in its target variable after printf()."
	exit 0
fi
echo "No server's target variable has had Task 3.C's value after printf() yet. The last values after printf() in the logs:"
grep -a -o "value (after): .*" /var/log/seed/fmt-server-[12].log 2>/dev/null | tail -n 4 | cut -c 1-100
exit 1
