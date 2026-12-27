#!/bin/bash
# Builds SEED's padding oracle (service/) into $1: the server and the two oracles.
# Level 2's secret is service/secret.hpp, which SEED's Makefile would make again, so
# this compiles without it: every build has the same secret, and level2.sha256 for
# the Check (service/make-secret.sh made both).
set -euo pipefail
out=$1
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cd /opt/seed/lab-src/service

for p in server padding_oracle_L1 padding_oracle_L2; do
	g++ -O2 -Wall -std=c++11 "$p.cpp" -o "$tmp/$p" -lcrypto
	install -m 0755 "$tmp/$p" "$out/$p"
done
install -m 0644 level2.sha256 "$out/"
