# /usr/local/lib/seed/web.sh: sourced, as root, after lab.sh by a web lab's
# setup.sh. Starts what SEED's web containers run: MariaDB as SEED's MySQL
# image sets it up, Apache with PHP, and SEED's Elgg site. Every function is
# idempotent, like lab.sh's: setup.sh runs at every boot, and may run twice.
# Firefox is not started here: the page starts it (seed-browser) once the
# machine is up, while setup runs.

# seed_mariadb ADDR: MariaDB listening on ADDR:3306 (ADDR must exist, from
# seed_addr). On the first start, the accounts of SEED's MySQL image: root and
# seed, password dees, all privileges.
seed_mariadb() {
	local addr=$1 i auth=() d=/var/lib/mysql err
	# A TLS certificate made once, as MySQL's image makes its own when it
	# initialises: without one, MariaDB makes a new one at every start, which
	# took 2 to 8 s of each start.
	if [ ! -e "$d/webseed-key.pem" ] || [ ! -e "$d/webseed-cert.pem" ]; then
		if ! err=$(umask 077 && openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes \
			-days 3650 -subj /CN=WebSeed-MariaDB -keyout "$d/webseed-key.pem.new" \
			-out "$d/webseed-cert.pem.new" 2>&1 >/dev/null); then
			echo "seed: openssl could not make MariaDB's certificate: $(printf '%s\n' "$err" | tail -n 1)" >&2
			return 1
		fi
		chown mysql:mysql "$d/webseed-key.pem.new" "$d/webseed-cert.pem.new" || return 1
		seed_keep "$d/webseed-key.pem.new" "$d/webseed-key.pem" || return 1
		seed_keep "$d/webseed-cert.pem.new" "$d/webseed-cert.pem" || return 1
	fi
	cat >/etc/mysql/webseed.cnf <<CNF
[mysqld]
user = mysql
datadir = /var/lib/mysql
socket = /run/mysqld/mysqld.sock
pid-file = /run/mysqld/mysqld.pid
ssl_cert = $d/webseed-cert.pem
ssl_key = $d/webseed-key.pem
bind-address = $addr
port = 3306
skip-name-resolve
max_connections = 20
performance_schema = OFF
innodb_buffer_pool_size = 16M
innodb_log_file_size = 8M
innodb_log_buffer_size = 1M
innodb_flush_log_at_trx_commit = 2
key_buffer_size = 1M
table_open_cache = 64
thread_cache_size = 2
character-set-server = utf8mb4
collation-server = utf8mb4_general_ci
[client]
socket = /run/mysqld/mysqld.sock
CNF
	install -d -o mysql -g mysql /run/mysqld
	seed_daemon mariadb - / mariadbd --defaults-file=/etc/mysql/webseed.cnf
	# Up to 60 s: every start after the machine stopped runs crash recovery
	# (well under a second measured, but more with a cold page cache).
	for i in $(seq 600); do
		ss -Hltn | awk '{print $4}' | grep -x "$addr:3306" >/dev/null && break
		if ! kill -0 "$(cat /run/seed/mariadb.pid)" 2>/dev/null; then
			tail -n 20 /var/log/seed/mariadb.log >&2
			echo "seed: mariadbd exited" >&2
			return 1
		fi
		if [ "$i" = 600 ]; then
			echo "seed: MariaDB does not listen on $addr:3306" >&2
			return 1
		fi
		sleep 0.1
	done
	[ ! -e /var/lib/mysql/.webseed-users ] || return 0
	# root@localhost has no password until this has run once (socket login).
	mariadb -u root -e 'select 1' >/dev/null 2>&1 || auth=(-pdees)
	mariadb -u root "${auth[@]}" <<'SQL' || return 1
CREATE USER IF NOT EXISTS 'root'@'%' IDENTIFIED BY 'dees';
GRANT ALL ON *.* TO 'root'@'%' WITH GRANT OPTION;
CREATE USER IF NOT EXISTS 'seed'@'%' IDENTIFIED BY 'dees';
CREATE USER IF NOT EXISTS 'seed'@'localhost' IDENTIFIED BY 'dees';
GRANT ALL ON *.* TO 'seed'@'%';
GRANT ALL ON *.* TO 'seed'@'localhost';
ALTER USER 'root'@'localhost' IDENTIFIED VIA mysql_native_password USING PASSWORD('dees');
FLUSH PRIVILEGES;
SQL
	seed_done /var/lib/mysql/.webseed-users
}

