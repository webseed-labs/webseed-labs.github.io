#!/bin/bash
# Helpers for the PKI Checks (sourced). A Check reads the student's files under
# ~/lab, which the student controls: only regular files (never links), at most
# 64 KiB, and openssl does the parsing.
LAB=/home/seed/lab
# ModelCA's certificate (SEED's, public). It is never "your own CA".
MODEL_CRT=/opt/seed/lab/prebuilt/certs/modelCA.crt
MODEL_FP=$(openssl x509 -noout -fingerprint -sha256 -in "$MODEL_CRT")

# files NAME: the regular files called NAME under ~/lab.
files() {
	find "$LAB" -maxdepth 6 -type f -name "$1" -size -64k 2>/dev/null | sort
}

# is_cert FILE: FILE holds an X.509 certificate.
is_cert() {
	openssl x509 -noout -in "$1" >/dev/null 2>&1
}

# ca_problem FILE: prints why FILE is not a self-signed CA certificate of the
# student's own; prints nothing (and returns 0) when it is one.
ca_problem() {
	local f=$1 bc
	if ! is_cert "$f"; then
		echo "$f is not a certificate."
		return 1
	fi
	if [ "$(openssl x509 -noout -fingerprint -sha256 -in "$f")" = "$MODEL_FP" ]; then
		echo "$f is ModelCA's certificate. Make your own CA."
		return 1
	fi
	if [ "$(openssl x509 -noout -subject_hash -in "$f")" != "$(openssl x509 -noout -issuer_hash -in "$f")" ] ||
		! openssl verify -CAfile "$f" "$f" >/dev/null 2>&1; then
		echo "$f is not a self-signed certificate."
		return 1
	fi
	bc=$(openssl x509 -noout -ext basicConstraints -in "$f" 2>/dev/null) || bc=
	if [[ $bc != *CA:TRUE* ]]; then
		echo "$f does not say that it belongs to a CA."
		return 1
	fi
	return 0
}

# own_cas: the ca.crt files under ~/lab that are the student's own CA.
own_cas() {
	local f
	while IFS= read -r f; do
		[ -n "$f" ] || continue
		ca_problem "$f" >/dev/null || continue
		echo "$f"
	done < <(files ca.crt)
}

# dns_names KIND FILE: the DNS names in the subject alternative name, one per
# line. KIND is "cert" or "csr".
dns_names() {
	local text
	if [ "$1" = csr ]; then
		text=$(openssl req -in "$2" -noout -text 2>/dev/null | grep -A1 'Subject Alternative Name' || true)
	else
		text=$(openssl x509 -in "$2" -noout -ext subjectAltName 2>/dev/null || true)
	fi
	grep -o 'DNS:[^, ]*' <<<"$text" | sed 's/^DNS://' || true
}

# serves NAME CA: the server on 10.9.0.80:443 gives a certificate that verifies
# against the CA file CA for the host name NAME. Prints openssl's output to $OUT.
serves() {
	OUT=$(timeout 20 openssl s_client -connect 10.9.0.80:443 -servername "$1" -CAfile "$2" \
		-verify_hostname "$1" -verify_return_error </dev/null 2>&1) || return 1
	[[ $OUT == *"Verification: OK"* || $OUT == *"Verify return code: 0 (ok)"* ]]
}

# https_up: something listens on port 443.
https_up() {
	# $4 is the local address:port; the port is the text after the last colon.
	ss -Hltn 2>/dev/null | awk '{n = split($4, a, ":"); if (a[n] == "443") up = 1} END {exit !up}'
}
