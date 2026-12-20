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

# own_cas: certificate files under ~/lab that are the student's own self-signed
# CA (CA:TRUE), not one of the stand-in sites' roots.
own_cas() {
	local f fp bc
	while IFS= read -r f; do
		is_cert "$f" || continue
		fp=$(openssl x509 -noout -fingerprint -sha256 -in "$f")
		[[ $STANDIN_FP == *"$fp"* ]] && continue
		[ "$(openssl x509 -noout -subject_hash -in "$f")" = "$(openssl x509 -noout -issuer_hash -in "$f")" ] || continue
		openssl verify -CAfile "$f" "$f" >/dev/null 2>&1 || continue
		bc=$(openssl x509 -noout -ext basicConstraints -in "$f" 2>/dev/null) || bc=
		[[ $bc == *CA:TRUE* ]] || continue
		echo "$f"
	done < <(find "$LAB" -maxdepth 6 -type f -size -64k \( -name '*.crt' -o -name '*.pem' -o -name '*.cert' \) 2>/dev/null | sort)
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
	BODY=$(timeout 15 curl -sS --http0.9 --max-time 10 --cacert "$3" --resolve "$2:443:$1" "https://$2/" 2>&1) || rc=$?
	# 56: the certificate was accepted, but the server closed without TLS's close notice (SEED's server.py does).
	[ "$rc" -eq 0 ] || [ "$rc" -eq 56 ]
}
