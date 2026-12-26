#!/bin/bash
# pack.sh OUT IMAGE-ID: runs as root in the second build boot
# (kw.root=initramfs), where provision.sh's changes are on the data disk but
# not in use, with disk/ mounted read-only at /opt/build. Packs unkernel's
# Debian image plus those changes plus WebSeed's helpers (disk/rootfs), without
# unkernel's own runtime layer (/kw/layer, which every boot puts on top), into
# OUT/seed.erofs, and lists the installed packages in OUT/packages.tsv.
set -euo pipefail
out=$1 id=$2
upper=/data/distros/debian/upper
helpers=/data/rootfs-layer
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

# 3. WebSeed's helpers, as a layer of their own over the changes, so a change
#    to them reruns only this boot and not provision.sh. Programs in
#    /usr/local/bin are 0755, other files 0644, all owned by root. A directory
#    that Debian or provision.sh already has keeps its owner, mode and time,
#    since a layer's directory hides the attributes of the ones below it.
rm -rf "$helpers"
(cd /opt/build/rootfs && find . -type f) | while IFS= read -r f; do
	case $f in
	./usr/local/bin/*) mode=0755 ;;
	*) mode=0644 ;;
	esac
	install -D -o root -g root -m "$mode" "/opt/build/rootfs/$f" "$helpers/${f#./}"
done

# 3b. What no lab uses leaves the image, as whiteouts in the helpers' layer
#     (a character device 0/0 hides the file below it; nothing below changes),
#     about 70 of 445 MB: apt's package lists (the guest has no network to
#     install from); GCC's link-time optimiser and its dump tool (-flto); the
#     sanitizers' libraries (-fsanitize); the static OpenSSL and systemd
#     libraries (the labs link OpenSSL dynamically; -static needs only libc and
#     libgcc, which stay); and MariaDB's maintenance tools, with their mysql*
#     names. gcc's linker plugin (liblto_plugin.so) and lto-wrapper stay: gcc
#     uses them for every link.
drops=(
	'var/lib/apt/lists/*_*'
	usr/libexec/gcc/aarch64-linux-gnu/14/lto1
	usr/bin/aarch64-linux-gnu-lto-dump-14 usr/bin/lto-dump-14 usr/bin/lto-dump
	'usr/lib/aarch64-linux-gnu/lib'{asan,hwasan,lsan,tsan,ubsan}'.so*'
	'usr/lib/gcc/aarch64-linux-gnu/14/lib'{asan,hwasan,lsan,tsan,ubsan}'*'
	usr/lib/gcc/aarch64-linux-gnu/14/libsanitizer.spec
	usr/lib/aarch64-linux-gnu/{libcrypto,libssl,libsystemd}.a
	usr/bin/{aria_chk,aria_dump_log,aria_ftdump,aria_pack,aria_read_log}
	usr/bin/{myisamchk,myisam_ftdump,myisamlog,myisampack}
	usr/bin/{mariadb-binlog,mariadb-slap,mariadb-plugin,innochecksum}
	usr/bin/{mysqlbinlog,mysqlslap,mysql_plugin}
)
dropped=0
shopt -s nullglob
for layer in "$upper" "$distro"; do
	for pattern in "${drops[@]}"; do
		# shellcheck disable=SC2086 # the pattern is globbed in the layer
		for p in "$layer"/$pattern; do
			[ -e "$p" ] || [ -L "$p" ] || continue
			f=${p#"$layer"/}
			[ ! -e "$helpers/$f" ] || continue
			mkdir -p "$helpers/$(dirname "$f")"
			mknod "$helpers/$f" c 0 0
			dropped=$((dropped + 1))
		done
	done
done
shopt -u nullglob
[ "$dropped" -gt 0 ] || { echo "pack: nothing to drop: are the paths in step 3b right?" >&2; exit 1; }
echo "pack: dropped $dropped files"

(cd "$helpers" && find . -mindepth 1 -type d) | while IFS= read -r d; do
	if [ -e "$upper/$d" ] || [ -L "$upper/$d" ]; then
		below=$upper/$d
	else
		below=$distro/$d
	fi
	if [ -d "$below" ] && [ ! -L "$below" ]; then
		chown --reference="$below" "$helpers/$d"
		chmod --reference="$below" "$helpers/$d"
		touch --reference="$below" "$helpers/$d"
	else
		chown root:root "$helpers/$d"
		chmod 0755 "$helpers/$d"
	fi
done

# 3c. A Firefox profile that Firefox has run in for a minute, which
#     seed-browser copies to a lab's new profile: its start caches (written
#     about 30 s into a run) take Firefox's first start in a lab from 27.8 to
#     13.6 s (measured 2026-12-27). Made in a writable view of the image as it
#     will be (chroot), by seed-browser itself, headless, with WebSeed's
#     preferences; kept without its locks, its open databases' journals (which
#     a clean stop leaves empty) and what one run leaves (session, crashes),
#     owned by root as the other helpers are.
bake=/run/seed-bake
made=$helpers/usr/local/lib/seed/firefox/profile
rm -rf /data/bake-upper /data/bake-work
mkdir -p /data/bake-upper /data/bake-work "$bake"
mount -t overlay overlay -o "lowerdir=$helpers:$upper:$distro,upperdir=/data/bake-upper,workdir=/data/bake-work,redirect_dir=off,metacopy=off,xino=off" "$bake"
unbake() {
	local m
	for m in run tmp dev/shm dev/pts dev sys proc; do
		! mountpoint -q "$bake/$m" || umount "$bake/$m"
	done
	! mountpoint -q "$bake" || umount "$bake"
}
trap unbake EXIT
for m in proc sys dev dev/pts; do mount --bind "/$m" "$bake/$m"; done
for m in dev/shm tmp run; do mount -t tmpfs tmpfs "$bake/$m"; done
ip link set lo up 2>/dev/null || true
chroot "$bake" /bin/bash -euc '
	seed-browser start --headless
	seed-browser wait 300
	sleep 60
	seed-browser stop
'
unbake
trap - EXIT
p=/data/bake-upper/home/seed/.mozilla/webseed
if [ ! -s "$p/startupCache/scriptCache.bin" ] || ! grep -F extensions.lastAppBuildId "$p/prefs.js" >/dev/null; then
	echo "pack: Firefox's run left no start caches in its profile" >&2
	exit 1
fi
rm -rf "$made"
cp -R "$p" "$made"
rm -rf "${made:?}"/{lock,.parentlock,WebDriverBiDiServer.json,user.js,chrome,sessionstore-backups,sessionstore.jsonlz4,crashes,minidumps}
find "$made" \( -name '*-wal' -o -name '*-shm' -o -name '*-journal' \) -delete
chown -R root:root "$made"
find "$made" -type d -exec chmod 0755 {} +
find "$made" -type f -exec chmod 0644 {} +
rm -rf /data/bake-upper /data/bake-work
echo "pack: Firefox's profile: $(du -sh "$made" | cut -f1)"

# 4. A read-only view of Debian plus the changes plus the helpers, without
#    unkernel's layer.
mkdir -p "$mnt" /data/pack-tmp
mount -t overlay overlay -o "lowerdir=$helpers:$upper:$distro,redirect_dir=off,metacopy=off,xino=off" "$mnt"
# mkfs.erofs's temporary files go to the data disk, not to the RAM of /tmp.
mount --bind /data/pack-tmp /tmp
trap 'umount /tmp; umount "$mnt"' EXIT
[ -x "$mnt/usr/bin/mkfs.erofs" ] || { echo "pack: mkfs.erofs is not installed (packages.txt needs erofs-utils)" >&2; exit 1; }

# 5. Pack, with mkfs.erofs and its libraries from the view, run through the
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

# 6. What is installed, for provenance.
dpkg-query --admindir="$mnt/var/lib/dpkg" -W -f '${Package}\t${Version}\n' >"$out/packages.tsv"
sync
echo "pack: done ($(du -h "$out/seed.erofs" | cut -f1))"
