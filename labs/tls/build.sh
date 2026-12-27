#!/bin/bash
# TLS: copies the stand-in server and the sites' certificates and keys from
# service/ into $1 (the bundle's prebuilt/). They are files in the repository, not
# made here, so that every build has the same (service/make-certs.sh made them).
set -euo pipefail
cp -R /opt/seed/lab-src/service/certs/. "$1/"
install -m 0644 /opt/seed/lab-src/service/sites.py "$1/sites.py"
