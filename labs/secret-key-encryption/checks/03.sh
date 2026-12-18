#!/bin/bash
# Passes when ~/lab holds at least two pictures made from pic_original.bmp by
# encryption: its 54-byte header, followed by a body that differs from the original's.
orig=/opt/seed/lab/files/pic_original.bmp
header=$(head -c 54 "$orig" | sha256sum)
body=$(tail -c +55 "$orig" | sha256sum)
found=0
while IFS= read -r -d '' f; do
	[ "$(head -c 54 "$f" | sha256sum)" = "$header" ] || continue
	[ "$(tail -c +55 "$f" | sha256sum)" != "$body" ] || continue
	found=$((found + 1))
done < <(find /home/seed/lab -type f -name '*.bmp' -print0)
if [ "$found" -ge 2 ]; then
	echo "Found $found encrypted pictures with the original header."
	exit 0
fi
echo "Found $found of 2. Encrypt pic_original.bmp with ECB and with CBC, then put the"
echo "original 54-byte header in front of each encrypted body (see the task)."
exit 1
