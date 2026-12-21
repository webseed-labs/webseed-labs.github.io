#!/bin/bash
# images.sh IMAGES-JSON: run by provision.sh (the first build boot, as root,
# with a network). SEED keeps some lab data only inside its Docker images.
# For each entry of IMAGES-JSON, this fetches one layer of the image from
# Docker Hub by its digest, with no Docker, checks its sha256, unpacks only the
# entry's paths into / and applies the entry's patch (a file next to
# IMAGES-JSON, applied with patch -p1 in /).
set -euo pipefail
list=$1
dir=$(dirname "$list")

# One tab-separated line per entry: repository, layer digest, patch (or "-"), paths.
lines=$(python3 -c '
import json, sys
for e in json.load(open(sys.argv[1])):
    print("\t".join([e["image"].rsplit(":", 1)[0], e["layer"], e.get("patch") or "-", *e["paths"]]))
' "$list")
mapfile -t entries <<<"$lines"

dl=$(mktemp -d)
trap 'rm -rf "$dl"' EXIT
for entry in "${entries[@]}"; do
	IFS=$'\t' read -r -a f <<<"$entry"
	repo=${f[0]} layer=${f[1]} patch=${f[2]} paths=("${f[@]:3}")
	echo "images: $repo $layer"
	token=$(curl -fsSL --retry 5 "https://auth.docker.io/token?service=registry.docker.io&scope=repository:$repo:pull" |
		python3 -c 'import json, sys; print(json.load(sys.stdin)["token"])')
	# The registry answers with a redirect to its storage; curl sends the token
	# only to the registry itself.
	curl -fsSL --retry 5 -H "Authorization: Bearer $token" -o "$dl/layer.tgz" \
		"https://registry-1.docker.io/v2/$repo/blobs/$layer"
	echo "${layer#sha256:}  $dl/layer.tgz" | sha256sum -c --quiet - || {
		echo "images: the layer $layer of $repo does not match its sha256" >&2
		exit 1
	}
	# The layer replaces each path (an opaque directory, ".wh..wh..opq"):
	# remove what is there, and skip the layer's whiteout files.
	for p in "${paths[@]}"; do
		case $p in /* | *..* | "") echo "images: bad path '$p'" >&2; exit 1 ;; esac
		rm -rf "/${p:?}"
	done
	tar -xzf "$dl/layer.tgz" -C / --exclude='.wh.*' "${paths[@]}"
	if [ "$patch" != - ]; then
		# Exits non-zero if any hunk does not apply.
		patch -p1 -d / --batch --forward --fuzz=0 --no-backup-if-mismatch <"$dir/$patch"
	fi
	rm -f "$dl/layer.tgz"
done
