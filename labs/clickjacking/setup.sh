#!/bin/bash
# Clickjacking: SEED's two containers, as one Apache on this machine. It
# serves, by name, the defender's site (www.cjlab.com) at 10.9.0.5 from the
# student's /home/seed/lab/defender, and the attacker's site
# (www.cjlab-attacker.com) at 10.9.0.105 from /home/seed/lab/attacker, the
# folders SEED mounts into its containers. SEED's apache_defender.conf is
# installed only the first time, so the student's Task 5 edit (with sudo)
# survives (unless Apache cannot read it: see below). The Checks' own framing
# page is served from a folder that is root's.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
. /usr/local/lib/seed/web.sh
seed_lab_files
L=$SEED_LAB/lib
seed_addr 10.9.0.5/24
seed_addr 10.9.0.105/24
for entry in "10.9.0.5 www.cjlab.com" "10.9.0.105 www.cjlab-attacker.com"; do
	grep -qE "^[0-9.]+[[:space:]]+${entry#* }\$" /etc/hosts || echo "$entry" >>/etc/hosts
done
# Apache (www-data) may pass through seed's home, as SEED's containers read
# their mounts; seed_lab_files made ~/lab and its folders 755. Nothing in ~/lab
# is changed here as root: seed may have made any of it a symbolic link (and
# Apache follows none under /home/seed, lib/webseed-clickjacking.conf).
chmod o+x /home/seed
install -d -m 0755 /var/www/clickjacking-check
install -m 0644 "$L/check/frame.html" /var/www/clickjacking-check/frame.html
[ -e /etc/apache2/sites-available/apache_defender.conf ] || install -m 0644 "$L/apache_defender.conf" /etc/apache2/sites-available/apache_defender.conf
install -m 0644 "$L/apache_attacker.conf" /etc/apache2/sites-available/apache_attacker.conf
install -m 0644 "$L/webseed-clickjacking.conf" /etc/apache2/conf-available/webseed-clickjacking.conf
a2ensite -q apache_defender apache_attacker >/dev/null
a2enconf -q webseed-clickjacking >/dev/null
# A Task 5 edit that Apache cannot read (SEED's own placeholder line is one)
# would keep Apache from starting, and the lab with it: then the student's
# file is kept as apache_defender.conf.broken, SEED's goes back with a note at
# its top, and setup says so (Check 05 too). Task 5's Header lines need
# mod_headers, and Apache's checks need its run directories (seed_apache_php
# makes both too).
site=/etc/apache2/sites-available/apache_defender.conf
a2enmod -q headers >/dev/null
install -d -o www-data -g www-data /run/apache2 /run/apache2/socks /run/lock/apache2
if ! err=$(apache2ctl configtest 2>&1) && [[ $err == *apache_defender.conf* ]] && ! cmp -s "$L/apache_defender.conf" "$site"; then
	# Two lines of it, on one line, without control characters or backslashes
	# (one at the end of a line would join the next to the comment it is in).
	err=$(printf '%s\n' "$err" | awk 'NF' | head -n 2 | tr '\n' ' ' | tr -d '\\' | tr -cd '[:print:]' | cut -c 1-200)
	mv -f "$site" "$site.broken"
	{
		echo "# WebSeed: when the lab started, Apache could not read your edited copy of this"
		echo "# file, so this is SEED's file again; yours is apache_defender.conf.broken, next"
		echo "# to this one. Apache said: ${err:-an error}"
		cat "$L/apache_defender.conf"
	} >"$site.new"
	chmod 0644 "$site.new"
	mv -f "$site.new" "$site"
	echo "WebSeed: Apache could not read $site (${err:-an error}), so the lab put SEED's file back to start its sites; your copy is $site.broken."
fi
seed_apache_php
