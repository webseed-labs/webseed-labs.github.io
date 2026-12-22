#!/bin/bash
# XSS: SEED's two containers, as services on this machine. MariaDB listens at
# 10.9.0.6 with SEED's elgg_seed database; Apache with PHP serves SEED's Elgg,
# www.seed-server.com at 10.9.0.5, with SEED's XSS changes (its countermeasures
# turned off), and SEED's CSP sites www.example32a/b/c.com, www.example60.com
# and www.example70.com from /var/www/csp. This machine is also the attacker,
# 10.9.0.1. SEED's Elgg files, the CSP site and its Apache configuration are
# installed only the first time, so the student's edits survive (unless Apache
# cannot read the edited configuration: see below). The lab's
# Apache configuration (lib/webseed-xss.conf) logs every request with its
# cookies, when it starts and ends, in logs only root can read, for Checks 04
# to 06.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
. /usr/local/lib/seed/web.sh
seed_lab_files
L=$SEED_LAB/lib
seed_addr 10.9.0.1/24
seed_addr 10.9.0.5/24
seed_addr 10.9.0.6/24
for name in www.seed-server.com www.example32a.com www.example32b.com www.example32c.com www.example60.com www.example70.com; do
	grep -qwF "$name" /etc/hosts || echo "10.9.0.5 $name" >>/etc/hosts
done
seed_mariadb 10.9.0.6
seed_mariadb_db elgg_seed "$L/elgg.sql"
seed_elgg_site "$L"
# SEED's changed Elgg files, where SEED's Dockerfile puts them.
mkdir -p /var/lib/seed/xss
if [ ! -e /var/lib/seed/xss/elgg-files ]; then
	E=/var/www/elgg/vendor/elgg/elgg
	install -m 0644 "$L/elgg/dropdown.php" "$L/elgg/text.php" "$L/elgg/url.php" "$E/views/default/output/"
	install -m 0644 "$L/elgg/input.php" "$E/engine/lib/"
	install -m 0644 "$L/elgg/ajax.js" "$E/views/default/core/js/"
	touch /var/lib/seed/xss/elgg-files
fi
# SEED's CSP sites (Task 7): the student edits them with sudo.
if [ ! -e /var/www/csp ]; then
	tmp=$(mktemp -d /var/www/.csp.XXXXXX)
	cp -R "$L/csp/." "$tmp/"
	chmod 755 "$tmp"
	chmod 644 "$tmp"/*
	mv "$tmp" /var/www/csp
fi
[ -e /etc/apache2/sites-available/apache_csp.conf ] || install -m 0644 "$L/apache_csp.conf" /etc/apache2/sites-available/apache_csp.conf
a2ensite -q apache_csp >/dev/null
install -d -m 0700 /var/log/seed-xss
# The Checks' logs hold the victims' session cookies: root's only, so made
# before Apache opens them, and emptied when they grow large (no Check runs
# while setup does).
for f in /var/log/seed-xss/requests.log /var/log/seed-xss/actions.log; do
	[ -e "$f" ] || install -m 0600 /dev/null "$f"
	chmod 600 "$f"
	[ "$(stat -c %s "$f")" -lt $((64 << 20)) ] || : >"$f"
done
a2enmod -q log_forensic status >/dev/null
install -m 0644 "$L/webseed-xss.conf" /etc/apache2/conf-available/webseed-xss.conf
a2enconf -q webseed-xss >/dev/null
# A Task 7 edit of apache_csp.conf that Apache cannot read would keep Apache
# from starting, and the lab with it: then the student's file is kept as
# apache_csp.conf.broken, SEED's goes back with a note at its top, and setup
# says so (Check 07 too). SEED's Header lines need mod_headers, and Apache's
# checks need its run directories (seed_apache_php makes both too).
site=/etc/apache2/sites-available/apache_csp.conf
a2enmod -q headers >/dev/null
install -d -o www-data -g www-data /run/apache2 /run/apache2/socks /run/lock/apache2
if ! err=$(apache2ctl configtest 2>&1) && [[ $err == *apache_csp.conf* ]] && ! cmp -s "$L/apache_csp.conf" "$site"; then
	# Two lines of it, on one line, without control characters or backslashes
	# (one at the end of a line would join the next to the comment it is in).
	err=$(printf '%s\n' "$err" | awk 'NF' | head -n 2 | tr '\n' ' ' | tr -d '\\' | tr -cd '[:print:]' | cut -c 1-200)
	mv -f "$site" "$site.broken"
	{
		echo "# WebSeed: when the lab started, Apache could not read your edited copy of this"
		echo "# file, so this is SEED's file again; yours is apache_csp.conf.broken, next to"
		echo "# this one. Apache said: ${err:-an error}"
		cat "$L/apache_csp.conf"
	} >"$site.new"
	chmod 0644 "$site.new"
	mv -f "$site.new" "$site"
	echo "WebSeed: Apache could not read $site (${err:-an error}), so the lab put SEED's file back to start its sites; your copy is $site.broken."
fi
seed_apache_php
# Warm Elgg: the pages the Checks' victims visit, the files those pages name,
# and the profile editor's script (Elgg builds each file the first time it is
# asked for; ckeditor.js took 4 s). Best effort: a slow page does not fail
# setup.
U=http://www.seed-server.com
for page in / /login /profile/alice; do
	curl -s -o /dev/null --max-time 30 "$U$page" || true
done
html=$(curl -s --max-time 30 "$U/profile/samy") || html=
if [[ $html =~ $U/cache/([0-9]+)/default/ ]]; then
	c=$U/cache/${BASH_REMATCH[1]}/default
	files=$(grep -o "$U/cache/[^\"']*" <<<"$html" | sort -u) || files=
	# shellcheck disable=SC2086 # one URL per word
	curl -s --max-time 60 $files "$c/elgg-ckeditor.js" "$c/ckeditor/ckeditor.js" "$c/ckeditor/config.js" \
		"$c/ckeditor/styles.js" "$c/ckeditor/lang/en.js" "$c/ckeditor/skins/moono-lisa/editor.css" >/dev/null || true
fi
