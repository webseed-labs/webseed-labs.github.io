#!/bin/bash
# Task 1.b: passes when ~/lab/volumes/client-certs, used as openssl's CApath,
# verifies both stand-in sites (the two have different CAs).
. /opt/seed/lab/lib/tls.sh
dir=$LAB/volumes/client-certs
if [ ! -d "$dir" ]; then
	echo "There is no folder $dir yet."
	exit 1
fi
msg=
for site in "www.example.com 10.8.0.11" "www.example.org 10.8.0.12"; do
	name=${site% *} addr=${site#* }
	out=$(timeout 20 openssl s_client -connect "$addr:443" -servername "$name" -CApath "$dir" \
		-verify_hostname "$name" -verify_return_error </dev/null 2>&1) || true
	if [[ $out != *"Verification: OK"* && $out != *"Verify return code: 0 (ok)"* ]]; then
		msg+="$name does not verify with the certificates in client-certs."$'\n'
		msg+=$(grep -m2 -E 'verify error|Verify return code' <<<"$out" || true)$'\n'
	fi
done
if [ -n "$msg" ]; then
	printf '%s' "$msg"
	exit 1
fi
exit 0
