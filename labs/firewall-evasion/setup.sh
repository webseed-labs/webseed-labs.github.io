#!/bin/bash
# Firewall Evasion Lab: SEED's seven machines as hosts. extnet (10.8.0.0/24) is the outside; the main
# namespace is its gateway to "the Internet" (10.8.0.1), where the blocked web sites run as stand-ins.
# intnet (192.168.20.0/24) is the inside. router joins them, with SEED's NAT and firewall rules.
# Every machine runs a telnet server (inetd); hosta and hostb also run sshd.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
# The guest has no network. Name every machine and site in /etc/hosts, and give each host a
# resolv.conf that points at its gateway (which refuses at once), so lookups never wait about 20 s.
for entry in "10.8.0.1 vm" "10.8.0.99 hosta" "10.8.0.5 hosta1" "10.8.0.6 hosta2" "10.8.0.11 router" "192.168.20.11 router" \
	"192.168.20.99 hostb" "192.168.20.5 hostb1" "192.168.20.6 hostb2" \
	"93.184.216.34 www.example.com" "198.51.100.20 www.example.net" "203.0.113.30 www.example.org"; do
	grep -qE "^${entry% *}[[:space:]]+${entry#* }([[:space:]]|\$)" /etc/hosts || echo "$entry" >>/etc/hosts
done
for h in "hosta 10.8.0.1" "hosta1 10.8.0.1" "hosta2 10.8.0.1" "router 10.8.0.1" "hostb 192.168.20.11" "hostb1 192.168.20.11" "hostb2 192.168.20.11"; do
	[ -e "/etc/netns/${h% *}/resolv.conf" ] || { install -d -m 0755 "/etc/netns/${h% *}" && echo "nameserver ${h#* }" >"/etc/netns/${h% *}/resolv.conf"; }
done

# The Internet: the stand-in sites, and the record of who asked for what (root only).
install -d -m 0700 /var/lib/seed /var/lib/seed/evasion
[ -e /var/lib/seed/evasion/requests.log ] || install -m 0600 /dev/null /var/lib/seed/evasion/requests.log
seed_lan extnet 10.8.0.1/24
seed_lan intnet
for a in 93.184.216.34 198.51.100.20 203.0.113.30; do seed_addr "$a/32"; done
seed_daemon sites - / python3 /opt/seed/lab/lib/sites.py

seed_host hosta extnet 10.8.0.99/24 10.8.0.1
seed_host hosta1 extnet 10.8.0.5/24 10.8.0.1
seed_host hosta2 extnet 10.8.0.6/24 10.8.0.1
seed_host router extnet 10.8.0.11/24 10.8.0.1
seed_link router eth1 intnet 192.168.20.11/24
seed_host hostb intnet 192.168.20.99/24 192.168.20.11
seed_host hostb1 intnet 192.168.20.5/24 192.168.20.11
seed_host hostb2 intnet 192.168.20.6/24 192.168.20.11
for h in hosta hosta1 hosta2; do ip -n "$h" route replace 192.168.20.0/24 via 10.8.0.11; done
# SEED's Compose file turns forwarding on in hosta, hostb and router.
for h in hosta hostb router; do ip netns exec "$h" sysctl -qw net.ipv4.ip_forward=1; done

# The router's NAT and firewall rules, exactly as SEED's Compose file adds them (eth0 faces extnet,
# eth1 faces intnet). Each rule is added only if it is not there, so a second run adds nothing.
fw() {
	local table=filter
	[ "$1" != -t ] || { table=$2; shift 2; }
	ip netns exec router iptables -t "$table" -C "$@" 2>/dev/null || ip netns exec router iptables -t "$table" -A "$@"
}
fw -t nat POSTROUTING ! -d 10.8.0.0/24 -j MASQUERADE -o eth0
fw FORWARD -i eth0 -p tcp -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
fw FORWARD -i eth0 -p tcp --dport 22 -j ACCEPT
fw FORWARD -i eth0 -p tcp -j DROP
fw FORWARD -i eth1 -d 93.184.216.0/24 -j DROP

# sshd, with SEED's configuration (PermitRootLogin, GatewayPorts, PermitTunnel), and the root password the
# handout assumes. One host key, ed25519, so setup does not spend seconds making RSA keys.
cmp -s "$SEED_LAB/lib/sshd_config" /etc/ssh/sshd_config || install -m 0644 "$SEED_LAB/lib/sshd_config" /etc/ssh/sshd_config
[ -e /etc/ssh/ssh_host_ed25519_key ] || ssh-keygen -q -t ed25519 -N '' -f /etc/ssh/ssh_host_ed25519_key
install -d -m 0755 /run/sshd
echo 'root:dees' | chpasswd
for host in hosta hosta1 hosta2 router hostb hostb1 hostb2; do
	seed_daemon "inetd-$host" "$host" / /usr/sbin/inetd -i
done
for host in hosta hostb; do
	seed_daemon "sshd-$host" "$host" / /usr/sbin/sshd -D -e -h /etc/ssh/ssh_host_ed25519_key -o "PidFile=/run/sshd-$host.pid"
done
for host in hosta hosta1 hosta2 router hostb hostb1 hostb2; do
	seed_wait_tcp "$host" 23
done
for host in hosta hostb; do
	seed_wait_tcp "$host" 22
done
seed_wait_tcp - 80 93.184.216.34
