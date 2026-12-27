#!/bin/bash
# Race Condition: the student's files, the two sysctls the handout turns off
# (every boot), and a pristine copy of /etc/passwd, made once.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
sysctl -q -w fs.protected_symlinks=0 fs.protected_regular=0
install -d -m 755 /var/lib/seed
if [ ! -e /var/lib/seed/passwd.orig ]; then
	cp -p /etc/passwd /var/lib/seed/passwd.orig.tmp
	seed_keep /var/lib/seed/passwd.orig.tmp /var/lib/seed/passwd.orig
fi
