#!/bin/bash
# Warms Elgg after setup.sh, which starts this (seed_daemon elgg-warm) and goes
# on: the pages the Checks' victims visit, the files those pages name, and the
# profile editor's script. Elgg builds each file the first time it is asked
# for (ckeditor.js took 4 s); the whole warm-up took 16 s of a first setup's
# 24 s (measured 2026-12-26). While it runs, a Check waits for it (xss.py).
# Best effort: a slow page is left for later.
U=http://www.seed-server.com
for page in / /login /profile/alice; do
	curl -s -o /dev/null --max-time 30 "$U$page" || true
done
html=$(curl -s --max-time 30 "$U/profile/samy") || html=
if [[ $html =~ $U/cache/([0-9]+)/default/ ]]; then
	c=$U/cache/${BASH_REMATCH[1]}/default
	files=$(grep -o "$U/cache/[^\"']*" <<<"$html" | sort -u) || files=
	# shellcheck disable=SC2086 # one URL per word
	curl -s --max-time 60 $files "$c/elgg-ckeditor.js" "$c/ckeditor/ckeditor.js" "$c/ckeditor/config.js" \
		"$c/ckeditor/styles.js" "$c/ckeditor/lang/en.js" "$c/ckeditor/skins/moono-lisa/editor.css" >/dev/null || true
fi
