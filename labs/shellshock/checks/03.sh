#!/bin/bash
# Task 3.C: passes when /tmp holds a file or folder owned by www-data (the
# user Apache runs CGI programs as). Task 5's Check makes files called
# seed-check-*; those do not count.
set -uo pipefail
found=$(find /tmp -mindepth 1 -maxdepth 1 -user www-data ! -name 'seed-check-*' -print -quit 2>/dev/null)
if [ -n "$found" ]; then exit 0; fi
echo "There is no file in /tmp owned by www-data yet. Task 3.C asks the server to create one."
echo "Check looks before Task 3.D deletes it."
exit 1
