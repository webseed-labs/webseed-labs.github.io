#!/bin/bash
# SQL Injection: SEED's two containers, as services on this machine. MariaDB
# listens at 10.9.0.6 with SEED's sqllab_users database; Apache with PHP
# serves SEED's web application, www.seed-server.com at 10.9.0.5, from
# /var/www/SQL_Injection. The application is copied there only the first
# time, so the student's Task 4 edit survives. The lab's prepend
# (lib/sqli-prepend.php) records what the login and edit pages did, in a log
# only Apache and root can read, for Checks 02 and 03.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
. /usr/local/lib/seed/web.sh
seed_lab_files
L=$SEED_LAB/lib
seed_addr 10.9.0.5/24
seed_addr 10.9.0.6/24
grep -qF 'www.seed-server.com' /etc/hosts || echo '10.9.0.5 www.seed-server.com' >>/etc/hosts
seed_mariadb 10.9.0.6
seed_mariadb_db sqllab_users "$L/sqllab_users.sql"
if [ ! -e /var/www/SQL_Injection ]; then
	tmp=$(mktemp -d /var/www/.SQL_Injection.XXXXXX)
	cp -R "$L/Code/." "$tmp/"
	find "$tmp" -type d -exec chmod 755 {} +
	find "$tmp" -type f -exec chmod 644 {} +
	chown -R root:root "$tmp"
	mv "$tmp" /var/www/SQL_Injection
fi
install -m 0644 "$L/apache_sql_injection.conf" /etc/apache2/sites-available/apache_sql_injection.conf
install -D -m 0644 "$L/sqli-prepend.php" /usr/local/lib/seed-sqli/prepend.php
install -m 0644 "$L/webseed-sqli.conf" /etc/apache2/conf-available/webseed-sqli.conf
install -d -o www-data -g www-data -m 0700 /var/log/seed-sqli
a2ensite -q apache_sql_injection >/dev/null
a2enconf -q webseed-sqli >/dev/null
seed_apache_php
# Warm PHP with the page Check 04 asks for (no employee has an empty name).
curl -s -o /dev/null --max-time 30 'http://www.seed-server.com/defense/getinfo.php?username=&Password='
