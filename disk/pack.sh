#!/bin/bash
# pack.sh OUT IMAGE-ID: runs as root in the second build boot
# (kw.root=initramfs), where provision.sh's changes are on the data disk but
# not in use. Packs unkernel's Debian image plus those changes, without
# unkernel's own runtime layer (/kw/layer, which every boot puts on top), into
# OUT/seed.erofs, and lists the installed packages in OUT/packages.tsv.
set -euo pipefail
out=$1 id=$2
upper=/data/distros/debian/upper
distro=/run/kw-lower/kw/distro
mnt=/run/seed-pack

[ "$(cat /usr/lib/kw-distro)" = debian ] || { echo "pack: the running image is not unkernel's Debian" >&2; exit 1; }
[ -d "$upper/usr" ] || { echo "pack: no provisioned changes in $upper" >&2; exit 1; }
[ -f "$distro/usr/lib/kw-distro" ] || { echo "pack: unkernel's Debian image is not at $distro" >&2; exit 1; }
if grep -F "upperdir=$upper," /proc/mounts >/dev/null; then
	echo "pack: $upper is in use: boot with kw.root=initramfs" >&2
	exit 1
fi

# 1. The image's identity: unkernel keeps a distro's changes under its name.
mkdir -p "$upper/usr/lib"
printf 'seed\n' >"$upper/usr/lib/kw-distro"
printf '%s\n' "$id" >"$upper/usr/lib/kw-image"

# 2. Drop the build's run-time state, so the image's own versions show through.
for p in etc/apt/sources.list.d var/lib/apt/lists var/cache/apt var/log/apt var/log/dpkg.log \
	var/log/alternatives.log var/tmp etc/machine-id var/lib/dbus/machine-id etc/resolv.conf \
	etc/hostname var/lib/dhcp root/.bash_history root/.cache opt/build; do
	rm -rf "${upper:?}/$p"
done

# 3. A read-only view of Debian plus the changes, without unkernel's layer.
mkdir -p "$mnt" /data/pack-tmp
mount -t overlay overlay -o "lowerdir=$upper:$distro,redirect_dir=off,metacopy=off,xino=off" "$mnt"
# mkfs.erofs's temporary files go to the data disk, not to the RAM of /tmp.
mount --bind /data/pack-tmp /tmp
trap 'umount /tmp; umount "$mnt"' EXIT
[ -x "$mnt/usr/bin/mkfs.erofs" ] || { echo "pack: mkfs.erofs is not installed (packages.txt needs erofs-utils)" >&2; exit 1; }

# 4. Pack, with mkfs.erofs and its libraries from the view, run through the
#    view's dynamic loader: the running root is plain Debian.
in_view() {
	"$mnt/usr/lib/aarch64-linux-gnu/ld-linux-aarch64.so.1" --library-path "$mnt/usr/lib/aarch64-linux-gnu" "$mnt$1" "${@:2}"
}
opts=(-zzstd,level=15 -C131072 -Efragments -L kwroot)
if { in_view /usr/bin/mkfs.erofs --help 2>&1 || true; } | grep -- '--workers' >/dev/null; then
	opts+=("--workers=$(nproc)")
fi
rm -f /data/seed.erofs
in_view /usr/bin/mkfs.erofs "${opts[@]}" /data/seed.erofs "$mnt"
in_view /usr/bin/fsck.erofs /data/seed.erofs
cp /data/seed.erofs "$out/seed.erofs.tmp"
mv "$out/seed.erofs.tmp" "$out/seed.erofs"
rm -f /data/seed.erofs

# 5. What is installed, for provenance.
dpkg-query --admindir="$mnt/var/lib/dpkg" -W -f '${Package}\t${Version}\n' >"$out/packages.tsv"
sync
echo "pack: done ($(du -h "$out/seed.erofs" | cut -f1))"
