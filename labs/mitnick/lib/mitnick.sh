#!/bin/bash
# Sourced by the Checks (root). The record is written by rshd-wrap (see its header): one S line for
# each connection to a host's rsh port, with REAL = 1 when some network namespace held the client's
# end of the connection, and one E line when rshd finished.
SESSIONS=/var/lib/seed/mitnick/sessions
SETUP_MARK=/run/seed/mitnick-setup
TRUSTED=10.9.0.6

# mtime FILE: its modification time in seconds, with fractions.
mtime() { stat -c %.9Y -- "$1"; }

# ctime FILE: its status-change time. Users cannot set it (touch -d changes the mtime only), so a
# file placed by hand after a spoofed session still has a ctime outside that session.
ctime() { stat -c %.9Z -- "$1"; }

# after_setup T: T is later than this boot's setup.
after_setup() {
	[ -s "$SETUP_MARK" ] || return 1
	awk -v t="$1" -v s="$(cat "$SETUP_MARK")" 'BEGIN {exit !(t + 0 > s + 0)}'
}

# in_spoofed_session T: T falls inside a connection that claimed to be from the trusted server while
# nothing in the lab held that client's end, since this boot's setup. A session still running counts
# until it ends.
in_spoofed_session() {
	[ -r "$SESSIONS" ] && [ -s "$SETUP_MARK" ] || return 1
	local live id
	# Sessions that started and never ended, whose wrapper is still alive.
	live=$(awk '$1 == "S" {s[$2]} $1 == "E" {delete s[$2]} END {for (i in s) print i}' "$SESSIONS" | while read -r id; do
		[ -d "/proc/${id%%-*}" ] && printf "%s " "$id"
	done)
	awk -v t="$1" -v setup="$(cat "$SETUP_MARK")" -v trusted="$TRUSTED" -v live="$live" '
		BEGIN { n = split(live, a, " "); for (i = 1; i <= n; i++) open[a[i]] = 1; tol = 0.05 }
		$1 == "S" && $4 == trusted && $6 == 0 && $3 + 0 >= setup + 0 { start[$2] = $3 + 0 }
		$1 == "E" { end[$2] = $3 + 0 }
		END {
			for (id in start)
				if (t + 0 >= start[id] - tol && ((id in end) ? t + 0 <= end[id] + tol : (id in open)))
					found = 1
			exit !found
		}' "$SESSIONS"
}
