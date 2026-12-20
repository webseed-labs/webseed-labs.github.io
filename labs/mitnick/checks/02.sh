#!/bin/bash
# Task 2: /tmp/xyz exists, belongs to seed, is newer than the lab's setup, and was made while X-Terminal's
# rshd served a spoofed connection from the trusted server (one nobody held the client end of). The
# machines share one file system, so the file alone proves nothing: anyone can touch it.
. /opt/seed/lab/lib/mitnick.sh
f=/tmp/xyz
if [ ! -f "$f" ] || [ -L "$f" ]; then
	echo "There is no file /tmp/xyz on X-Terminal."
	exit 1
fi
if [ "$(stat -c %U "$f")" != seed ]; then
	echo "/tmp/xyz exists, but seed does not own it. The command should run as seed on X-Terminal."
	exit 1
fi
t=$(mtime "$f")
if ! after_setup "$t"; then
	echo "/tmp/xyz is older than this lab session. Make it again with a fresh attack."
	exit 1
fi
if ! in_spoofed_session "$t" || ! in_spoofed_session "$(ctime "$f")"; then
	echo "X-Terminal's rsh server has no record of making /tmp/xyz for a spoofed connection from the trusted server (10.9.0.6). The file has to come from the attack."
	exit 1
fi
echo "/tmp/xyz was created on X-Terminal, by a command in an rsh session spoofed from the trusted server."
