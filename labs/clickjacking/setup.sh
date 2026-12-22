#!/bin/bash
# Clickjacking: SEED's two containers, as one Apache on this machine. It
# serves, by name, the defender's site (www.cjlab.com) at 10.9.0.5 from the
# student's /home/seed/lab/defender, and the attacker's site
# (www.cjlab-attacker.com) at 10.9.0.105 from /home/seed/lab/attacker, the
# folders SEED mounts into its containers. SEED's apache_defender.conf is
# installed only the first time, so the student's Task 5 edit (with sudo)
# survives. The Checks' own framing page is served from a folder that is
# root's.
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
# Apache (www-data) may pass through seed's home and read the two folders, as
# SEED's containers read their mounts.
chmod o+x /home/seed "$SEED_HOME"
for d in defender attacker; do
	[ ! -d "$SEED_HOME/$d" ] || chmod o+rx "$SEED_HOME/$d"
done
install -d -m 0755 /var/www/clickjacking-check
install -m 0644 "$L/check/frame.html" /var/www/clickjacking-check/frame.html
[ -e /etc/apache2/sites-available/apache_defender.conf ] || install -m 0644 "$L/apache_defender.conf" /etc/apache2/sites-available/apache_defender.conf
install -m 0644 "$L/apache_attacker.conf" /etc/apache2/sites-available/apache_attacker.conf
install -m 0644 "$L/webseed-clickjacking.conf" /etc/apache2/conf-available/webseed-clickjacking.conf
a2ensite -q apache_defender apache_attacker >/dev/null
a2enconf -q webseed-clickjacking >/dev/null
seed_apache_php
