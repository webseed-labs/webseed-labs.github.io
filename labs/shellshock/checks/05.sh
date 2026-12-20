#!/bin/bash
# Task 5: passes when vul.cgi starts with #!/bin/bash, and a Shellshock request
# to it, which would make a file with a name made up for this run, does not
# make it. The request must be answered normally, so a server that is down
# does not pass. The file is removed afterwards.
set -uo pipefail
first=$(head -n 1 /usr/lib/cgi-bin/vul.cgi 2>/dev/null)
if [[ ! $first =~ ^'#!'[[:space:]]*/bin/bash([[:space:]]|$) ]]; then
	echo "The first line of /usr/lib/cgi-bin/vul.cgi is not #!/bin/bash."
	exit 1
fi
name=/tmp/seed-check-$$-$RANDOM
trap 'rm -rf -- "$name"' EXIT
body=$(curl -s -m 10 -A "() { :; }; /bin/touch $name" http://10.9.0.5/cgi-bin/vul.cgi 2>/dev/null)
if [[ $body != *"Hello World"* ]]; then
	echo "vul.cgi does not answer with Hello World. Check that it still runs."
	exit 1
fi
sleep 0.5
if [ -e "$name" ]; then
	echo "A Shellshock request still made a file in /tmp through vul.cgi."
	exit 1
fi
exit 0
