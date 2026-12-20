#!/bin/bash
# Builds SEED's padding oracle (service/) into $1: the server and the two
# oracles. Level 2's secret is made here, at build time, and only its SHA-256 is
# kept (level2.sha256). The secret is never written to a file outside the
# temporary directory, which is removed, and never printed.
set -euo pipefail
out=$1
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp -R /opt/seed/lab-src/service/. "$tmp/"

# A random sentence: six words from a list, then a random token. Over 32 bytes.
words=(amber anchor basil bridge candle copper delta ember falcon garden harbour island jasper kettle lantern meadow nectar orchard pepper quartz river saddle timber velvet willow yonder zephyr marble thistle walnut cobalt)
sentence=$(printf '%s\n' "${words[@]}" | shuf -n 6 --random-source=<(openssl rand 4096) | tr '\n' ' ')
secret="${sentence}$(openssl rand -hex 6)"
[ "${#secret}" -ge 32 ]

# SEED's Makefile passes SECRET to the shell unquoted, so quote it.
make -C "$tmp" SECRET="\"$secret\"" >"$tmp/make.log" 2>&1 || { cat "$tmp/make.log" >&2; exit 1; }

install -m 0755 "$tmp/server" "$tmp/padding_oracle_L1" "$tmp/padding_oracle_L2" "$out/"
printf '%s' "$secret" | sha256sum | cut -d' ' -f1 >"$out/level2.sha256"
chmod 0644 "$out/level2.sha256"
