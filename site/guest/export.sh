#!/bin/bash
# WebSeed's Export (spec 8.6), run as root inside the lab machine by
# site/client/archive.ts. $1 is the staging directory, which already holds
# the page's files (transcripts/, checks.json, meta.json). This adds the
# shells' histories to it, then packs it together with the student's ~/lab
# (read in place, never copied) and writes the archive (tar.gz) to stdout.
# The archive is cut off one byte past 50 MB, so /tmp never holds more than
# that. An archive over 50 MB is not sent: the largest files go to stderr
# and the exit status is 3.
set -euo pipefail
if [ -z "${1:-}" ]; then
	echo "usage: export.sh STAGE_DIR" >&2
	exit 2
fi
stage=$1
lab=/home/seed/lab
limit=$((50 * 1024 * 1024))
out=$(mktemp /tmp/webseed-export-XXXXXX)
errs=$(mktemp /tmp/webseed-export-XXXXXX)
trap 'rm -rf "$stage" "$out" "$errs"' EXIT

mkdir -p "$stage/history"
for user in seed root; do
	home=$(getent passwd "$user" | cut -d: -f6)
	if [ -f "$home/.bash_history" ]; then
		cp "$home/.bash_history" "$stage/history/$user.bash_history"
	fi
done

parts=(-C "$stage" .)
if [ -d "$lab" ]; then
	parts+=(-C /home/seed lab)
fi
# head stops reading after limit+1 bytes, so tar may die of SIGPIPE: read
# each status by hand instead of letting pipefail decide.
set +o pipefail
tar --warning=no-file-changed -czf - "${parts[@]}" 2>"$errs" | head -c "$((limit + 1))" > "$out"
status=("${PIPESTATUS[@]}")
set -o pipefail
size=$(stat -c %s "$out")
if [ "$size" -gt "$limit" ]; then
	echo "the archive would be over the 50 MB limit. The largest files in ~/lab (uncompressed sizes):" >&2
	# sed, not head, reads all its input, so sort never gets SIGPIPE under pipefail.
	find "$lab" -type f -printf '%s %P\0' | sort -z -rn | sed -z -n '1,5p' | while IFS= read -r -d '' rec; do
		bytes=${rec%% *}
		path=${rec#* }
		path=${path//[[:cntrl:]]/?}
		if [ "$bytes" -ge 1048576 ]; then
			tenths=$(((bytes * 10 + 524288) / 1048576))
			echo "  ~/lab/$path ($((tenths / 10)).$((tenths % 10)) MB)" >&2
		else
			echo "  ~/lab/$path ($(((bytes + 1023) / 1024)) KB)" >&2
		fi
	done
	exit 3
fi
# tar status 1 means a file changed while it was read (the student's program
# is still writing): the archive is whole, so only status 2 and above fail.
if [ "${status[0]}" -gt 1 ] || [ "${status[1]}" -ne 0 ]; then
	{ echo "could not pack the archive (tar status ${status[0]}, head status ${status[1]})"; head -c 2000 "$errs"; } >&2
	exit 1
fi
cat "$out"
