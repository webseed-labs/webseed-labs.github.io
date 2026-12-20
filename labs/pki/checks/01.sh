#!/bin/bash
# Task 1: passes when a ca.crt under ~/lab is a self-signed CA certificate.
. /opt/seed/lab/lib/pki.sh
list=$(files ca.crt)
if [ -z "$list" ]; then
	echo "There is no ca.crt under ~/lab yet. Make your CA's certificate and keep it there."
	exit 1
fi
first=
while IFS= read -r f; do
	if p=$(ca_problem "$f"); then exit 0; fi
	[ -n "$first" ] || first=$p
done <<<"$list"
echo "$first"
exit 1
