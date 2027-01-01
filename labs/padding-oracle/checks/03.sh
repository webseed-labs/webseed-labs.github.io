#!/bin/bash
# Task 3: passes when ~/lab/level2.txt holds Level 2's plaintext, as text. The
# file's SHA-256 (without trailing newlines) is compared with
# prebuilt/level2.sha256 (service/make-secret.sh). The check never holds the
# secret.
set -u
file=/home/seed/lab/level2.txt
want=$(cat /opt/seed/lab/prebuilt/level2.sha256 2>/dev/null) || want=
if [ -z "$want" ]; then
	echo "Check's own file is missing from this machine, so it cannot tell. Export your work, then press Reset lab."
	exit 1
fi
if [ -L "$file" ]; then
	echo "$file is a symbolic link. Replace it with a regular file that holds the plaintext."
	exit 1
fi
if [ ! -f "$file" ]; then
	echo "$file does not exist yet. Put Level 2's plaintext in it."
	exit 1
fi
if [ "$(wc -c <"$file")" -gt 4096 ]; then
	echo "$file is too long. It should hold only the plaintext."
	exit 1
fi
ans=$(cat "$file")
while [ "${ans%$'\n'}" != "$ans" ] || [ "${ans%$'\r'}" != "$ans" ]; do ans=${ans%$'\n'}; ans=${ans%$'\r'}; done
if [ -z "$ans" ]; then
	echo "$file is empty. Put Level 2's plaintext in it."
	exit 1
fi
if [[ $ans =~ ^(0x)?[0-9a-fA-F]{16,}$ ]]; then
	echo "$file holds hexadecimal digits. Put the plaintext in it as text."
	exit 1
fi
if [ "$(printf '%s' "$ans" | sha256sum | cut -d' ' -f1)" = "$want" ]; then
	echo "$file holds Level 2's plaintext."
	exit 0
fi
echo "$file does not hold Level 2's plaintext. Look for padding bytes, and for blocks you have not decrypted."
exit 1
