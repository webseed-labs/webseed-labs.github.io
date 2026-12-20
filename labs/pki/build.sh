#!/bin/bash
# PKI: copies SEED's Apache site, pages, certificates and key from service/ into
# $1 (the bundle's prebuilt/), because service/ itself is not in the bundle.
# Nothing is compiled.
set -euo pipefail
cp -R /opt/seed/lab-src/service/. "$1/"
rm -f "$1/certs/README.txt"
