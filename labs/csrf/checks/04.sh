#!/bin/bash
# Task 4: with curl, as Alice (logged in through Elgg's login form), the Check
# sends her Edit Profile form three times, with the form's own action and
# hidden fields and a new made-up display name each time: first with the
# form's secret token and timestamp (__elgg_token and __elgg_ts, from her own
# edit page), then with a made-up token instead of hers, then without either.
# Passes if her name is the first one afterwards: Elgg took the edit with her
# tokens (the site still works) and turned down the other two (its
# countermeasure is on, and checks the token). Her display name is put back
# at the end. It takes about 3 s (spec 10's typical Check: 5 s). The limits
# only stop a page that hangs, so they leave a slow machine room: Elgg's
# answers must all come within 11 s of the Check's start, and the database's
# within 12 s, so it ends within 12 s (the page stops a Check at 30 s).
set -uo pipefail
ms() { local t=${EPOCHREALTIME/[.,]/}; echo $((t / 1000)); }
end=$(($(ms) + 11000))
U=http://www.seed-server.com
AS_ALICE="SET @alice = (SELECT entity_guid FROM elgg_metadata WHERE name = 'username' AND value = 'alice' LIMIT 1);"
NAME="FROM elgg_metadata WHERE entity_guid = @alice AND name = 'name'"
# db SQL: as root, with @alice set; each call within 2 s, and none after 1 s past Elgg's limit.
db() {
	local left=$((end + 1000 - $(ms)))
	((left <= 2000)) || left=2000
	((left >= 50)) || return 1
	timeout "$((left / 1000)).$(printf %03d $((left % 1000)))" mariadb -u root -pdees elgg_seed -N -B -e "$AS_ALICE $1" 2>/dev/null
}
dir=$(mktemp -d)
jar=$dir/cookies
# Alice's display name now, to put back (in hex, so any text survives).
db "SELECT HEX(value) $NAME" >"$dir/name" &
saver=$!
before=
saved() {
	wait "$saver" 2>/dev/null
	before=$(cat "$dir/name" 2>/dev/null)
	[[ $before =~ ^[0-9A-F]+$ ]]
}
PUT_BACK="UPDATE elgg_metadata SET value = UNHEX('%s') WHERE entity_guid = @alice AND name = 'name';"
restored=
restore() {
	[ -n "$restored" ] || ! saved || db "$(printf "$PUT_BACK" "$before")"
	rm -rf "$dir"
}
trap restore EXIT
trap 'exit 1' HUP INT TERM
broken() {
	echo "$1"
	echo "If you changed Elgg's files, look for PHP errors: sudo tail /var/log/apache2/error.log"
	exit 1
}
# get URL [CURL ARGS...]: the page, as Alice's browser, in $page; its HTTP status in $code.
get() {
	local url=$1 left=$((end - $(ms)))
	shift
	((left >= 100)) || broken "Elgg did not answer the Check in time."
	page=$(curl -s -m "$((left / 1000)).$(printf %03d $((left % 1000)))" -b "$jar" -c "$jar" -w '\n%{http_code}' "$@" "$url" 2>/dev/null)
	[ $? != 28 ] || broken "Elgg did not answer the Check in time."
	code=${page##*$'\n'}
	page=${page%$'\n'*}
}
# hidden HTML: its hidden fields, as NAME=VALUE lines.
hidden() {
	grep -o '<input[^>]*type="hidden"[^>]*>' <<<"$1" | while read -r tag; do
		[[ $tag =~ name=\"([^\"]*)\" ]] || continue
		local n=${BASH_REMATCH[1]} v=
		[[ $tag =~ value=\"([^\"]*)\" ]] && v=${BASH_REMATCH[1]}
		printf '%s=%s\n' "$n" "$v"
	done
}
TOKENS='^__elgg_(token|ts)='

get "$U/login"
login=$(hidden "$page" | grep -E "$TOKENS" | sort -u | paste -sd'&')
[ -n "$login" ] || broken "$U/login is not Elgg's login page (HTTP status $code)."
get "$U/action/login" --data "$login&username=alice&password=seedalice"
get "$U/profile/alice/edit"
[[ $page == *'/action/logout'* ]] || broken "Elgg did not log Alice in through its login form (password seedalice), which sends the form's tokens, so the Check cannot test her profile.
Elgg must still take requests that carry the right tokens."
# Her Edit Profile form: the page's POST form that holds Elgg's secret token.
form=$(awk 'BEGIN { RS = "</form>" } /<form[^>]*method="post"/ && /name="__elgg_token"/ { sub(/.*<form/, "<form"); print; exit }' <<<"$page")
action=
[[ $form =~ \<form[^\>]*action=\"([^\"]*)\" ]] && action=${BASH_REMATCH[1]}
fields=$(hidden "$form")
mapfile -t tokens < <(grep -E "$TOKENS" <<<"$fields")
mapfile -t others < <(grep -vE "$TOKENS" <<<"$fields")
[ -n "$action" ] && [ ${#tokens[@]} = 2 ] || broken "Alice's Edit Profile page, $U/profile/alice/edit, has no form with Elgg's secret token."
# save NAME [FIELD...]: her form, with display name NAME and these hidden fields.
save() {
	local args=(--data-urlencode "name=$1") f
	shift
	for f in "$@"; do args+=(--data-urlencode "$f"); done
	get "$action" "${args[@]}"
}
# Her tokens, with a made-up __elgg_token as long as hers.
wrong=()
for f in "${tokens[@]}"; do
	if [[ $f == __elgg_token=* ]]; then
		f=${f%%=*}=$(od -An -N96 -tx1 /dev/urandom | tr -d ' \n' | head -c $((${#f} - 13)))
	fi
	wrong+=("$f")
done
mark=$(od -An -N12 -tx1 /dev/urandom | tr -d ' \n')
with="With ${mark:0:8}"
made_up="Made-up token ${mark:8:8}"
without="Without ${mark:16:8}"
save "$with" "${tokens[@]}" "${others[@]}"
save "$made_up" "${wrong[@]}" "${others[@]}"
save "$without" "${others[@]}"
if ! saved; then
	echo "The Check could not read Alice's profile from Elgg's database (mysql -u root -pdees elgg_seed). Run the Check again."
	exit 1
fi
# Her name now, and her own name back, in one call.
now=$(db "SELECT HEX(value) $NAME; $(printf "$PUT_BACK" "$before")") && restored=1
hex() { printf %s "$1" | od -An -tx1 | tr -d ' \n' | tr a-f A-F; }
case $now in
"$(hex "$with")") exit 0 ;;
"$(hex "$made_up")")
	echo "Elgg accepted a change to Alice's profile sent with a made-up __elgg_token (and her own __elgg_ts), so its countermeasure does not check the secret token."
	echo "PHP uses a changed file within two seconds: if you have just changed one, run the Check again."
	;;
"$(hex "$without")")
	echo "Elgg accepted a change to Alice's profile sent without the secret token and timestamp (__elgg_token and __elgg_ts), so its countermeasure is still off."
	echo "PHP uses a changed file within two seconds: if you have just changed one, run the Check again."
	;;
"$before")
	echo "Elgg turned down a change to Alice's profile sent with her own valid __elgg_token and __elgg_ts too, so the site no longer works for her."
	echo "Turn the countermeasure on so that Elgg still takes requests that carry the right tokens."
	;;
"")
	echo "The Check could not read Alice's profile from Elgg's database (mysql -u root -pdees elgg_seed). Run the Check again."
	;;
*)
	echo "Alice's display name changed while the Check ran, but not to what the Check sent."
	echo "Run the Check again, and do not use Elgg while it runs."
	;;
esac
exit 1