# seed_mariadb_db NAME FILE: database NAME from the SQL in FILE, the first
# time only (after seed_mariadb). An import cut short is redone from scratch.
seed_mariadb_db() {
	local name=$1 file=$2
	[ ! -e "/var/lib/mysql/.webseed-db-$name" ] || return 0
	mariadb -u root -pdees -e "DROP DATABASE IF EXISTS \`$name\`; CREATE DATABASE \`$name\`" || return 1
	mariadb -u root -pdees "$name" <"$file" || return 1
	seed_done "/var/lib/mysql/.webseed-db-$name"
}

# seed_apache_php: Apache with PHP 8.4 on the prefork MPM (the disk's Apache
# is on the event MPM, without PHP), kept small (six workers, and idle
# keep-alive connections closed after 1 s), started once per boot. When
# Apache already runs, it reloads its configuration instead (after a lab
# changed a site).
seed_apache_php() {
	local pid
	seed_a2dismod mpm_event 2>/dev/null || true
	seed_a2en mod mpm_prefork php8.4 rewrite headers
	cat >/etc/apache2/conf-available/webseed-small.conf <<'CONF'
# WebSeed: a small Apache, to fit the memory budget.
<IfModule mpm_prefork_module>
	StartServers 2
	MinSpareServers 1
	MaxSpareServers 3
	MaxRequestWorkers 6
	MaxConnectionsPerChild 0
</IfModule>
# A prefork worker waits on an idle keep-alive connection, and Firefox keeps
# up to six per site and user context (a victim's tab too): with Debian's 5 s,
# a few page loads held all six workers, and a Check's request waited up to
# 5 s (measured).
KeepAliveTimeout 1
ServerName localhost
CONF
	seed_a2en conf webseed-small
	# PHP's errors go to Apache's error log, not to the page. SEED's code was
	# written for PHP 7, where mysqli reported errors instead of throwing.
	cat >/etc/php/8.4/apache2/conf.d/99-webseed.ini <<'INI'
display_errors = Off
log_errors = On
error_reporting = E_ALL & ~E_DEPRECATED & ~E_NOTICE
memory_limit = 128M
opcache.enable = 1
opcache.memory_consumption = 32
opcache.validate_timestamps = 1
opcache.revalidate_freq = 2
auto_prepend_file = /usr/local/lib/seed/webseed-prepend.php
INI
	# There is no init system, so make the directories its script would make.
	install -d -o www-data -g www-data /run/apache2 /run/apache2/socks /run/lock/apache2
	install -d -o root -g adm -m 0750 /var/log/apache2
	pid=$(cat /run/seed/apache2.pid 2>/dev/null) || pid=
	if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
		apache2ctl graceful
	else
		seed_daemon apache2 - / bash -c '. /etc/apache2/envvars && exec apache2 -DFOREGROUND'
	fi
	seed_wait_tcp - 80
}

# seed_elgg_site LIBDIR: SEED's Elgg site (on the disk at /var/www/elgg) with
# the lab's settings.php and Apache site apache_elgg.conf from LIBDIR, and the
# data root /var/elgg-data from LIBDIR/elgg_data.zip, the first time only. The
# lab installs its own changed Elgg files, then calls seed_apache_php.
seed_elgg_site() {
	local lib=$1 tmp
	install -m 0644 "$lib/settings.php" /var/www/elgg/elgg-config/settings.php
	install -m 0644 "$lib/apache_elgg.conf" /etc/apache2/sites-available/apache_elgg.conf
	seed_a2en site apache_elgg
	[ ! -e /var/elgg-data ] || return 0
	tmp=$(mktemp -d /var/elgg-data.XXXXXX) || return 1
	if ! python3 -I -c 'import sys, zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])' "$lib/elgg_data.zip" "$tmp" ||
		! chown -R www-data:www-data "$tmp" || ! chmod 0755 "$tmp" || ! seed_keep "$tmp" /var/elgg-data; then
		rm -rf "$tmp"
		echo "seed: cannot unpack $lib/elgg_data.zip into /var/elgg-data" >&2
		return 1
	fi
}
