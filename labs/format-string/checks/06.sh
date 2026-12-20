#!/bin/bash
# Task 6: passes when both servers print a %x in their input as it is, not as a
# number. Sends each server a harmless input and reads what its log gains.
token='webseed%x%xcheck'
for n in 1 2; do
	log=/var/log/seed/fmt-server-$n.log
	before=$(stat -c %s "$log" 2>/dev/null || echo 0)
	printf '%s\n' "$token" | timeout 10 nc -N -w 5 "10.9.0.$((n + 4))" 9090 >/dev/null 2>&1
	new=
	for i in $(seq 50); do
		new=$(tail -c +"$((before + 1))" "$log" 2>/dev/null)
		case $new in *'Returned properly'* | *'ended:'*) break ;; esac
		sleep 0.1
	done
	if ! printf '%s\n' "$new" | grep -a -F -x "$token" >/dev/null; then
		echo "Server $n does not print a %x in its input as it is. What its log gained when this check sent it \"$token\":"
		printf '%s\n' "$new" | cut -c 1-120 | head -n 12
		exit 1
	fi
done
echo "Both servers print a %x in their input as it is."
exit 0
