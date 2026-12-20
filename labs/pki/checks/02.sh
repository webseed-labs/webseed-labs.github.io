#!/bin/bash
# Task 2: passes when a server.csr under ~/lab asks for at least three DNS names.
. /opt/seed/lab/lib/pki.sh
list=$(files server.csr)
if [ -z "$list" ]; then
	echo "There is no server.csr under ~/lab yet."
	exit 1
fi
msg=
while IFS= read -r f; do
	if ! openssl req -in "$f" -noout -verify >/dev/null 2>&1; then
		[ -n "$msg" ] || msg="$f is not a valid certificate signing request."
		continue
	fi
	n=$(dns_names csr "$f" | sort -u | wc -l)
	if [ "$n" -ge 3 ]; then exit 0; fi
	[ -n "$msg" ] || msg="$f has $n DNS name(s) in its subject alternative name. It needs at least three."
done <<<"$list"
echo "$msg"
exit 1
