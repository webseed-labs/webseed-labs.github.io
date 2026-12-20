#!/bin/bash
# Task 2: passes when the server at 10.9.0.43:443 answers with a certificate that
# verifies, for a name in its subject alternative name, against a CA certificate
# the student made (a CA:TRUE certificate under ~/lab).
. /opt/seed/lab/lib/tls.sh
cas=$(own_cas)
if [ -z "$cas" ]; then
	echo "There is no CA certificate of your own under ~/lab yet. Make one (a self-signed certificate that says CA:TRUE)."
	exit 1
fi
# The port is the text after the last colon of the local address ($4).
if ! ip netns exec server ss -Hltn 2>/dev/null | awk '{n = split($4, a, ":"); if (a[n] == "443") up = 1} END {exit !up}'; then
	echo "Nothing listens on 10.9.0.43:443. Is your server running on the server host?"
	exit 1
fi
msg=
tried=0
while IFS= read -r ca; do
	# The names come from the certificates under ~/lab that this CA signed.
	while IFS= read -r f; do
		[ "$f" != "$ca" ] || continue
		is_cert "$f" || continue
		openssl verify -CAfile "$ca" "$f" >/dev/null 2>&1 || continue
		while IFS= read -r name; do
			case $name in '' | \** | *[!A-Za-z0-9.-]*) continue ;; esac
			[ "$tried" -lt 6 ] || break
			tried=$((tried + 1))
			if fetch 10.9.0.43 "$name" "$ca"; then exit 0; fi
			[ -n "$msg" ] || msg="10.9.0.43:443 does not give a certificate for $name that verifies against $ca."$'\n'$(head -n 3 <<<"$BODY")
		done < <(dns_names "$f")
	done < <(find "$LAB" -maxdepth 6 -type f -size -64k 2>/dev/null | sort)
done <<<"$cas"
echo "${msg:-No certificate under ~/lab that your CA signed has a DNS name in its subject alternative name.}"
exit 1
