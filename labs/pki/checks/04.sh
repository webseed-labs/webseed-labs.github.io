#!/bin/bash
# Task 4: passes when Apache on 10.9.0.80:443 serves the first name of a
# server.crt with a certificate that verifies against the student's ca.crt.
. /opt/seed/lab/lib/pki.sh
cas=$(own_cas)
if [ -z "$cas" ]; then
	echo "There is no ca.crt of your own under ~/lab yet (Task 1)."
	exit 1
fi
list=$(files server.crt)
if [ -z "$list" ]; then
	echo "There is no server.crt under ~/lab yet (Task 3)."
	exit 1
fi
if ! https_up; then
	echo "Nothing answers on 10.9.0.80:443. Is Apache running?"
	exit 1
fi
msg=
while IFS= read -r f; do
	is_cert "$f" || continue
	name=$(dns_names cert "$f" | head -n 1)
	[ -n "$name" ] || continue
	while IFS= read -r ca; do
		if serves "$name" "$ca"; then exit 0; fi
		[ -n "$msg" ] || msg="The certificate that 10.9.0.80:443 gives for $name does not verify against your ca.crt for that name."$'\n'$(grep -m3 -E 'verify error|Verify return code' <<<"$OUT" || true)
	done <<<"$cas"
done <<<"$list"
echo "${msg:-No server.crt under ~/lab has a DNS name.}"
exit 1
