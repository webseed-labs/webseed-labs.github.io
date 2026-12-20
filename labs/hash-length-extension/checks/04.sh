#!/bin/bash
# Task 4: passes when the running server refuses a request whose MAC is
# sha256(key:message), and accepts one whose MAC is HMAC-SHA256(key, message).
# The key is the first one in LabHome/key.txt.
set -u
app=/home/seed/lab/image_flask/app
line=$(grep -m1 : "$app/LabHome/key.txt" 2>/dev/null) || line=
uid=${line%%:*}
key=${line#*:}
if [ -z "$line" ] || [ -z "$uid" ]; then
	echo "LabHome/key.txt has no 'uid:key' line, so Check cannot test the server."
	exit 1
fi
msg="myname=Check&uid=$uid&lstcmd=1"
plain=$(printf '%s:%s' "$key" "$msg" | sha256sum | cut -d' ' -f1)
hmac=$(python3 -c 'import hmac, hashlib, sys; print(hmac.new(sys.argv[1].encode(), sys.argv[2].encode(), hashlib.sha256).hexdigest())' "$key" "$msg")
ask() {
	curl -s --max-time 10 "http://10.9.0.80/?$msg&mac=$1"
}
if ! curl -s --max-time 5 -o /dev/null http://10.9.0.80/hello; then
	echo "The server is not answering. Run 'sudo restart-server'. If it still fails, read the error it prints."
	exit 1
fi
a=$(ask "$plain")
b=$(ask "$hmac")
if [[ $a == *"your MAC is valid"* ]]; then
	echo "The running server still accepts a MAC made by hashing key:message. Change verify_mac() in www/lab.py, then run 'sudo restart-server'."
	exit 1
fi
if [[ $b != *"your MAC is valid"* ]]; then
	echo "The server refuses a correct HMAC-SHA256 MAC. Check verify_mac() in www/lab.py, then run 'sudo restart-server'."
	exit 1
fi
exit 0
