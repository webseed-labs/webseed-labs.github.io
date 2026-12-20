#!/bin/bash
# Task 2: passes when ~/lab/mysh64.s and ~/lab/myenv64.s each build with no zero
# byte in .text, mysh64 prints hello and a directory listing, and myenv64
# prints exactly the three variables of Task 2.d. See lib/shellcode-check.sh.
set -uo pipefail
. /opt/seed/lab/lib/shellcode-check.sh

fail=0
if ! check_command_file mysh64; then
	fail=1
fi

if ! build myenv64; then
	echo "$why"
	fail=1
else
	z=$(zeros myenv64)
	if [ "$z" -lt 0 ]; then
		echo "myenv64.s has nothing in its .text section."
		fail=1
	elif [ "$z" -gt 0 ]; then
		echo "myenv64.s still has $z zero byte(s) in .text. Check the machine code with objdump -d."
		fail=1
	else
		runout myenv64
		want=$'aaa=hello\nbbb=world\nccc=hello world'
		if [ "$out" != "$want" ]; then
			echo "myenv64.s has no zero byte, but when it runs it does not print exactly the three variables of Task 2.d."
			fail=1
		fi
	fi
fi
[ "$fail" -eq 0 ] || exit 1
echo "mysh64.s and myenv64.s have no zero byte and do what Task 2 asks."
exit 0
