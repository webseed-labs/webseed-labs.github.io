#!/bin/bash
# Task 3: passes when SEED's edit backend, unsafe_edit_backend.php, has made
# three changes, each in one request: the logged-in employee's own salary
# (3.1); Boby's salary, to 1, while someone else was logged in (3.2); and
# Boby's password hash, while someone else was logged in (3.3). The evidence
# is the lab's event log, which only Apache (www-data) and root can write:
# lib/sqli-prepend.php adds a line for every request to the backend, with the
# salaries and hashes from just before and just after it. A change made with
# mysql happens between requests, so it does not count.
set -uo pipefail
log=/var/log/seed-sqli/events.log
done=$(awk -F'\t' '
	{ delete f; for (i = 1; i <= NF; i++) { k = $i; sub(/=.*/, "", k); v = $i; sub(/^[^=]*=/, "", v); f[k] = v } }
	f["page"] == "edit" && f["uid"] != "" {
		split(f["salary"], s, ","); split(f["boby_salary"], b, ","); split(f["boby_hash"], h, ",")
		if (s[1] != s[2]) t1 = 1
		if (f["boby"] != "" && f["uid"] != f["boby"]) {
			if (b[1] != "1" && b[2] == "1") t2 = 1
			if (h[1] != h[2]) t3 = 1
		}
	}
	END { print (t1 ? 1 : 0) (t2 ? 1 : 0) (t3 ? 1 : 0) }' "$log" 2>/dev/null)
[ "$done" = 111 ] && exit 0
line() {
	if [ "$1" = 1 ]; then echo "Task $2: done."; else echo "Task $2: not yet. $3"; fi
}
line "${done:0:1}" 3.1 "No employee's edit has changed their own salary."
line "${done:1:1}" 3.2 "No other employee's edit has set Boby's salary to 1."
line "${done:2:1}" 3.3 "No other employee's edit has changed Boby's password."
echo "Only changes made by the Edit Profile page, for an employee who has logged in, count."
exit 1
