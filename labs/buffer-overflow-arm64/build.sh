#!/bin/bash
# Builds the servers' programs with SEED's Makefile (files/server-code) into $1.
set -euo pipefail
tmp=$(mktemp -d)
cp /opt/seed/lab-src/files/server-code/{Makefile,server.c,stack.c} "$tmp/"
make -C "$tmp" server stack-L1 stack-L2 stack-L3 stack-L4
install -m 0755 "$tmp"/{server,stack-L1,stack-L2,stack-L3,stack-L4} "$1/"
