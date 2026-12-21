#!/bin/bash
# Task 4: tests what /defense/getinfo.php does, with ordinary input only. The
# Check adds an employee, as root, with a made-up password and a made-up name
# that has a quote and a # in it (real names such as O'Neil have quotes). The
# page must show that employee's row for the right password, and no row for
# a wrong one. SEED's unsafe.php puts the name into its SQL, so the quote
# breaks its query. The employee is removed afterwards. The page's answers
# must all come within 4 s of the Check's start, so it ends within 5 s.
set -uo pipefail
ms() { local t=${EPOCHREALTIME/[.,]/}; echo $((t / 1000)); }
end=$(($(ms) + 4000))
db() { mariadb -u root -pdees sqllab_users -N -e "$1" 2>/dev/null; }
MARK='WebSeed check'
URL=http://www.seed-server.com/defense/getinfo.php
cleanup() { db "DELETE FROM credential WHERE birth = '$MARK'"; }
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
cleanup
hex=$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n')
read -r n1 n2 n3 < <(od -An -N12 -tu4 /dev/urandom)
first=$(tr 0-9a-f a-p <<<"${hex:0:5}")
second=$(tr 0-9a-f a-p <<<"${hex:5:5}")
name="${first^}'${second^}#${hex:10:4}"
pw=${hex:14:12}
eid=$((n1 % 900000000 + 100000000))
ssn=$((n2 % 900000000 + 100000000))
salary=$((n3 % 900000 + 100000))
hash=$(printf %s "$pw" | sha1sum | cut -c1-40)
if ! db "INSERT INTO credential (Name, EID, Salary, birth, SSN, PhoneNumber, Address, Email, NickName, Password)
	VALUES ('${name//\'/\'\'}', '$eid', $salary, '$MARK', '$ssn', '', '', '', '', '$hash')"; then
	echo "The Check could not add its test employee to the database (mysql -u root -pdees)."
	exit 1
fi
slow() {
	echo "$URL did not answer in time."
	echo "If you changed unsafe.php, look for a query or a loop that does not end."
	exit 1
}
# ask NAME PASSWORD: the page for that login, in $page; its HTTP status, in $code.
ask() {
	local left=$((end - $(ms)))
	((left >= 100)) || slow
	page=$(curl -s -m "$((left / 1000)).$(printf %03d $((left % 1000)))" -G --resolve www.seed-server.com:80:10.9.0.5 \
		--data-urlencode "username=$1" --data-urlencode "Password=$2" -w '\n%{http_code}' "$URL" 2>/dev/null)
	[ $? != 28 ] || slow
	code=${page##*$'\n'}
	page=${page%$'\n'*}
}
shows() { [[ $page == *"$eid"* && $page == *"$ssn"* ]]; }
ask "$name" "$pw"
if [ "$code" != 200 ]; then
	echo "$URL answered with HTTP status ${code:-none}, not 200."
	echo "If you changed unsafe.php, look for PHP errors: sudo tail /var/log/apache2/error.log"
	exit 1
fi
if ! shows; then
	ask alice seedalice
	if [[ $page == *"<b>10000</b>"* ]]; then
		echo "With the right password, the page finds Alice, but not an employee whose name has a quote in it (such as O'Neil)."
	else
		echo "With the right password, the page finds no employee, not even Alice (password seedalice)."
	fi
	exit 1
fi
ask "$name" "x$pw"
if shows; then
	echo "The page shows an employee's information for a wrong password too."
	exit 1
fi
exit 0
