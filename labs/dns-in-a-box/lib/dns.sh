#!/bin/bash
# Shared by the Checks of DNS in a Box: sourced as root. Every Check asks the servers with dig from the VM,
# as the handout does, and never reads the students' files (they are the answers).
# The functions that follow the delegation chain take the names (NAME, TLD, DOM) as arguments; each
# checks/0N.sh passes the lab's fixed names.
A_ROOT=10.9.0.30
A_TLD=10.9.0.60
A_DOM=10.9.0.65
A_LOCAL=10.9.0.53

fail() {
	printf '%s\n' "$@"
	exit 1
}

# The four servers run where SEED puts them: each address is on its own host, nothing in the VM has
# one, and something listens on port 53 there. So an answer from an address is that host's.
verify_hosts() {
	local pair h a
	for pair in root-server:$A_ROOT edu-server:$A_TLD example-edu:$A_DOM local-dns:$A_LOCAL; do
		h=${pair%%:*}
		a=${pair#*:}
		[ -e "/run/netns/$h" ] || fail "The host $h is missing." "In the seed@VM tab, run: sudo bash /opt/seed/lab/setup.sh"
		ip -n "$h" -4 -o addr show | awk -v a="$a/24" '$4 == a { f = 1 } END { exit !f }' || fail "The host $h does not have the address $a."
		ip -4 -o addr show | awk -v a="$a/" 'index($4, a) == 1 { f = 1 } END { exit !f }' && fail "The address $a is on the VM, not on $h."
		ip netns exec "$h" ss -Hlun | awk -v a="$a:53" '$4 == a { f = 1 } END { exit !f }' || fail "Nothing answers DNS queries at $a ($h)."
	done
	return 0
}

# ask SERVER NAME [dig options]: sets OUT (dig's text), STATUS and FLAGS of the reply.
ask() {
	local server=$1 name=$2
	shift 2
	OUT=$(dig "@$server" "$name" A +time=3 +tries=1 +noall +comments +answer +authority +additional "$@" 2>&1) || true
	STATUS=$(sed -n 's/.*status: \([A-Z]*\).*/\1/p' <<<"$OUT" | head -n 1)
	FLAGS=$(sed -n 's/^;; flags: \([a-z ]*\);.*/\1/p' <<<"$OUT" | head -n 1)
}
has_flag() { [[ " $FLAGS " == *" $1 "* ]]; }

# rrs SECTION: "owner type first-rdata-field" (lower case) for each record of that section of OUT.
rrs() {
	awk -v want=";; $1 SECTION:" '
		/^;; [A-Z]+ SECTION:/ { s = ($0 == want); next }
		/^;/ || NF < 5 { next }
		s { print tolower($1), $4, tolower($5) }' <<<"$OUT"
}

# authoritative SERVER NAME LABEL: SERVER answers NAME with an address, as the zone's own server (aa).
# Sets ANSWERS (the sorted addresses).
authoritative() {
	ask "$1" "$2" +norec
	[ -n "$STATUS" ] || fail "$3 ($1) does not answer."
	[ "$STATUS" = NOERROR ] || fail "$3 ($1) answers $2 with $STATUS."
	has_flag aa || fail "$3 ($1) does not answer $2 as the server of its zone (no aa flag)."
	ANSWERS=$(rrs ANSWER | awk -v n="$2." '$1 == n && $2 == "A" { print $3 }' | sort)
	[ -n "$ANSWERS" ] || fail "$3 ($1) has no address for $2."
}

# refers SERVER NAME ZONE ADDR LABEL: SERVER does not answer NAME itself but delegates ZONE: name servers
# for ZONE in the Authority section and an address ADDR for one of them (the glue) in the Additional section.
# Sets NS (the name servers).
refers() {
	local n ok=
	ask "$1" "$2" +norec
	[ -n "$STATUS" ] || fail "$5 ($1) does not answer."
	[ "$STATUS" = NOERROR ] || fail "$5 ($1) answers $2 with $STATUS, not a delegation."
	[ -z "$(rrs ANSWER)" ] || fail "$5 ($1) answers $2 itself, not a delegation."
	NS=$(rrs AUTHORITY | awk -v z="$3." '$1 == z && $2 == "NS" { print $3 }' | sort)
	[ -n "$NS" ] || fail "$5 ($1) has no name server for $3 in its reply for $2."
	for n in $NS; do
		rrs ADDITIONAL | awk -v n="$n" -v a="$4" '$1 == n && $2 == "A" && $3 == a { f = 1 } END { exit !f }' && ok=1
	done
	[ -n "$ok" ] || fail "$5 ($1) gives no address, $4, for a name server of $3."
}

# The delegation chain: the root server delegates TLD, the TLD server delegates DOM, and DOM's server answers.
# Sets NS_TLD (the root's name servers for TLD) and ANSWERS.
# check_chain NAME TLD DOM
check_chain() {
	local NAME=$1 TLD=$2 DOM=$3
	refers $A_ROOT "$NAME" "$TLD" $A_TLD "The root server"
	NS_TLD=$NS
	refers $A_TLD "$NAME" "$DOM" $A_DOM "The $TLD server"
	authoritative $A_DOM "$NAME" "The $DOM server"
}

# dump_cache: local-dns's cache, as DUMP. The dump file is the one in the server's own configuration
# (dump-file, in directory; BIND's default if it names none), read inside the host. The file is left as it
# is: a dump is fresh when its modification time has changed and it ends with "; Dump complete".
dump_cache() {
	local conf dir f i before after
	conf=$(timeout 10 ip netns exec local-dns named-checkconf -p /etc/bind/named.conf 2>/dev/null) || conf=
	dir=$(sed -n 's/^[[:space:]]*directory "\(.*\)";.*/\1/p' <<<"$conf" | head -n 1)
	f=$(sed -n 's/^[[:space:]]*dump-file "\(.*\)";.*/\1/p' <<<"$conf" | head -n 1)
	[ -n "$f" ] || f=named_dump.db
	case $f in /*) ;; *) f=${dir:-/var/cache/bind}/$f ;; esac
	before=$(timeout 5 ip netns exec local-dns stat -c %y -- "$f" 2>/dev/null) || before=none
	timeout 10 ip netns exec local-dns rndc dumpdb -cache >/dev/null 2>&1 || fail "rndc dumpdb -cache did not work on local-dns."
	for i in $(seq 50); do
		after=$(timeout 5 ip netns exec local-dns stat -c %y -- "$f" 2>/dev/null) || after=none
		DUMP=$(timeout 5 ip netns exec local-dns cat -- "$f" 2>/dev/null) || DUMP=
		[ "$after" != "$before" ] && grep -qx '; Dump complete' <<<"$DUMP" && break
		sleep 0.2
	done
	[ "$after" != "$before" ] && grep -qx '; Dump complete' <<<"$DUMP" || fail "The cache dump on local-dns did not finish."
	DUMP=$(awk '/^; Start view _bind/ { exit } { print }' <<<"$DUMP")
}

# cache_rrs NAME TYPE [skip]: the rdata of the records of that name and type in the dump on stdin, except those the
# server marked with the trust label "skip" (the dump puts a "; label" line before each rrset: "authanswer" is
# data from the answer section of an authoritative server, "glue" and "authauthority" are from a referral).
cache_rrs() {
	awk -v want="$1" -v type="$2" -v skip="${3:-}" '
		/^; [a-z]+$/ { mark = substr($0, 3); next }
		/^;/ || /^\$/ || NF < 3 { next }
		/^[^ \t]/ { name = tolower($1) }
		{ if (name == want && $(NF - 1) == type && mark != skip) print tolower($NF) }'
}

# The local DNS server resolves NAME for a client, by recursion from the root: the answer is the zone server's
# (ANSWERS, set by check_chain or authoritative), came with recursion available and without aa (so local-dns is
# not authoritative for it), and the server's cache, emptied first, holds the delegations it followed: the
# root's name servers for TLD (as a referral, not as the answer of the TLD's own server, which a server whose
# hints name the TLD server would have) and the TLD server's for DOM. A server that serves the zone itself, or
# forwards the query to the zone's server, or starts at the TLD server, does not pass: the first answers with aa,
# the others have no delegation from the root in their cache.
# check_resolver NAME TLD DOM (after check_chain, which sets ANSWERS and NS_TLD)
check_resolver() {
	local NAME=$1 TLD=$2 DOM=$3
	local ns n ok= cached
	timeout 10 ip netns exec local-dns rndc flush >/dev/null 2>&1 || fail "rndc flush did not work on local-dns."
	ask $A_LOCAL "$NAME"
	[ -n "$STATUS" ] || fail "The local DNS server ($A_LOCAL) does not answer."
	[ "$STATUS" = NOERROR ] || fail "The local DNS server ($A_LOCAL) answers $NAME with $STATUS."
	has_flag ra || fail "The local DNS server ($A_LOCAL) does not offer recursion."
	! has_flag aa || fail "The local DNS server ($A_LOCAL) answers $NAME as the server of its zone. It should resolve it, starting from the root."
	[ "$(rrs ANSWER | awk -v n="$NAME." '$1 == n && $2 == "A" { print $3 }' | sort)" = "$ANSWERS" ] ||
		fail "The local DNS server ($A_LOCAL) does not give the address that $DOM's server gives for $NAME."
	dump_cache
	cached=$(cache_rrs "$TLD." NS authanswer <<<"$DUMP")
	for n in $cached; do
		for ns in $NS_TLD; do [ "$n" = "$ns" ] && ok=1; done
	done
	[ -n "$ok" ] || fail "The local DNS server's cache has no delegation of $TLD from the root server: it did not start from the root."
	[ -n "$(cache_rrs "$DOM." NS <<<"$DUMP")" ] || fail "The local DNS server's cache has no delegation of $DOM from the $TLD server."
}

# check_vm_resolver NAME DOM: a plain dig of NAME in the VM (no @) is answered by the local DNS server with the
# address in ANSWERS (set by check_chain). dig reads /etc/resolv.conf, and its SERVER line says which server answered.
check_vm_resolver() {
	local NAME=$1 DOM=$2 server
	OUT=$(dig "$NAME" A +time=3 +tries=1 +noall +comments +answer +stats 2>&1) || true
	STATUS=$(sed -n 's/.*status: \([A-Z]*\).*/\1/p' <<<"$OUT" | head -n 1)
	FLAGS=$(sed -n 's/^;; flags: \([a-z ]*\);.*/\1/p' <<<"$OUT" | head -n 1)
	server=$(sed -n 's/^;; SERVER: \([0-9.]*\)#.*/\1/p' <<<"$OUT" | head -n 1)
	[ "$server" = $A_LOCAL ] || fail "A plain dig of $NAME in the VM was answered by ${server:-nobody}, not by the local DNS server ($A_LOCAL)." "Look at the first nameserver line of /etc/resolv.conf."
	[ "$STATUS" = NOERROR ] && has_flag ra && ! has_flag aa || fail "The local DNS server's reply to the VM's own query for $NAME is not a resolved answer ($STATUS)."
	[ "$(rrs ANSWER | awk -v n="$NAME." '$1 == n && $2 == "A" { print $3 }' | sort)" = "$ANSWERS" ] || fail "The VM's answer for $NAME is not the address $DOM's server gives."
	echo "dig $NAME in the VM was answered by $server."
}
