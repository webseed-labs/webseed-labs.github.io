#!/bin/bash
# Helpers for the Shellcode Checks (sourced by checks/02.sh and checks/03.sh).
# A Check builds the student's source itself, as seed, in a temporary
# directory that it owns and removes: it assembles with as, links with
# ld --omagic, reads .text with objcopy, and runs the result as seed with
# stdin from /dev/null and a time limit, so a program that starts a shell
# cannot hang the Check. Every step has a time bound, so the whole Check stays
# well inside its 45 s limit.

lab=/home/seed/lab
d=$(mktemp -d /tmp/seed-check.XXXXXX) || exit 1
trap 'rm -rf "$d"' EXIT
chown seed:seed "$d"
chmod 700 "$d"

# as_seed SECONDS COMMAND...: run a command as seed, killed after SECONDS.
as_seed() {
	local t=$1
	shift
	timeout -k 1 "$t" runuser -u seed -- "$@"
}

# build NAME: assemble and link ~/lab/NAME.s into $d/NAME.o and $d/NAME.
# Returns 1, with a message in $why, when that fails.
build() {
	local n=$1
	why=""
	if [ ! -f "$lab/$n.s" ]; then
		why="~/lab/$n.s is missing."
		return 1
	fi
	if ! as_seed 5 cp -- "$lab/$n.s" "$d/$n.s" 2>/dev/null; then
		why="Check could not read ~/lab/$n.s."
		return 1
	fi
	local msg
	if ! msg=$(cd "$d" && as_seed 10 as -o "$n.o" "$n.s" 2>&1 </dev/null); then
		why="as cannot assemble $n.s:"$'\n'"$(printf '%s\n' "$msg" | head -n 8)"
		return 1
	fi
	if ! msg=$(cd "$d" && as_seed 10 ld --omagic -o "$n" "$n.o" 2>&1 </dev/null); then
		why="ld cannot link $n.o:"$'\n'"$(printf '%s\n' "$msg" | head -n 8)"
		return 1
	fi
	# ld --omagic makes every section executable, so code could run from a
	# section other than .text, where the zero-byte test does not look. Shellcode
	# is one block of bytes: every other allocated section must be empty.
	local other
	other=$(as_seed 10 objdump -h "$d/$n.o" 2>/dev/null </dev/null | awk '
		/^ *[0-9]+ / { name = $2; size = $3; next }
		/ALLOC/ && name != ".text" && size !~ /^0+$/ { printf "%s ", name }
		{ name = "" }')
	if [ -n "$other" ]; then
		why="$n.s puts something in a section other than .text (${other% }). Put all of your code and data in .text: shellcode is one block of bytes."
		return 1
	fi
	return 0
}

# zeros NAME: print the number of zero bytes in .text of $d/NAME.o, or -1
# when .text is empty or cannot be read.
zeros() {
	local n=$1 size nonzero
	if ! objcopy -O binary -j .text "$d/$n.o" "$d/$n.bin" 2>/dev/null; then
		echo -1
		return
	fi
	size=$(stat -c %s "$d/$n.bin")
	if [ "$size" -eq 0 ]; then
		echo -1
		return
	fi
	nonzero=$(tr -d '\000' <"$d/$n.bin" | wc -c)
	echo $((size - nonzero))
}

# runout NAME: run $d/NAME as seed (5 s, no input) in a fresh directory that
# holds one file with a random name, and keep at most 64 KB of its standard
# output in $out. The name is left in $fname: a program that really runs
# ls -la lists it, and one that prints fixed text cannot know it.
runout() {
	rd=$d/run
	rm -rf "$rd"
	mkdir "$rd" || return 1
	fname=seedchk-$(od -An -N8 -tx1 /dev/urandom | tr -d ' \n')
	: >"$rd/$fname"
	chown -R seed:seed "$rd"
	chmod 700 "$rd"
	out=$(cd "$rd" && as_seed 5 "$d/$1" </dev/null 2>/dev/null | head -c 65536)
}

# has_command_output: succeeds when $out holds the line hello and a long
# directory listing: a "total" line, the entry for "." and the file $fname
# that runout put in the directory.
has_command_output() {
	grep -Fxq 'hello' <<<"$out" &&
		grep -Eq '^total [0-9]+$' <<<"$out" &&
		grep -Eq '^d[-rwxsStT]{9}.* \.$' <<<"$out" &&
		grep -Eq "^-[-rwxsStT]{9}.* $fname\$" <<<"$out"
}

# check_command_file NAME: the whole test of one command program (Tasks 2.b/2.c
# and 3.a). Prints what is missing and returns 1, or returns 0.
check_command_file() {
	local n=$1 z
	if ! build "$n"; then
		echo "$why"
		return 1
	fi
	z=$(zeros "$n")
	if [ "$z" -lt 0 ]; then
		echo "$n.s has nothing in its .text section."
		return 1
	fi
	if [ "$z" -gt 0 ]; then
		echo "$n.s still has $z zero byte(s) in .text. Check the machine code with objdump -d."
		return 1
	fi
	runout "$n"
	if ! has_command_output; then
		echo "$n.s has no zero byte, but when it runs it does not print hello followed by a directory listing (ls -la)."
		return 1
	fi
	return 0
}
