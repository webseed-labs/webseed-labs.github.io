#!/bin/bash
# RSA: the student's files, and a stand-in for www.example.org (Task 6): an
# openssl s_server at 10.9.0.80:443 with a local three-level chain. The chain
# was made at build time. The root certificate is added to the guest's trust
# store, so s_client verifies the chain.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
P=/opt/seed/lab/prebuilt
R=/opt/seed/run/rsa
install -d -m 0755 "$R"
for f in root.crt inter.crt server.crt; do seed_install "$P/$f" "$R/$f"; done
cmp -s "$P/server.key" "$R/server.key" 2>/dev/null || install -m 0600 "$P/server.key" "$R/server.key"
h=$(openssl x509 -noout -subject_hash -in "$R/root.crt")
ln -sf "$R/root.crt" "/etc/ssl/certs/$h.0"
seed_addr 10.9.0.80/24
grep -qF 'www.example.org' /etc/hosts || echo '10.9.0.80 www.example.org' >>/etc/hosts
seed_daemon www - "$R" openssl s_server -accept 10.9.0.80:443 -cert server.crt -key server.key -cert_chain inter.crt -www
seed_wait_tcp - 443 10.9.0.80
