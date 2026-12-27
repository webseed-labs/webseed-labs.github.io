# /usr/local/lib/seed/lab.sh: sourced, as root, by every lab's setup.sh.
# Builds what SEED's docker-compose files build, from plain processes and bare
# network namespaces. Every function is idempotent: setup.sh runs at every
# boot, and may run twice.

SEED_LAB=/opt/seed/lab       # the lab's bundle (read-only)
SEED_HOME=/home/seed/lab     # the student's copy of the lab's files

# A step that setup takes only once (the student's copy of the files, a
# database) is known by a name: a folder, or a marker. The disk is written back
# lazily, so a machine that stops during setup (a tab that crashed) can keep
# the name and lose what the files held, and no later setup would repair them.
# These two put what was written on the disk first.
# seed_keep TMP DST: the finished file or folder TMP, renamed to DST.
seed_keep() {
	sync -f "$1" && mv -f "$1" "$2"
}
# seed_done MARKER: the marker, once what was written before it is kept.
seed_done() {
	sync -f "${1%/*}" && touch "$1"
}

# seed_lab_files: copy the bundle's files/ to /home/seed/lab, the first time
# only. A bundle carries no file modes: directories become 755, files 644, and
# files that start with "#!" 755.
seed_lab_files() {
	[ ! -e "$SEED_HOME" ] || return 0
	local tmp
	tmp=$(mktemp -d /home/seed/.lab.XXXXXX)
	[ ! -d "$SEED_LAB/files" ] || cp -R "$SEED_LAB/files/." "$tmp/"
	find "$tmp" -type d -exec chmod 755 {} +
	find "$tmp" -type f -exec chmod 644 {} +
	find "$tmp" -type f -print0 | while IFS= read -r -d '' f; do
		[ "$(head -c 2 "$f")" != '#!' ] || chmod 755 "$f"
	done
	chown -R seed:seed "$tmp"
	seed_keep "$tmp" "$SEED_HOME"
}

# seed_install SRC DST: install a program (mode 755), unless DST already has
# the same bytes (a running program cannot be replaced).
seed_install() {
	cmp -s "$1" "$2" 2>/dev/null || install -D -m 0755 "$1" "$2"
}

# seed_in HOST COMMAND...: run COMMAND in HOST's network namespace ("-": the
# main one).
seed_in() {
	local host=$1
	shift
	if [ "$host" = - ]; then "$@"; else ip netns exec "$host" "$@"; fi
}

# seed_addr ADDR/PREFIX: a handout address on the dummy interface seed0 in the
# main namespace, for a service that needs its address but not its own stack.
# noprefixroute: no connected route, so the address never captures traffic for
# its subnet when a LAN bridge uses the same prefix.
seed_addr() {
	ip link show seed0 >/dev/null 2>&1 || ip link add seed0 type dummy
	ip link set seed0 up
	ip -4 -o addr show dev seed0 | grep -F " $1 " >/dev/null || ip addr add "$1" dev seed0 noprefixroute
}

# seed_lan BRIDGE [ADDR/PREFIX]: a LAN, as a bridge in the main namespace. The
# main namespace plays SEED's attacker (network_mode: host): sniffing on the
# bridge sees every frame it forwards.
seed_lan() {
	ip link show "$1" >/dev/null 2>&1 || ip link add "$1" type bridge
	ip link set "$1" up
	[ -z "${2:-}" ] || ip -4 -o addr show dev "$1" | grep -F " $2 " >/dev/null || ip addr add "$2" dev "$1"
}

# seed_host NAME BRIDGE ADDR/PREFIX [GATEWAY]: a host on BRIDGE: a network
# namespace whose eth0 is a veth (main end v-NAME), with a default route via
# GATEWAY when given.
seed_host() {
	local name=$1 br=$2 addr=$3 gw=${4:-}
	[ -e "/run/netns/$name" ] || ip netns add "$name"
	ip link show "v-$name" >/dev/null 2>&1 || ip link add "v-$name" type veth peer name eth0 netns "$name"
	ip link set "v-$name" master "$br" up
	ip -n "$name" link set lo up
	ip -n "$name" link set eth0 up
	ip -n "$name" -4 -o addr show dev eth0 | grep -F " $addr " >/dev/null || ip -n "$name" addr add "$addr" dev eth0
	[ -z "$gw" ] || ip -n "$name" route replace default via "$gw"
}

