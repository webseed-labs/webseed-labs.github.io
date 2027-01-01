#!/bin/bash
# Local DNS Attack Lab. SEED's machines are hosts on the LAN seednet (10.9.0.0/24): user 10.9.0.5, the
# local DNS server local-server 10.9.0.53, the attacker's name server attacker-ns 10.9.0.153, and
# router 10.9.0.11, which joins seednet to SEED's outside network extnet (10.8.0.0/24) at 10.8.0.11 and
# masquerades what goes out. The main namespace is the attacker's VM (10.9.0.1 and 10.8.0.1).
#
# THE STAND-IN FOR THE INTERNET (copied by the Remote DNS and DNS in a Box labs). The guest has no
# network, so the real root, com, net, example.com and example.net servers are one host, internet
# (10.8.0.20 on extnet), running one named with a view for each server, chosen by the address the
# query was sent to (service/internet/named.conf):
#   10.8.0.20 root   10.8.0.21 com   10.8.0.22 net   10.8.0.23 example.com   10.8.0.24 example.net
# local-server's root hints name 10.8.0.20, so a lookup walks a real delegation chain. The real
# answers are www.example.com 93.184.216.34 and www.example.net 93.184.216.35.
# THE DELAY. SEED slows the router with tc netem so that the Scapy spoofer beats the real answer; this
# kernel has no netem. Instead example.com's server address (10.8.0.23) is not named's: it is a small
# UDP relay (service/internet/relay.py) that asks named at 127.0.0.23 and sends each answer back only
# after DELAY_MS since the query arrived. Only example.com's answers are delayed; the root's and
# com's are not. DELAY_MS is generous (well under a second) so that a student's Scapy spoofer, slower
# than the reference, still beats the real answer once its sniffer is running; the lab-dns-local delay
# test bounds it to [400, 1200) ms, and the task text quotes this value, so keep the three in step.
# Each name server has its configuration, zone files, pid file and session key in /srv/<host>/ and is
# started by seed_daemon in its host's namespace. A local-server shell sees /srv/local-server as
# /etc/bind (per-host mount in /etc/netns/local-server), and attacker-ns's shell its own.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
DELAY_MS=700
SRC=/opt/seed/lab/prebuilt

# The guest has no network: name the machines in /etc/hosts so tools do not wait for reverse lookups.
for entry in "10.9.0.5 user" "10.9.0.53 local-server" "10.9.0.153 attacker-ns" "10.9.0.11 router" "10.8.0.20 internet"; do
	grep -qE "^${entry% *}[[:space:]]+${entry#* }([[:space:]]|\$)" /etc/hosts || echo "$entry" >>/etc/hosts
done

# Resolvers. user asks local-server (SEED's resolv.conf). The others ask themselves, so a stray lookup
# fails at once instead of waiting for a server that is not there.
for h in "user 10.9.0.53" "local-server 127.0.0.1" "attacker-ns 127.0.0.1" "router 127.0.0.1" "internet 127.0.0.1"; do
	[ -e "/etc/netns/${h% *}/resolv.conf" ] || { install -d -m 0755 "/etc/netns/${h% *}" && echo "nameserver ${h#* }" >"/etc/netns/${h% *}/resolv.conf"; }
done
# A shell in local-server and in attacker-ns sees its server's files as /etc/bind, as in SEED's images.
for h in local-server attacker-ns; do
	[ -e "/etc/netns/$h/bind" ] || ln -s "/srv/$h" "/etc/netns/$h/bind"
done

# The name servers' files.
install -d -m 0755 /srv /var/cache/bind
for h in local-server attacker-ns internet; do
	install -d -m 0755 "/srv/$h"
	for f in "$SRC/$h"/*; do
		case ${f##*/} in
		rndc.key) cmp -s "$f" "/srv/$h/rndc.key" 2>/dev/null || install -m 0640 "$f" "/srv/$h/rndc.key" ;;
		*) cmp -s "$f" "/srv/$h/${f##*/}" 2>/dev/null || install -m 0644 "$f" "/srv/$h/${f##*/}" ;;
		esac
	done
done

