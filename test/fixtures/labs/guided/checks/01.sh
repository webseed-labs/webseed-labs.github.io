#!/bin/bash
# Passes when ~/lab/found exists.
if [ -e /home/seed/lab/found ]; then
	exit 0
fi
echo "Make ~/lab/found first."
exit 1
