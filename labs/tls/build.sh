#!/bin/bash
# TLS: makes the stand-in sites' certificates into $1 (the bundle's prebuilt/):
# two root CAs, and a certificate for each of www.example.com and
# www.example.net (from the first root) and www.example.org (from the second).
# The roots' keys are thrown away. Copies the stand-in server from service/.
set -euo pipefail
out=$1
tmp=$(mktemp -d)
cd "$tmp"
mkdir -p "$out/roots" "$out/sites"

# Valid from a day before the build, so a guest clock that is a little behind never rejects them.
start=$(date -u -d '-1 day' +%Y%m%d%H%M%SZ)

root() { # NAME TITLE
	openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days 7300 \
		-keyout "$1.key" -out "$1.crt" -not_before "$start" \
		-subj "/C=US/O=Example Trust Services/CN=$2" \
		-addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign,cRLSign"
}
leaf() { # ROOT TAG NAME
	openssl req -new -newkey rsa:2048 -nodes -sha256 -keyout "$2.key" -out "$2.csr" \
		-subj "/C=US/ST=California/L=Los Angeles/O=Internet Corporation for Assigned Names and Numbers/CN=$3"
	printf '%s\n' "basicConstraints=critical,CA:FALSE" "keyUsage=critical,digitalSignature,keyEncipherment" \
		"extendedKeyUsage=serverAuth" "subjectAltName=DNS:$3,DNS:${3#www.}" \
		"subjectKeyIdentifier=hash" "authorityKeyIdentifier=keyid" >"$2.ext"
	openssl x509 -req -sha256 -days 3650 -in "$2.csr" -CA "$1.crt" -CAkey "$1.key" -set_serial "0x$(openssl rand -hex 8)" \
		-extfile "$2.ext" -not_before "$start" -out "$2.crt"
}

root root1 "Example Root CA One"
root root2 "Example Root CA Two"
leaf root1 com www.example.com
leaf root2 org www.example.org
leaf root1 net www.example.net
openssl verify -CAfile root1.crt com.crt net.crt
openssl verify -CAfile root2.crt org.crt

install -m 0644 root1.crt "$out/roots/example-root-one.crt"
install -m 0644 root2.crt "$out/roots/example-root-two.crt"
for t in com org net; do
	install -m 0644 "$t.crt" "$out/sites/$t.crt"
	install -m 0600 "$t.key" "$out/sites/$t.key"
done
install -m 0644 /opt/seed/lab-src/service/sites.py "$out/sites.py"
rm -rf "$tmp"
