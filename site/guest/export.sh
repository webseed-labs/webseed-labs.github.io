#!/bin/bash
# WebSeed's Export (spec 8.6), run as root inside the lab machine by
# site/client/archive.ts. $1 is the staging directory, which archive.ts made
# with mktemp -d (new, root's, mode 700) and which already holds the page's
# files (transcripts/, checks.json, meta.json); this removes it at the end.
# This adds the shells' histories to it, then packs it together with the
# student's ~/lab (read in place, never copied) and writes the archive
# (tar.gz) to stdout.
# What comes from seed's home is read as seed, so a link or hard link there to
# a file only root may read (Linux lets seed hard-link a file it does not own:
# fs.protected_hardlinks is 0 in the guest) adds nothing to the archive.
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
# The page made the staging directory as root; seed's tar reads it below.
if [ -L "$stage" ] || [ ! -d "$stage" ] || [ "$(stat -c %u "$stage")" != 0 ]; then
	echo "export.sh: $stage is not a directory of root's" >&2
	exit 1
fi
as_seed() { (cd / && exec setpriv --reuid=seed --regid=seed --init-groups -- "$@"); }

mkdir -p "$stage/history"
home=$(getent passwd seed | cut -d: -f6)
if [ -f "$home/.bash_history" ]; then
	as_seed timeout 10 head -c "$limit" "$home/.bash_history" >"$stage/history/seed.bash_history" 2>/dev/null ||
		rm -f "$stage/history/seed.bash_history"
fi
home=$(getent passwd root | cut -d: -f6)
if [ -f "$home/.bash_history" ]; then
	cp "$home/.bash_history" "$stage/history/root.bash_history"
fi
# tar (as seed) leaves out what seed may not read in ~/lab (links are kept as
# links): skipped.txt names it (at most 1000 names; control characters,
# newlines too, shown as "?").
if [ -d "$lab" ]; then
	skipped=$({ as_seed find "$lab" -mindepth 1 ! -type l ! -readable -printf '~/lab/%P\0' 2>/dev/null || true; } |
		head -z -n 1000 | tr '\n' '?' | tr '\0' '\n' | sed 's/[[:cntrl:]]/?/g' || true)
	if [ -n "$skipped" ]; then
		printf 'Left out of this archive: files in ~/lab that seed may not read.\n%s\n' "$skipped" >"$stage/skipped.txt"
	fi
fi
chmod -R a+rX "$stage"

parts=(-C "$stage" .)
if [ -d "$lab" ]; then
	parts+=(-C /home/seed lab)
fi
# head stops reading after limit+1 bytes, so tar may die of SIGPIPE: read
# each status by hand instead of letting pipefail decide. tar runs as seed: a
# file in ~/lab that seed may not read is left out (--ignore-failed-read), and
# named in skipped.txt.
set +o pipefail
as_seed tar --ignore-failed-read --warning=no-file-changed -czf - "${parts[@]}" 2>"$errs" | head -c "$((limit + 1))" > "$out"
status=("${PIPESTATUS[@]}")
set -o pipefail
size=$(stat -c %s "$out")
if [ "$size" -gt "$limit" ]; then
	echo "the archive would be over the 50 MB limit. The largest files in ~/lab (uncompressed sizes):" >&2
	# Listed as seed, as tar read them: a folder seed may not read is left out
	# (find's complaint and status too). sed, not head, reads all its input, so
	# sort never gets SIGPIPE under pipefail.
	{ as_seed find "$lab" -type f -printf '%s %P\0' 2>/dev/null || true; } | sort -z -rn | sed -z -n '1,5p' | while IFS= read -r -d '' rec; do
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
