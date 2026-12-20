#!/bin/bash
# Environment Variable and Set-UID: the student's files, and the second
# ordinary account Task 7 asks for (user1, password dees). It never touches
# /bin/sh: linking it to zsh is the students' step in Task 6, and it stays
# linked afterwards, as on SEED's VM.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
if ! id user1 >/dev/null 2>&1; then
	useradd -m -s /bin/bash user1
	echo 'user1:dees' | chpasswd
fi
