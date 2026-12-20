#!/bin/bash
# Builds the servers' programs with SEED's Makefile (files/server-code) into $1.
set -euo pipefail
tmp=$(mktemp -d)
cp /opt/seed/lab-src/files/server-code/{Makefile,server.c,format.c} "$tmp/"
make -C "$tmp" server format-64
install -m 0755 "$tmp"/{server,format-64} "$1/"
