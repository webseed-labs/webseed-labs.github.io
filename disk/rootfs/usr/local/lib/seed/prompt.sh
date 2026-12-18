# /usr/local/lib/seed/prompt.sh: SEED's prompt, user@host:dir$ . The host is VM
# in the main namespace and the namespace's name in a lab host (a telnet login
# into victim shows seed@victim:~$), so a sniffer can wait for "$ " (for root,
# "# "). provision.sh has /etc/profile.d/kw-prompt.sh, unkernel's prompt,
# source this in place of its own.
_seed_host=$(ip netns identify $$ 2>/dev/null) || _seed_host=
PS1='\u@'"${_seed_host:-VM}"':\w\$ '
unset _seed_host
