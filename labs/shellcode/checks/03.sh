#!/bin/bash
# Task 3: passes when ~/lab/another_sh64.s builds with no zero byte in .text
# and prints hello and a directory listing. See lib/shellcode-check.sh.
set -uo pipefail
. /opt/seed/lab/lib/shellcode-check.sh

check_command_file another_sh64 || exit 1
echo "another_sh64.s has no zero byte and runs the command."
exit 0
