#!/bin/bash
# Task 6: passes when a root-owned Set-UID program in ~/lab runs a program from
# the caller's PATH with effective uid 0. The check puts its own "ls" first in
# PATH, in a directory seed cannot write, and runs each candidate as seed.
# Every candidate is tried, newest first, each for at most 2 s, until a total of
# 20 s is used up, so the check stays well inside its 45 s limit.
set -uo pipefail

lab=/home/seed/lab
d=$(mktemp -d /tmp/seed-check06.XXXXXX) || exit 1
trap 'rm -rf "$d"' EXIT
chmod 755 "$d"
: >"$d/record"
chmod 644 "$d/record"
: >"$d/ran" # only for the hint: a program without root's user ID can write it
chmod 666 "$d/ran"
cat >"$d/ls.c" <<SRC
#include <fcntl.h>
#include <stdio.h>
#include <unistd.h>
int main(void)
{
  int fd = open("$d/record", O_WRONLY | O_APPEND);
  if (fd >= 0) dprintf(fd, "euid=%d\n", (int)geteuid());
  fd = open("$d/ran", O_WRONLY | O_APPEND);
  if (fd >= 0) dprintf(fd, "ran\n");
  return 0;
}
SRC
if ! gcc -o "$d/ls" "$d/ls.c" 2>/dev/null; then
	echo "The check could not build its test program. Try again."
	exit 1
fi
chmod 755 "$d/ls"

cd "$lab" 2>/dev/null || { echo "~/lab is missing."; exit 1; }
n=0
late=0
deadline=$((SECONDS + 20))
while IFS= read -r -d '' f; do
	[ "$(head -c 4 "$f" | od -An -tx1 | tr -d ' \n')" = 7f454c46 ] || continue
	left=$((deadline - SECONDS))
	if [ "$left" -le 0 ]; then
		late=1
		break
	fi
	t=2
	[ "$left" -ge "$t" ] || t=$left
	n=$((n + 1))
	timeout -k 1 "$t" runuser -u seed -- env "PATH=$d:$PATH" "$f" </dev/null >/dev/null 2>&1 || true
	if [ "$(grep -c '^euid=0$' "$d/record")" -gt 0 ]; then
		echo "A Set-UID root program ran a program from your PATH as root."
		exit 0
	fi
done < <(find "$lab" -xdev -type f -user root -perm -4000 -printf '%T@ %p\0' | sort -z -rn | sed -z 's/^[^ ]* //')

if [ "$n" -eq 0 ]; then
	echo "There is no root-owned Set-UID program in ~/lab yet."
fi
if [ -s "$d/ran" ]; then
	echo "A Set-UID root program in ~/lab ran a program from your PATH, but without root's user ID."
fi
if [ "$late" -eq 1 ]; then
	echo "The check ran out of time before it could try every program."
fi
echo "No Set-UID root program in ~/lab runs a program from your PATH as root yet."
exit 1
