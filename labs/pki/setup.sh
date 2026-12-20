#!/bin/bash
# PKI: SEED's Apache site for www.bank32.com. setup.sh installs the site, its
# certificate and key where SEED's Dockerfile puts them, enables ssl and the
# site, and keeps Apache small. It does not start Apache: as in SEED, the
# student starts it and types the key's passphrase. Files the student may
# have changed (the site file, /certs) are installed only the first time.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
S=/opt/seed/lab/prebuilt
install -d -m 0755 /certs /var/www/bank32
[ -e /certs/bank32.crt ] || install -m 0644 "$S/certs/bank32.crt" /certs/bank32.crt
[ -e /certs/bank32.key ] || install -m 0400 "$S/certs/bank32.key" /certs/bank32.key
[ -e /certs/modelCA.crt ] || install -m 0644 "$S/certs/modelCA.crt" /certs/modelCA.crt
install -m 0644 "$S/index.html" "$S/index_red.html" /var/www/bank32/
[ -e /etc/apache2/sites-available/bank32_apache_ssl.conf ] || install -m 0644 "$S/bank32_apache_ssl.conf" /etc/apache2/sites-available/bank32_apache_ssl.conf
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
a2enmod -q ssl >/dev/null
a2enconf -q webseed-small >/dev/null
a2ensite -q bank32_apache_ssl >/dev/null
seed_addr 10.9.0.80/24
grep -qF 'www.bank32.com' /etc/hosts || echo '10.9.0.80 www.bank32.com' >>/etc/hosts
