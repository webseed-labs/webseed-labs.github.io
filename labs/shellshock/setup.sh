#!/bin/bash
# Shellshock: SEED's web server container, as Apache on this machine. It gives
# the server its address (10.9.0.5) and the attacker's (10.9.0.1), installs the
# two CGI programs and the site file where SEED's Dockerfile puts them, keeps
# Apache small, and starts it. The CGI programs and the site file are
# installed only the first time, so the student's edits (Task 5) survive.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
S=/opt/seed/lab/prebuilt
seed_addr 10.9.0.5/24
seed_addr 10.9.0.1/24
grep -qF 'www.seed-server.com' /etc/hosts || echo '10.9.0.5 www.seed-server.com' >>/etc/hosts
for f in vul.cgi getenv.cgi; do
	[ -e "/usr/lib/cgi-bin/$f" ] || install -D -m 0755 "$S/$f" "/usr/lib/cgi-bin/$f"
done
[ -e /etc/apache2/sites-available/server_name.conf ] || install -m 0644 "$S/server_name.conf" /etc/apache2/sites-available/server_name.conf
# WebSeed: a small Apache, to fit the memory budget.
cat >/etc/apache2/conf-available/webseed-small.conf <<'CONF'
<IfModule mpm_event_module>
	StartServers 1
	MinSpareThreads 5
	MaxSpareThreads 10
	ThreadsPerChild 5
	MaxRequestWorkers 10
	ServerLimit 2
</IfModule>
CONF
a2enmod -q cgid >/dev/null
a2enconf -q webseed-small >/dev/null
a2ensite -q server_name.conf >/dev/null
# There is no init system, so make the directories its script would make.
install -d -o www-data -g www-data /run/apache2 /run/apache2/socks /run/lock/apache2
install -d -o root -g adm -m 0750 /var/log/apache2
seed_daemon apache2 - / bash -c '. /etc/apache2/envvars && exec apache2 -DFOREGROUND'
seed_wait_tcp - 80
