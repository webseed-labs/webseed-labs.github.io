#!/bin/bash
# Helpers for the TLS Checks (sourced). A Check reads the student's files under
# ~/lab, which the student controls: only regular files (never links), at most
# 64 KiB, and openssl does the parsing.
LAB=/home/seed/lab
P=/opt/seed/lab/prebuilt

# The stand-in sites' two roots are never "your own CA".
STANDIN_FP=$(for f in "$P"/roots/*.crt; do openssl x509 -noout -fingerprint -sha256 -in "$f"; done)

# files NAME: the regular files called NAME under ~/lab.
files() {
	find "$LAB" -maxdepth 6 -type f -name "$1" -size -64k 2>/dev/null | sort
}

is_cert() {
	openssl x509 -noout -in "$1" >/dev/null 2>&1
}

# in_system_store FILE HASH: whether FILE is one of the distribution's own roots
# (the same certificate as a /etc/ssl/certs/HASH.N link into /usr/share/ca-certificates),
# for example a copy of /etc/ssl/certs/* that a student put in a folder under ~/lab.
in_system_store() {
	local l fp want
	want=$(openssl x509 -noout -fingerprint -sha256 -in "$1")
	for l in /etc/ssl/certs/"$2".[0-9]; do
		[ -e "$l" ] || continue
		case $(readlink -f "$l") in /usr/share/ca-certificates/*) ;; *) continue ;; esac
		fp=$(openssl x509 -noout -fingerprint -sha256 -in "$l" 2>/dev/null) || continue
		[ "$fp" = "$want" ] && return 0
	done
	return 1
}

# own_cas: certificate files under ~/lab that are the student's own self-signed
# CA (CA:TRUE), not one of the stand-in sites' roots or the system's roots. Byte
# copies of the system's roots (a student copies /etc/ssl/certs/* into a folder)
# are dropped first, with one cksum run over all the files. At most 25 of the
# rest are examined and 3 returned, so the Checks that try each of them stay in time.
own_cas() {
	local f fp bc sh ih n=0 seen=0 sys
	sys=$(readlink -f /etc/ssl/certs/*.pem 2>/dev/null | grep '^/usr/share/ca-certificates/' | xargs -r cksum | awk '{print $1 " " $2}')
	while IFS= read -r f; do
		[ "$n" -lt 3 ] && [ "$seen" -lt 25 ] || break
		seen=$((seen + 1))
		is_cert "$f" || continue
		fp=$(openssl x509 -noout -fingerprint -sha256 -in "$f")
		[[ $STANDIN_FP == *"$fp"* ]] && continue
		sh=$(openssl x509 -noout -subject_hash -in "$f")
		ih=$(openssl x509 -noout -issuer_hash -in "$f")
		[ "$sh" = "$ih" ] || continue
		in_system_store "$f" "$sh" && continue
		openssl verify -CAfile "$f" "$f" >/dev/null 2>&1 || continue
		bc=$(openssl x509 -noout -ext basicConstraints -in "$f" 2>/dev/null) || bc=
		[[ $bc == *CA:TRUE* ]] || continue
		echo "$f"
		n=$((n + 1))
	done < <(find "$LAB" -maxdepth 6 -type f -size -64k \( -name '*.crt' -o -name '*.pem' -o -name '*.cert' \) -print0 2>/dev/null | sort -z |
		xargs -0 -r cksum 2>/dev/null | awk -v sys="$sys" 'BEGIN { n = split(sys, a, "\n"); for (i = 1; i <= n; i++) s[a[i]] = 1 } { k = $1 " " $2; sub(/^[0-9]+ [0-9]+ /, ""); if (!(k in s)) print }')
}

# dns_names FILE: the DNS names in a certificate's subject alternative name.
dns_names() {
	local text
	text=$(openssl x509 -in "$1" -noout -ext subjectAltName 2>/dev/null || true)
	grep -o 'DNS:[^, ]*' <<<"$text" | sed 's/^DNS://' || true
}

# fetch ADDR NAME CA: HTTPS GET of https://NAME/ at ADDR, trusting only the CA file CA.
# The body is left in $BODY. curl checks the chain, the host name and the dates.
# --http0.9: SEED's server.py starts its reply with a blank line.
fetch() {
	local rc=0
	# A Check has 30 s: past 22 s into it, stop trying more names.
	if [ "$SECONDS" -gt 22 ]; then
		BODY="Out of time: is your server busy with another connection?"
		return 1
	fi
	BODY=$(timeout 15 curl -sS --http0.9 --max-time 10 --cacert "$3" --resolve "$2:443:$1" "https://$2/" 2>&1) || rc=$?
	# 56: the certificate was accepted, but the server closed without TLS's close notice (SEED's server.py does).
	[ "$rc" -eq 0 ] || [ "$rc" -eq 56 ]
}
