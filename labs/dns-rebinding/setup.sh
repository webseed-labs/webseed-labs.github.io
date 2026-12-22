#!/bin/bash
# DNS Rebinding Attack Lab. SEED's machines are hosts on two LANs. On seednet (10.9.0.0/24, SEED's
# outside network): the local DNS server local-dns 10.9.0.53 (BIND, forwarding attacker32.com to the
# attacker's name server), the attacker's name server attacker-ns 10.9.0.153 (BIND with SEED's
# zone_attacker32.com, which the student edits), and the attacker's web server attacker-www 10.9.0.180
# (SEED's rebind_server Flask app, the student's copy in ~/lab/volumes, run as seed). On lan60
# (192.168.60.0/24, SEED's home network): the IoT device iot 192.168.60.80 (SEED's rebind_iot Flask app,
# run as root from the lab's read-only copy by lib/webseed_iot.py, which logs requests for Check 03).
# The main namespace is SEED's user VM, where Firefox runs, on both LANs (10.9.0.1 and 192.168.60.1):
# SEED's router only masquerades the home network and blocks the outside from the IoT device, which no
# task needs, so there is none. Its resolver is local-dns, and /etc/hosts names the IoT device.
# Each name server has its configuration, working files, pid file and rndc key in /srv/<host>/, and is
# started by seed_daemon in its host's namespace. A local-dns or attacker-ns shell sees its folder as
# /etc/bind (a per-host mount in /etc/netns/<host>).
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
L=$SEED_LAB/lib

# SEED's Step 2: the IoT device's name, and no attacker32.com name (SEED asks to remove any).
grep -qE '^192\.168\.60\.80[[:space:]]+www\.seedIoT32\.com([[:space:]]|$)' /etc/hosts || echo '192.168.60.80 www.seedIoT32.com' >>/etc/hosts
# SEED's Step 3: the local DNS server. Written in place, so that a host's own resolv.conf (bound over
# this file by ip netns exec) stays in place for processes that already run.
[ "$(cat /etc/resolv.conf 2>/dev/null)" = "nameserver 10.9.0.53" ] || echo "nameserver 10.9.0.53" >/etc/resolv.conf

# The hosts' own resolvers: local-dns asks itself, the others nobody (a lookup fails at once).
for h in local-dns attacker-ns attacker-www iot; do
	install -d -m 0755 "/etc/netns/$h"
	[ -e "/etc/netns/$h/resolv.conf" ] || echo "nameserver 127.0.0.1" >"/etc/netns/$h/resolv.conf"
done
# A shell in local-dns and in attacker-ns sees its server's files as /etc/bind, as in SEED's containers.
for h in local-dns attacker-ns; do
	[ -e "/etc/netns/$h/bind" ] || ln -s "/srv/$h" "/etc/netns/$h/bind"
done

# The name servers' files. The zone files are the student's: copied once, so that edits stay. "Once"
# is a marker written after the copy has reached the disk (the data disk is written back lazily).
install -d -m 0755 /srv /srv/local-dns /srv/attacker-ns
for h in local-dns attacker-ns; do
	for f in "$L/$h"/*; do
		n=${f##*/}
		case $n in
		zone_*) continue ;;
		rndc.key) cmp -s "$f" "/srv/$h/$n" 2>/dev/null || install -m 0640 "$f" "/srv/$h/$n" ;;
		*) cmp -s "$f" "/srv/$h/$n" 2>/dev/null || install -m 0644 "$f" "/srv/$h/$n" ;;
		esac
	done
done
if [ ! -e /var/lib/seed-zones-copied ]; then
	for f in "$L"/attacker-ns/zone_*; do
		install -m 0644 "$f" "/srv/attacker-ns/${f##*/}"
	done
	sync
	: >/var/lib/seed-zones-copied
	sync
fi

# The IoT server's request log, for Check 03: root's alone.
install -d -m 0755 /var/log/seed
[ -e /var/log/seed/iot-requests.log ] || install -m 0600 /dev/null /var/log/seed/iot-requests.log

seed_lan seednet 10.9.0.1/24
seed_lan lan60 192.168.60.1/24
seed_host local-dns seednet 10.9.0.53/24
seed_host attacker-ns seednet 10.9.0.153/24
seed_host attacker-www seednet 10.9.0.180/24
seed_host iot lan60 192.168.60.80/24
# The attacker's server runs as seed (it is the student's code): ports from 80 up are open to any user
# in attacker-www's namespace only.
ip netns exec attacker-www sysctl -qw net.ipv4.ip_unprivileged_port_start=80

# The servers. named runs in the foreground (-f) so that seed_daemon's pid is named's.
seed_daemon local-dns local-dns /srv/local-dns named -f -c /srv/local-dns/named.conf
seed_daemon attacker-ns attacker-ns /srv/attacker-ns named -f -c /srv/attacker-ns/named.conf
seed_daemon iot iot "$L" env PYTHONDONTWRITEBYTECODE=1 python3 -m flask --app webseed_iot run --host 0.0.0.0 --port 80
seed_daemon attacker-www attacker-www "$SEED_HOME/volumes" setpriv --reuid=seed --regid=seed --init-groups --reset-env \
	env HOME=/home/seed LANG=C.UTF-8 PATH=/usr/bin:/bin PYTHONDONTWRITEBYTECODE=1 \
	python3 -m flask --app "$SEED_HOME/volumes/rebind_server" run --host 0.0.0.0 --port 80
seed_wait_tcp local-dns 53 10.9.0.53
seed_wait_tcp attacker-ns 53 10.9.0.153
seed_wait_tcp iot 80
# The attacker's server is the student's code: if it does not start, the rest of the lab still works.
seed_wait_tcp attacker-www 80 || echo "seed: see /var/log/seed/attacker-www.log" >&2
