#!/bin/bash
# Task 1: passes when ~/lab/hello is an ELF file and, run as seed, prints the
# greeting of SEED's hello.s. The program runs for at most 5 s with no input.
set -uo pipefail

f=/home/seed/lab/hello
if [ ! -f "$f" ]; then
	echo "~/lab/hello does not exist yet. Assemble hello.s with as and link it with ld."
	exit 1
fi
if [ "$(head -c 4 "$f" | od -An -tx1 | tr -d ' \n')" != 7f454c46 ]; then
	echo "~/lab/hello is not an ELF executable. Build it with as and ld."
	exit 1
fi
out=$(cd /home/seed/lab && timeout -k 1 5 runuser -u seed -- "$f" </dev/null 2>/dev/null | head -c 4096)
if grep -Fxq 'Hello, World!' <<<"$out"; then
	echo "~/lab/hello prints the greeting."
	exit 0
fi
echo "~/lab/hello runs, but it does not print the greeting of hello.s."
exit 1
