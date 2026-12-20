#!/bin/bash
# check-answer.sh FILE KIND SHA256 WHAT: passes when FILE holds the expected
# answer. KIND is "hex" or "text". The check compares the SHA-256 of the
# normalised answer with SHA256; it never holds the answer itself.
#   hex:  lower case, an optional 0x, no whitespace, no leading zeros.
#   text: the file's text without its trailing newline(s).
set -u
file=$1 kind=$2 want=$3 what=$4
if [ -L "$file" ]; then
	echo "$file is a symbolic link. Replace it with a regular file that holds $what."
	exit 1
fi
if [ ! -f "$file" ]; then
	echo "$file does not exist yet. Put $what in it."
	exit 1
fi
if [ "$(wc -c <"$file")" -gt 4096 ]; then
	echo "$file is too long. It should hold only $what."
	exit 1
fi
if [ "$kind" = hex ]; then
	ans=$(tr -d '[:space:]' <"$file" | tr 'A-F' 'a-f')
	ans=${ans#0x}
	if [ -z "$ans" ]; then
		echo "$file is empty. Put $what in it."
		exit 1
	fi
	if [[ ! $ans =~ ^[0-9a-f]+$ ]]; then
		echo "$file should hold $what as a hexadecimal number, and nothing else."
		exit 1
	fi
	ans=$(printf '%s' "$ans" | sed 's/^0*//')
else
	ans=$(cat "$file")
	while [ "${ans%$'\n'}" != "$ans" ] || [ "${ans%$'\r'}" != "$ans" ]; do ans=${ans%$'\n'}; ans=${ans%$'\r'}; done
	if [ -z "$ans" ]; then
		echo "$file is empty. Put $what in it."
		exit 1
	fi
	if [[ $ans =~ ^(0x)?[0-9a-fA-F]{16,}$ ]]; then
		echo "$file holds a number. Put $what in it as text."
		exit 1
	fi
fi
if [ "$(printf '%s' "$ans" | sha256sum | cut -d' ' -f1)" = "$want" ]; then
	echo "$file holds the right answer."
	exit 0
fi
echo "$file does not hold the right answer. Check the numbers you started from."
exit 1
