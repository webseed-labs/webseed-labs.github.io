#!/bin/bash
# Passes when ~/lab/answer.txt holds the answer.
. /opt/seed/lab/lib/greet.sh
if [ "$(cat /home/seed/lab/answer.txt 2>/dev/null)" = 42 ]; then
	greet "passed"
	exit 0
fi
echo "Write the answer into ~/lab/answer.txt."
exit 1