seed_lan seednet 10.9.0.1/24
seed_lan extnet 10.8.0.1/24
seed_host user seednet 10.9.0.5/24 10.9.0.11
seed_host local-server seednet 10.9.0.53/24 10.9.0.11
seed_host attacker-ns seednet 10.9.0.153/24
seed_host router seednet 10.9.0.11/24
seed_link router eth1 extnet 10.8.0.11/24
seed_host internet extnet 10.8.0.20/24 10.8.0.1
# The router's default route is via the outside (SEED: `ip route del default; ip route add default via 10.8.0.1`),
# and attacker-ns, which has none in SEED's Compose file, keeps Docker's default route to the LAN's gateway.
ip -n attacker-ns route replace default via 10.9.0.11
ip -n router route replace default via 10.8.0.1
for a in 10.8.0.21 10.8.0.22 10.8.0.23 10.8.0.24; do
	ip -n internet -4 -o addr show dev eth0 | grep -F " $a/" >/dev/null || ip -n internet addr add "$a/24" dev eth0
done
# named's own address for example.com's answers, behind the relay: an address on lo, which named only listens on once it exists.
ip -n internet -4 -o addr show dev lo | grep -F " 127.0.0.23/" >/dev/null || ip -n internet addr add 127.0.0.23/32 dev lo
ip netns exec router sysctl -qw net.ipv4.ip_forward=1
# router's firewall is exactly SEED's masquerade rule, whatever an earlier run left behind.
for t in filter nat mangle raw; do
	ip netns exec router iptables -t "$t" -F 2>/dev/null || true
	ip netns exec router iptables -t "$t" -X 2>/dev/null || true
done
for c in INPUT FORWARD OUTPUT; do ip netns exec router iptables -P "$c" ACCEPT; done
ip netns exec router iptables -t nat -A POSTROUTING -o eth1 -j MASQUERADE

# The servers. named runs in the foreground (-f) so that seed_daemon's pid is named's.
seed_daemon internet internet /srv/internet named -f -c /srv/internet/named.conf
seed_daemon relay internet /srv/internet python3 -u /srv/internet/relay.py 10.8.0.23 127.0.0.23 "$DELAY_MS"
seed_daemon attacker-ns attacker-ns /srv/attacker-ns named -f -c /srv/attacker-ns/named.conf
seed_daemon local-server local-server /srv/local-server named -f -c /srv/local-server/named.conf
seed_wait_tcp internet 53 10.8.0.20
seed_wait_tcp attacker-ns 53 10.9.0.153
seed_wait_tcp local-server 53 10.9.0.53
# The relay is UDP: ask through it once, so that the lab is ready when setup ends.
for i in $(seq 50); do
	ans=$(ip netns exec internet dig +time=2 +tries=1 +short @10.8.0.23 www.example.com 2>/dev/null || true)
	[ "$ans" = 93.184.216.34 ] && break
	[ "$i" -lt 50 ] || { echo "seed: the relay in front of example.com's server does not answer" >&2; exit 1; }
	sleep 0.2
done
# A lookup that has to start at the root also starts named's priming query to the root server (it asks for
# the root's own name servers). Both leave from the fixed source port 33333 for the same server, which
# BIND cannot do at once: one fails with "address in use" and the user gets an instant SERVFAIL. That
# happens to the first lookup under a top-level domain named has not seen. Two lookups here, one
# under net (example.net, outside the attack) and one under com (ns.example.com, not the name the
# students attack), get that out of the way: the user's first query for www.example.com then goes
# straight to example.com's server. (The same collision can still happen after `rndc flush`.)
for i in $(seq 20); do
	ans=$(ip netns exec local-server dig +time=3 +tries=1 +short @127.0.0.1 www.example.net 2>/dev/null || true)
	[ "$ans" = 93.184.216.35 ] && break
	[ "$i" -lt 20 ] || { echo "seed: local-server does not resolve www.example.net" >&2; exit 1; }
	sleep 0.5
done
for i in $(seq 20); do
	ans=$(ip netns exec local-server dig +time=3 +tries=1 +short @127.0.0.1 ns.example.com 2>/dev/null || true)
	[ "$ans" = 10.8.0.23 ] && break
	[ "$i" -lt 20 ] || { echo "seed: local-server does not resolve ns.example.com" >&2; exit 1; }
	sleep 0.5
done
# The Checks compare local-server's, router's and internet's firewall rules, routes and addresses with what they are now (kept
# where the student account cannot write). Saved once per boot: running setup.sh again does not accept changes.
. /opt/seed/lab/lib/dns.sh
install -d -m 0700 /run/seed/base
for h in local-server router internet; do
	[ -f "/run/seed/base/$h" ] || { net_state "$h" >"/run/seed/base/$h.new" && mv "/run/seed/base/$h.new" "/run/seed/base/$h"; }
done
