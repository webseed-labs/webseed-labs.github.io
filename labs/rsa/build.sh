#!/bin/bash
# RSA: copies Task 6's certificates and the server's key from service/ into $1 (the
# bundle's prebuilt/). They are files in the repository, not made here, so that
# every build has the same (service/make-certs.sh made them).
set -euo pipefail
cd /opt/seed/lab-src/service
install -m 0644 root.crt inter.crt server.crt "$1/"
install -m 0600 server.key "$1/"