# seed_link NAME DEV BRIDGE ADDR/PREFIX: one more interface for host NAME, for
# a router on a second LAN: DEV (eth1 to eth9) in the host, on BRIDGE. Its main
# end is vN-NAME (DEV ethN). seed_host makes eth0.
seed_link() {
	local name=$1 dev=$2 br=$3 addr=$4 peer
	case $dev in
	eth[1-9]) ;;
	*)
		echo "seed_link: $dev must be eth1 to eth9" >&2
		return 1
		;;
	esac
	peer=v${dev#eth}-$name
	ip link show "$peer" >/dev/null 2>&1 || ip link add "$peer" type veth peer name "$dev" netns "$name"
	ip link set "$peer" master "$br" up
	ip -n "$name" link set "$dev" up
	ip -n "$name" -4 -o addr show dev "$dev" | grep -F " $addr " >/dev/null || ip -n "$name" addr add "$addr" dev "$dev"
}

# seed_daemon NAME HOST DIR COMMAND...: start COMMAND once per boot, in HOST's
# namespace ("-": the main one), in DIR, in a session of its own so it
# outlives setup.sh. Output is appended to /var/log/seed/NAME.log, and the pid
# is in /run/seed/NAME.pid. setsid and "ip netns exec" both exec without
# forking, so the pid is the daemon's own.
seed_daemon() {
	local name=$1 host=$2 dir=$3 pid
	shift 3
	mkdir -p /run/seed /var/log/seed
	pid=$(cat "/run/seed/$name.pid" 2>/dev/null) || pid=
	if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then return 0; fi
	if [ "$host" = - ]; then
		(cd "$dir" && exec setsid "$@" >>"/var/log/seed/$name.log" 2>&1 </dev/null) &
	else
		(cd "$dir" && exec setsid ip netns exec "$host" "$@" >>"/var/log/seed/$name.log" 2>&1 </dev/null) &
	fi
	echo $! >"/run/seed/$name.pid"
}

# seed_wait_tcp HOST PORT [ADDR]: wait up to 10 s until something in HOST's
# namespace ("-": the main one) listens on PORT (on ADDR, when given).
seed_wait_tcp() {
	local host=$1 port=$2 addr=${3:-} i
	for i in $(seq 100); do
		seed_in "$host" ss -Hltn | awk '{print $4}' | grep -x "${addr:-.*}:$port" >/dev/null && return 0
		sleep 0.1
	done
	echo "seed: nothing listens on port $port in ${host/#-/the main namespace}" >&2
	return 1
}

# seed_a2en mod|site|conf NAME...: a2enmod, a2ensite or a2enconf, quietly, for
# the NAMEs ("x" or "x.conf") not already enabled. Each is a Perl program that
# took 0.3 to 0.4 s even with nothing to do, and a web lab's setup ran eight of
# them at every boot (measured 2026-12-27). A module is enabled when its .load,
# and its .conf if it has one, are in mods-enabled; a site or a conf when its
# .conf is in sites-enabled or conf-enabled (each a link to an existing file).
seed_a2en() {
	local kind=$1 n d=/etc/apache2 missing=()
	shift
	for n in "$@"; do
		n=${n%.conf}
		case $kind in
		mod) [ -e "$d/mods-enabled/$n.load" ] && { [ ! -e "$d/mods-available/$n.conf" ] || [ -e "$d/mods-enabled/$n.conf" ]; } && continue ;;
		site) [ -e "$d/sites-enabled/$n.conf" ] && continue ;;
		conf) [ -e "$d/conf-enabled/$n.conf" ] && continue ;;
		*)
			echo "seed_a2en: mod, site or conf, not $kind" >&2
			return 2
			;;
		esac
		missing+=("$n")
	done
	[ ${#missing[@]} = 0 ] || "a2en$kind" -q "${missing[@]}" >/dev/null
}

# seed_a2dismod NAME...: a2dismod, quietly, for the modules that are enabled.
seed_a2dismod() {
	local n on=()
	for n in "$@"; do
		[ ! -e "/etc/apache2/mods-enabled/$n.load" ] || on+=("$n")
	done
	[ ${#on[@]} = 0 ] || a2dismod -q "${on[@]}" >/dev/null
}
