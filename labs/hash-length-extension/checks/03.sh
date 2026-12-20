#!/bin/bash
# Task 3: passes when the server's request log (root only) holds a request that
# has download=secret.txt and a %80 padding byte in its query, and whose
# response held the contents of secret.txt. The log is written by the launcher,
# lib/hashlen-server.py.
set -u
log=/var/log/seed/hashlen-requests.log
if [ ! -s "$log" ]; then
	echo "The server has not received any request yet. Send your forged request to www.seedlab-hashlen.com."
	exit 1
fi
if awk -F'\t' '
	$1 == "200" && $2 == "1" && tolower($3) ~ /(^|&)download=secret\.txt(&|$)/ && tolower($3) ~ /%80/ { found = 1 }
	END { exit !found }' "$log"; then
	exit 0
fi
if awk -F'\t' 'tolower($3) ~ /%80/ && tolower($3) ~ /download=secret\.txt/' "$log" | grep -q .; then
	echo "The server has seen a request with padding and download=secret.txt, but it did not send secret.txt back. Is the MAC right?"
elif awk -F'\t' '$2 == "1"' "$log" | grep -q .; then
	echo "The server has sent you secret.txt, but not for a request with padding (%80) in front of the download command."
else
	echo "The server has not yet seen a request with padding (%80) and download=secret.txt in its query. Send the forged request."
fi
exit 1
