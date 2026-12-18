#!/bin/bash
# Builds SEED's encryption oracle (service/encryption_oracle) into $1.
set -euo pipefail
tmp=$(mktemp -d)
cp -R /opt/seed/lab-src/service/encryption_oracle/. "$tmp/"
make -C "$tmp"
install -m 0755 "$tmp/build/server" "$1/oracle-server"
install -m 0755 "$tmp/build/known_iv" "$1/known_iv"
