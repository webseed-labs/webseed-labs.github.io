#!/bin/bash
# Task 3: /home/seed/.rhosts holds "+ +", written while X-Terminal's rshd served a spoofed connection from
# the trusted server, and rsh from the attacker to X-Terminal now works for seed.
. /opt/seed/lab/lib/mitnick.sh
f=/home/seed/.rhosts
if [ ! -f "$f" ] || [ -L "$f" ]; then
	echo "There is no /home/seed/.rhosts on X-Terminal."
	exit 1
fi
if ! awk '$1 == "+" && $2 == "+" && NF == 2 {f = 1} END {exit !f}' "$f"; then
	echo "/home/seed/.rhosts on X-Terminal does not have a line with \"+ +\"."
	exit 1
fi
t=$(mtime "$f")
if ! after_setup "$t" || ! in_spoofed_session "$t" || ! in_spoofed_session "$(ctime "$f")"; then
	echo "X-Terminal's rsh server has no record of writing /home/seed/.rhosts for a spoofed connection from the trusted server (10.9.0.6). The line has to come from the attack."
	exit 1
fi
out=$(cd /home/seed && timeout 10 runuser -u seed -- timeout 8 rsh 10.9.0.5 date </dev/null 2>&1)
rc=$?
if [ "$rc" -ne 0 ] || ! grep -E "^[A-Z][a-z]{2} .* [0-9]{4}$" <<<"$out" >/dev/null; then
	echo "rsh 10.9.0.5 date as seed from the attacker's machine does not work yet (exit status $rc): ${out:0:200}"
	exit 1
fi
echo "rsh from the attacker's machine to X-Terminal works without a password, through the backdoor."
