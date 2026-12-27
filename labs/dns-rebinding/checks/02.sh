#!/bin/bash
# Task 2, Step 1: the attacker's web server (10.9.0.180, the student's
# ~/lab/volumes/rebind_server) serves /js/change.js with url_prefix set to
# http://www.attacker32.com, as the handout asks. Asked by address, whatever
# www.attacker32.com resolves to now (Step 2 points it elsewhere).
fail() {
	printf '%s\n' "$@"
	exit 1
}
JS=/js/change.js
out=$(curl -s -m 3 -o - -w '\n%{http_code}' --resolve www.attacker32.com:80:10.9.0.180 "http://www.attacker32.com$JS" 2>/dev/null) ||
	fail "The attacker's web server (www.attacker32.com, 10.9.0.180) does not answer." \
		"In the seed@VM tab, run: sudo bash /opt/seed/lab/setup.sh   (it starts the server again; its output is in /var/log/seed/attacker-www.log)"
code=${out##*$'\n'}
[ "$code" = 200 ] || fail "The attacker's web server answered $code for $JS, not the file ~/lab/volumes/rebind_server/templates$JS."
# The first line that sets url_prefix (let, var or const), once /* */ comments are taken out (a line
# that starts with // does not match either).
prefix=$(perl -0777 -pe 's{/\*.*?\*/}{}gs' <<<"${out%$'\n'*}" |
	sed -n -E "s/^[[:space:]]*(let|var|const)[[:space:]]+url_prefix[[:space:]]*=[[:space:]]*(['\"])([^'\"]*)['\"].*/\\3/p" | head -n 1)
[ -n "$prefix" ] || fail "The attacker's web server serves $JS, but it does not set url_prefix to a quoted URL."
[ "${prefix,,}" = "http://www.attacker32.com" ] && {
	echo "The attacker's web server serves $JS with url_prefix $prefix."
	exit 0
}
fail "The attacker's web server serves $JS with url_prefix '$prefix'." \
	"Step 1 of Task 2 asks for 'http://www.attacker32.com': the page from the attacker's server may only talk to that server."
