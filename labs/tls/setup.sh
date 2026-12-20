#!/bin/bash
# TLS: SEED's three machines (client, server, proxy) as hosts on the LAN
# 10.9.0.0/24, with the main namespace as the victim's VM and gateway (10.9.0.1).
# The real web sites the handout visits are stand-ins in the main namespace, at
# 10.8.0.11 to 10.8.0.13 (www.example.com, .org and .net), with certificates
# from two root CAs made at build time. Both roots go into the system's trust
# store. The proxy has its own name table, /etc/netns/proxy/hosts.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
P=/opt/seed/lab/prebuilt
R=/srv/tls-sites

# The system trust store: both roots, as ca-certificates takes local ones.
changed=
for r in one two; do
	cmp -s "$P/roots/example-root-$r.crt" "/usr/local/share/ca-certificates/example-root-$r.crt" 2>/dev/null ||
		{ install -D -m 0644 "$P/roots/example-root-$r.crt" "/usr/local/share/ca-certificates/example-root-$r.crt"; changed=1; }
done
if [ -n "$changed" ] || [ ! -e /etc/ssl/certs/example-root-two.pem ]; then update-ca-certificates >/dev/null; fi

# The stand-in sites.
install -d -m 0755 "$R"
for t in com org net; do
	seed_install "$P/sites/$t.crt" "$R/$t.crt"
	cmp -s "$P/sites/$t.key" "$R/$t.key" 2>/dev/null || install -m 0600 "$P/sites/$t.key" "$R/$t.key"
done
seed_install "$P/sites.py" "$R/sites.py"
seed_addr 10.8.0.11/32
seed_addr 10.8.0.12/32
seed_addr 10.8.0.13/32

# Names. The guest has no network, so every name is in /etc/hosts. The sites are named once here:
# to send the victim elsewhere, change the line (the first match wins).
for entry in "10.9.0.1 vm" "10.9.0.5 client" "10.9.0.43 server" "10.9.0.143 proxy" \
	"10.8.0.11 www.example.com" "10.8.0.12 www.example.org" "10.8.0.13 www.example.net"; do
	grep -qE "^[0-9.]+[[:space:]]+${entry#* }([[:space:]]|\$)" /etc/hosts || echo "$entry" >>/etc/hosts
done
# Docker's /etc/hosts is a mount point, and so is this one: a tool that replaces the file by renaming a new one over it
# (sed -i) fails with "busy", where it would otherwise leave the proxy (which mounts its own table over this
# path) looking at the new file instead of its own. Editing in place works.
awk '$5 == "/etc/hosts" { found = 1 } END { exit !found }' /proc/self/mountinfo || mount --bind /etc/hosts /etc/hosts
# The proxy keeps the real addresses, whatever the VM's table says (SEED sets the proxy's DNS server).
if [ ! -e /etc/netns/proxy/hosts ]; then
	install -d -m 0755 /etc/netns/proxy
	cat >/etc/netns/proxy/hosts <<'HOSTS'
127.0.0.1 localhost
10.9.0.143 proxy
10.8.0.11 www.example.com
10.8.0.12 www.example.org
10.8.0.13 www.example.net
HOSTS
fi

# The guest has no network, but its resolver points at 1.1.1.1. In a host, that query goes to the gateway
# and is dropped, so a lookup of a name not in /etc/hosts waits many seconds. The gateway has no DNS server,
# so asking it fails at once.
for h in client server proxy; do
	[ -e "/etc/netns/$h/resolv.conf" ] || { install -d -m 0755 "/etc/netns/$h" && echo "nameserver 10.9.0.1" >"/etc/netns/$h/resolv.conf"; }
done

seed_lan seednet 10.9.0.1/24
seed_host client seednet 10.9.0.5/24 10.9.0.1
seed_host server seednet 10.9.0.43/24 10.9.0.1
seed_host proxy seednet 10.9.0.143/24 10.9.0.1

seed_daemon tls-sites - "$R" python3 -u "$R/sites.py" "$R"
for a in 10.8.0.11 10.8.0.12 10.8.0.13; do seed_wait_tcp - 443 "$a"; done
