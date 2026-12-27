#!/bin/bash
# How Task 6's three-level RSA chain was made: a root CA, an intermediate CA and a
# server certificate for www.example.org (RSA 2048, SHA-256 signatures). Only the
# server's key is kept; the CAs' keys are thrown away. No build runs this: students
# save the certificates in ~/lab, so new ones would not match their work. To replace
# them (the server's ends in 2036), run in a lab machine: bash make-certs.sh DIR
set -euo pipefail
out=$1
tmp=$(mktemp -d)
cd "$tmp"

# Valid from a day before, so a guest clock that is a little behind never rejects them.
start=$(date -u -d '-1 day' +%Y%m%d%H%M%SZ)

openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days 7300 \
	-keyout root.key -out root.crt -not_before "$start" \
	-subj "/C=US/O=WebSeed Lab/OU=Root CA/CN=WebSeed Lab Root CA" \
	-addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign,cRLSign"

openssl req -new -newkey rsa:2048 -nodes -sha256 -keyout inter.key -out inter.csr \
	-subj "/C=US/O=WebSeed Lab/OU=Intermediate CA/CN=WebSeed Lab Intermediate CA"
printf '%s\n' "basicConstraints=critical,CA:TRUE,pathlen:0" "keyUsage=critical,keyCertSign,cRLSign" \
	"subjectKeyIdentifier=hash" "authorityKeyIdentifier=keyid" >inter.ext
openssl x509 -req -sha256 -days 5475 -in inter.csr -CA root.crt -CAkey root.key -set_serial 0x1001 \
	-extfile inter.ext -not_before "$start" -out inter.crt

openssl req -new -newkey rsa:2048 -nodes -sha256 -keyout server.key -out server.csr \
	-subj "/C=US/ST=California/L=Los Angeles/O=WebSeed Lab/OU=Technology/CN=www.example.org"
printf '%s\n' "basicConstraints=critical,CA:FALSE" "keyUsage=critical,digitalSignature,keyEncipherment" \
	"extendedKeyUsage=serverAuth" "subjectAltName=DNS:www.example.org,DNS:www.example.com" \
	"subjectKeyIdentifier=hash" "authorityKeyIdentifier=keyid" >server.ext
openssl x509 -req -sha256 -days 3650 -in server.csr -CA inter.crt -CAkey inter.key -set_serial 0x2002 \
	-extfile server.ext -not_before "$start" -out server.crt

openssl verify -CAfile root.crt -untrusted inter.crt server.crt
install -m 0644 root.crt inter.crt server.crt "$out/"
install -m 0600 server.key "$out/"
rm -rf "$tmp"
