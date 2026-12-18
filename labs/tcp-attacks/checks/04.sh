#!/bin/bash
# Passes while a shell on the victim is connected to port 9090 on the attacker.
if ip netns exec victim ss -Htnp state established '( dst 10.9.0.1 and dport = :9090 )' | grep -E '"(bash|sh|dash|zsh)"' >/dev/null; then
	echo "A shell on the victim is connected to your port 9090."
	exit 0
fi
echo "No shell on the victim is connected to port 9090 on 10.9.0.1."
echo "Start nc -lnv 9090 first, then hijack the session."
exit 1
