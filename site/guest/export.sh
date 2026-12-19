#!/bin/bash
# WebSeed's Export (spec 8.6), run as root inside the lab machine by
# site/client/archive.ts. $1 is the staging directory, which already holds
# the page's files (transcripts/, checks.json, meta.json). This adds the
# student's ~/lab and the shells' histories and writes the archive (tar.gz)
# to stdout. An archive over 50 MB is not written: the largest files go to
# stderr and the exit status is 3.
set -euo pipefail
stage=$1
limit=$((50 * 1024 * 1024))
out=$(mktemp /tmp/webseed-export-XXXXXX)
trap 'rm -rf "$stage" "$out"' EXIT

mkdir -p "$stage/lab" "$stage/history"
if [ -d /home/seed/lab ]; then
	cp -a /home/seed/lab/. "$stage/lab/"
fi
for user in seed root; do
	home=$(getent passwd "$user" | cut -d: -f6)
	if [ -f "$home/.bash_history" ]; then
		cp "$home/.bash_history" "$stage/history/$user.bash_history"
	fi
done

tar -czf "$out" -C "$stage" .
size=$(stat -c %s "$out")
if [ "$size" -gt "$limit" ]; then
	echo "the archive would be $((size / 1024 / 1024)) MB, over the 50 MB limit. The largest files in ~/lab:" >&2
	# sed, not head, reads all its input, so sort never gets SIGPIPE under pipefail.
	find "$stage/lab" -type f -printf '%s %P\n' | sort -rn | sed -n '1,5p' | while read -r bytes path; do
		echo "  ~/lab/$path ($((bytes / 1024 / 1024)) MB)" >&2
	done
	exit 3
fi
cat "$out"
