#!/bin/bash
# Warms Elgg after setup.sh, which starts this (seed_daemon elgg-warm) and goes
# on: the pages the Checks' victims are sent to and Check 04 reads, and the
# files those pages name (Elgg builds each file the first time it is asked
# for). While it runs, a Check waits for it (csrf.py). Best effort: a slow
# page is left for later.
U=http://www.seed-server.com
for page in / /login /profile/alice; do
	curl -s -o /dev/null --max-time 30 "$U$page" || true
done
html=$(curl -s --max-time 30 "$U/profile/samy") || html=
files=$(grep -o "$U/cache/[^\"']*" <<<"$html" | sort -u) || files=
# shellcheck disable=SC2086 # one URL per word
[ -z "$files" ] || curl -s --max-time 60 $files >/dev/null || true
