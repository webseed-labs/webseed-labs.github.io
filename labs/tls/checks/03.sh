#!/bin/bash
# Task 3: passes when a request to a stand-in site through the proxy (10.9.0.143)
# gets that site's page, with the proxy's certificate verifying against the
# student's CA. The site's log must show the proxy as its client, so the page
# really came through the proxy.
. /opt/seed/lab/lib/tls.sh
LOG=/var/log/seed/tls-sites.log
cas=$(own_cas)
if [ -z "$cas" ]; then
	echo "There is no CA certificate of your own under ~/lab yet (Task 2)."
	exit 1
fi
# The port is the text after the last colon of the local address ($4).
if ! ip netns exec proxy ss -Hltn 2>/dev/null | awk '{n = split($4, a, ":"); if (a[n] == "443") up = 1} END {exit !up}'; then
	echo "Nothing listens on 10.9.0.143:443. Is your proxy running on the proxy host?"
	exit 1
fi
msg=
while IFS= read -r ca; do
	for name in www.example.com www.example.org www.example.net; do
		before=$(wc -l <"$LOG")
		if fetch 10.9.0.143 "$name" "$ca"; then
			sleep 0.3
			if tail -n +"$((before + 1))" "$LOG" | grep -qE "^10\.9\.0\.143 $name GET"; then
				if [[ $BODY == *"<h1>"* ]]; then exit 0; fi
				[ -n "$msg" ] || msg="The proxy answers for $name, but the page is not the site's."
			else
				[ -n "$msg" ] || msg="The proxy answers for $name, but the real site never saw a request from the proxy."
			fi
		else
			[ -n "$msg" ] || msg="The proxy at 10.9.0.143:443 does not give a page for $name that verifies against $ca."$'\n'$(head -n 3 <<<"$BODY")
		fi
	done
done <<<"$cas"
echo "$msg"
exit 1
