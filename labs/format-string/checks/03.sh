#!/bin/bash
# Task 3.C: passes when a server's log shows the target variable's value after
# printf() as the value Task 3.C asks for, as 64 bits: 0x00000000aabbccdd. (The
# line may start with what printf() printed, so the match is not anchored.)
for n in 1 2; do
	log=/var/log/seed/fmt-server-$n.log
	if grep -a -i -E "The target variable's value \(after\): +0x00000000aabbccdd\$" "$log" >/dev/null 2>&1; then
		echo "Server $n's target variable has the value Task 3.C asks for (see $log)."
		exit 0
	fi
done
echo "No server's log shows the target variable with Task 3.C's value yet. The last values after printf():"
grep -a -o "value (after): .*" /var/log/seed/fmt-server-[12].log 2>/dev/null | tail -n 4 | cut -c 1-100
exit 1
