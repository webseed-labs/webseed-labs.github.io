#!/bin/bash
# CSRF: SEED's three containers, as services on this machine. MariaDB listens
# at 10.9.0.6 with SEED's elgg_seed database; one Apache with PHP serves, by
# name, SEED's Elgg (www.seed-server.com) with SEED's CSRF changes (its
# countermeasure turned off) and the defence site (www.example32.com) at
# 10.9.0.5, and the attacker's site (www.attacker32.com) at 10.9.0.105 from
# the student's /home/seed/lab/attacker. SEED's Elgg files and the defence
# site are installed only the first time, so the student's edits survive. The
# lab's Apache configuration (lib/webseed-csrf.conf) logs every request with
# its cookies, when it starts and ends, in logs only root can read, for Checks
# 02 and 03.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
. /usr/local/lib/seed/web.sh
seed_lab_files
L=$SEED_LAB/lib
seed_addr 10.9.0.5/24
seed_addr 10.9.0.6/24
seed_addr 10.9.0.105/24
for entry in "10.9.0.5 www.seed-server.com" "10.9.0.5 www.example32.com" "10.9.0.105 www.attacker32.com"; do
	grep -qwF "${entry#* }" /etc/hosts || echo "$entry" >>/etc/hosts
done
seed_mariadb 10.9.0.6
seed_mariadb_db elgg_seed "$L/elgg.sql"
seed_elgg_site "$L"
# SEED's changed Elgg files, where SEED's Dockerfile puts them.
mkdir -p /var/lib/seed/csrf
if [ ! -e /var/lib/seed/csrf/elgg-files ]; then
	E=/var/www/elgg/vendor/elgg/elgg
	install -m 0644 "$L/elgg/Csrf.php" "$E/engine/classes/Elgg/Security/Csrf.php"
	install -m 0644 "$L/elgg/ajax.js" "$E/views/default/core/js/ajax.js"
	touch /var/lib/seed/csrf/elgg-files
fi
# SEED's defence site (Task 5).
if [ ! -e /var/www/defense ]; then
	tmp=$(mktemp -d /var/www/.defense.XXXXXX)
	cp -R "$L/defense/." "$tmp/"
	chmod 755 "$tmp"
	chmod 644 "$tmp"/*
	mv "$tmp" /var/www/defense
fi
install -m 0644 "$L/apache_defense.conf" /etc/apache2/sites-available/apache_defense.conf
# The attacker's site serves the student's folder: Apache (www-data) may pass
# through seed's home and read it, as SEED's container reads its mount.
install -m 0644 "$L/apache_attacker.conf" /etc/apache2/sites-available/apache_attacker.conf
chmod o+x /home/seed "$SEED_HOME"
[ ! -d "$SEED_HOME/attacker" ] || chmod o+rx "$SEED_HOME/attacker"
a2ensite -q apache_defense apache_attacker >/dev/null
install -d -m 0700 /var/log/seed-csrf
# The Checks' logs hold the victims' session cookies: root's only, so made
# before Apache opens them, and emptied when they grow large (no Check runs
# while setup does).
for f in /var/log/seed-csrf/requests.log /var/log/seed-csrf/actions.log; do
	[ -e "$f" ] || install -m 0600 /dev/null "$f"
	chmod 600 "$f"
	[ "$(stat -c %s "$f")" -lt $((64 << 20)) ] || : >"$f"
done
a2enmod -q log_forensic status >/dev/null
install -m 0644 "$L/webseed-csrf.conf" /etc/apache2/conf-available/webseed-csrf.conf
a2enconf -q webseed-csrf >/dev/null
seed_apache_php
# Warm Elgg: the pages the Checks' victims are sent to and Check 04 reads, and
# the files those pages name (Elgg builds each file the first time it is
# asked for). Best effort: a slow page does not fail setup.
U=http://www.seed-server.com
for page in / /login /profile/alice; do
	curl -s -o /dev/null --max-time 30 "$U$page" || true
done
html=$(curl -s --max-time 30 "$U/profile/samy") || html=
files=$(grep -o "$U/cache/[^\"']*" <<<"$html" | sort -u) || files=
# shellcheck disable=SC2086 # one URL per word
[ -z "$files" ] || curl -s --max-time 60 $files >/dev/null || true
