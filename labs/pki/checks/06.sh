#!/bin/bash
# Task 6: passes when Apache on 10.9.0.80:443 serves www.example.com with a
# certificate that verifies against the student's ca.crt for that name.
. /opt/seed/lab/lib/pki.sh
cas=$(own_cas)
if [ -z "$cas" ]; then
	echo "There is no ca.crt of your own under ~/lab yet (Task 1)."
	exit 1
fi
if ! https_up; then
	echo "Nothing answers on 10.9.0.80:443. Is Apache running?"
	exit 1
fi
msg=
while IFS= read -r ca; do
	if serves www.example.com "$ca"; then exit 0; fi
	[ -n "$msg" ] || msg="The certificate that 10.9.0.80:443 gives for www.example.com does not verify against your ca.crt for that name."$'\n'$(grep -m3 -E 'verify error|Verify return code' <<<"$OUT" || true)
done <<<"$cas"
echo "$msg"
exit 1
