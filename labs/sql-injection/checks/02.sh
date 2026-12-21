#!/bin/bash
# Tasks 2.1 and 2.2: passes when SEED's login page, unsafe_home.php, has
# logged in as Admin with a password whose hash is not Admin's stored hash.
# The evidence is the lab's event log, which only Apache (www-data) and root
# can write: lib/sqli-prepend.php adds a line for every load of the page.
set -uo pipefail
log=/var/log/seed-sqli/events.log
seen=$(awk -F'\t' '
	{ delete f; for (i = 1; i <= NF; i++) { k = $i; sub(/=.*/, "", k); v = $i; sub(/^[^=]*=/, "", v); f[k] = v } }
	f["page"] == "home" && f["user"] == "Admin" && f["match"] == "0" { other = 1 }
	f["page"] == "home" && f["user"] == "Admin" && f["match"] == "1" { own = 1 }
	END { print other ? "other" : own ? "own" : "none" }' "$log" 2>/dev/null)
case $seen in
other) exit 0 ;;
own)
	echo "The login page has logged in as Admin, but with Admin's own password."
	echo "Task 2 asks you to log in as Admin without knowing the password."
	;;
*) echo "The login page has not logged anyone in as Admin yet." ;;
esac
exit 1
