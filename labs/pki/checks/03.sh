#!/bin/bash
# Task 3: passes when a server.crt under ~/lab is signed by the student's own
# ca.crt and has at least three DNS names.
. /opt/seed/lab/lib/pki.sh
cas=$(own_cas)
if [ -z "$cas" ]; then
	echo "There is no ca.crt of your own under ~/lab yet (Task 1)."
	exit 1
fi
list=$(files server.crt)
if [ -z "$list" ]; then
	echo "There is no server.crt under ~/lab yet."
	exit 1
fi
msg=
while IFS= read -r f; do
	if ! is_cert "$f"; then
		[ -n "$msg" ] || msg="$f is not a certificate."
		continue
	fi
	signed=
	while IFS= read -r ca; do
		if openssl verify -CAfile "$ca" "$f" >/dev/null 2>&1; then signed=1; fi
	done <<<"$cas"
	if [ -z "$signed" ]; then
		[ -n "$msg" ] || msg="$f does not verify against your ca.crt."
		continue
	fi
	n=$(dns_names cert "$f" | sort -u | wc -l)
	if [ "$n" -ge 3 ]; then exit 0; fi
	[ -n "$msg" ] || msg="$f has $n DNS name(s) in its subject alternative name. It needs at least three."
done <<<"$list"
echo "$msg"
exit 1
