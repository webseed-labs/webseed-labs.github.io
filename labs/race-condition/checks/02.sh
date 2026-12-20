#!/bin/bash
# Task 2: passes when /etc/passwd has a line with user id 0, other than root's,
# that was not in the copy made at setup (/var/lib/seed/passwd.orig). It reads
# two files and starts nothing, so it is quick.
set -uo pipefail

orig=/var/lib/seed/passwd.orig
if [ ! -r "$orig" ]; then
	echo "The copy of the original /etc/passwd is missing, so Check cannot compare. Restart the lab."
	exit 1
fi
while IFS= read -r line || [ -n "$line" ]; do
	IFS=: read -r name _ uid _ <<<"$line"
	[ "$name" != root ] || continue
	[[ "$uid" =~ ^[0-9]+$ ]] || continue
	[ "$((10#$uid))" -eq 0 ] || continue
	if ! grep -Fxq -e "$line" "$orig"; then
		echo "/etc/passwd has a new account with user id 0."
		exit 0
	fi
done </etc/passwd
echo "/etc/passwd has no new line with user id 0 yet. Task 2 asks you to add one, as a normal user, through the Set-UID program."
exit 1
