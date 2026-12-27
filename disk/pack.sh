#!/bin/bash
# pack.sh OUT IMAGE-ID [trace]: runs as root in the second build boot
# (kw.root=initramfs), where provision.sh's changes are on the data disk but
# not in use, with disk/ mounted read-only at /opt/build and the sources of
# disk/sources.json at /opt/sources. Packs unkernel's Debian image plus those
# changes plus WebSeed's helpers (disk/rootfs), without unkernel's own runtime
# layer (/kw/layer, which every boot puts on top), into OUT/seed.erofs, laid
# out in disk/order's order, with OUT/layout.json saying where its parts end
# (step 5), and lists the installed packages in OUT/packages.tsv. With trace,
# packs the same files into OUT/trace.erofs instead, uncompressed and with no
# inline data, for disk/trace.ts to map a boot's reads to files.
set -euo pipefail
out=$1 id=$2 mode=${3:-pack}
case $mode in pack | trace) ;; *) echo "pack: unknown mode $mode" >&2; exit 1 ;; esac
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

# 2. Drop the build's run-time state, so the image's own versions show through,
#    and the mount points of boot 1's shares (disk/build.ts).
for p in etc/apt/sources.list.d var/lib/apt/lists var/cache/apt var/log/apt var/log/dpkg.log \
	var/log/alternatives.log var/tmp etc/machine-id var/lib/dbus/machine-id etc/resolv.conf \
	etc/hostname var/lib/dhcp root/.bash_history root/.cache opt/build opt/sources; do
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

# 3c. A writable view of the image as it will be, to run its programs in
#     (chroot), on a layer of its own that is thrown away after.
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

# 3d. mkfs.erofs, fsck.erofs and dump.erofs with unkernel's layout options
#     (disk/erofs-utils.sh), built with the image's gcc and kept on the data
#     disk while their inputs are the same.
tools=/data/erofs-tools
for f in /opt/sources/erofs-utils-1.9.4.tar.gz /opt/sources/zstd-1.5.7.tar.gz; do
	[ -f "$f" ] || { echo "pack: $f is missing (disk/build.ts fetches disk/sources.json)" >&2; exit 1; }
done
want=$(cat /opt/build/erofs-utils.sh /opt/build/erofs-utils.patch /opt/sources/* | sha256sum | cut -d' ' -f1)
if [ "$(cat "$tools/stamp" 2>/dev/null)" != "$want" ]; then
	rm -rf "$tools" "$bake/tmp/erofs-utils"
	mkdir -p "$bake/tmp/erofs-utils"
	cp /opt/build/erofs-utils.sh /opt/build/erofs-utils.patch /opt/sources/* "$bake/tmp/erofs-utils/"
	chroot "$bake" /bin/bash /tmp/erofs-utils/erofs-utils.sh /tmp/erofs-utils /tmp/erofs-utils/out
	mkdir -p "$tools.tmp"
	cp "$bake"/tmp/erofs-utils/out/{mkfs,fsck,dump}.erofs "$tools.tmp/"
	printf '%s\n' "$want" >"$tools.tmp/stamp"
	rm -rf "$bake/tmp/erofs-utils"
	mv "$tools.tmp" "$tools"
fi
echo "pack: $("$tools/mkfs.erofs" --version | head -n 1)"

# 3e. A Firefox profile that Firefox has run in for a minute, which
#     seed-browser copies to a lab's new profile: its start caches (written
#     about 30 s into a run) take Firefox's first start in a lab from 27.8 to
#     13.6 s (measured 2026-12-27). Made in the writable view, by seed-browser
#     itself, headless, with WebSeed's preferences; kept without its locks,
#     its open databases' journals (which a clean stop leaves empty) and what
#     one run leaves (session, crashes), owned by root as the other helpers
#     are.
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
check=/run/seed-check
unview() {
	! mountpoint -q "$check" || umount "$check"
	umount /tmp
	umount "$mnt"
}
trap unview EXIT
# The view's programs, run through its dynamic loader: the running root is plain Debian.
in_view() {
	"$mnt/usr/lib/aarch64-linux-gnu/ld-linux-aarch64.so.1" --library-path "$mnt/usr/lib/aarch64-linux-gnu" "$mnt$1" "${@:2}"
}

if [ "$mode" = trace ]; then
	# 5. (trace) Uncompressed, every file's data in blocks of its own.
	rm -f /data/trace.erofs
	"$tools/mkfs.erofs" -Enoinline_data -L kwroot /data/trace.erofs "$mnt"
	"$tools/fsck.erofs" /data/trace.erofs
	cp /data/trace.erofs "$out/trace.erofs.tmp"
	mv "$out/trace.erofs.tmp" "$out/trace.erofs"
	rm -f /data/trace.erofs
	sync
	echo "pack: done ($(du -h "$out/trace.erofs" | cut -f1), for node disk/trace.ts)"
	exit 0
fi

# 5. The order (spec 5.5): the root and the directories by path; then the
#    files of disk/order/boot.txt (what a boot reads: the header's prefetch),
#    web.txt (what the web labs read more, read lazily) and labs.txt, in their
#    order, each once and only if the view has it as a regular file; then the
#    other files by path. The patched mkfs.erofs reads them as a tar stream and
#    lays out their data in its order (--sort=tar), the metadata (every inode
#    and directory) first (--MZ-front), and the listed files' tails in their
#    own pclusters (--nofrag-first), so that each part of the order is one
#    span of the image. -C131072 and fragments as before: 128 KiB pclusters,
#    the other files' tails packed together.
cd "$mnt"
if find . -name $'*\n*' | grep -q .; then echo "pack: a path with a newline: the order cannot name it" >&2; exit 1; fi
order=/data/pack-order
rm -rf "$order"
mkdir -p "$order"
for part in boot web labs; do
	grep -v -e '^#' -e '^$' "/opt/build/order/$part.txt" | while IFS= read -r p; do
		if [ -f "$p" ] && [ ! -L "$p" ]; then printf '%s\n' "$p"; fi
	done >"$order/$part.named"
done
awk 'FNR == 1 { part = FILENAME; sub(/\.named$/, ".list", part) } !seen[$0]++ { print > part }' \
	"$order/boot.named" "$order/web.named" "$order/labs.named"
touch "$order/boot.list" "$order/web.list" "$order/labs.list"
cat "$order/boot.list" "$order/web.list" "$order/labs.list" >"$order/listed"
{
	printf '.\n'
	find . -mindepth 1 -type d -printf '%P\n' | LC_ALL=C sort
	cat "$order/listed"
	find . -mindepth 1 ! -type d -printf '%P\n' | LC_ALL=C sort | { grep -vxF -f "$order/listed" || [ $? -eq 1 ]; }
} >"$order/tar"
cd /
for part in boot web labs; do
	echo "pack: $part: $(wc -l <"$order/$part.list") of the $(grep -cv -e '^#' -e '^$' "/opt/build/order/$part.txt" || true) files disk/order/$part.txt names"
done
nofrag=$(wc -l <"$order/listed")
# The metadata zone's size (--MZ-front) is known only after a run: mkfs.erofs
# fails at the end and says how many blocks it needs. A fast run (zstd level 1)
# measures it and the real one reserves 1% and 8 blocks more, since level 15
# can need a little more (124 blocks against 123 for a part of the image,
# measured 2026-12-27); a third runs only if those were still too few.
pack_image() { # LEVEL BLOCKS
	in_view /usr/bin/tar -C "$mnt" --format=posix --xattrs --xattrs-include="*" --numeric-owner --no-recursion \
		--no-unquote --verbatim-files-from -T "$order/tar" -cf - |
		"$tools/mkfs.erofs" "-zzstd,level=$1" -C131072 -Efragments -L kwroot "--workers=$(nproc)" \
			--tar=f --sort=tar "--nofrag-first=$nofrag" --MZ "--MZ-front=$2" /data/seed.erofs >"$order/mkfs.log" 2>&1
}
needs() { sed -n 's/.*the metazone needs \([0-9]*\) blocks.*/\1/p' "$order/mkfs.log" | tail -n 1; }
rm -f /data/seed.erofs
mz=1
if pack_image 1 "$mz"; then
	echo "pack: a metadata zone of one block?" >&2
	exit 1
fi
mz=$(needs)
[ -n "$mz" ] || { tail -n 40 "$order/mkfs.log" >&2; exit 1; }
echo "pack: the metadata zone needs $mz blocks at zstd level 1"
mz=$((mz + mz / 100 + 8))
if ! pack_image 15 "$mz"; then
	mz=$(needs)
	[ -n "$mz" ] || { tail -n 40 "$order/mkfs.log" >&2; exit 1; }
	echo "pack: again, with $mz blocks"
	pack_image 15 "$mz" || { tail -n 40 "$order/mkfs.log" >&2; exit 1; }
fi
grep -v '^Processing ' "$order/mkfs.log" | tail -n 12
"$tools/fsck.erofs" /data/seed.erofs

# 5b. The image has what the view has: names, contents (checksums), modes,
#     owners, times, hard links, ACLs and extended attributes.
mkdir -p "$check"
mount -t erofs -o ro /data/seed.erofs "$check"
in_view /usr/bin/rsync -naHAXc --itemize-changes --delete "$mnt/" "$check/" >"$order/differs"
umount "$check"
if [ -s "$order/differs" ]; then
	echo "pack: the image differs from the view (rsync, from the view to the image):" >&2
	head -n 40 "$order/differs" >&2
	exit 1
fi

# 5c. Where each part ends: the image's data follows the order, so a part ends
#     where its last files' data does (the most any of its last 200 files
#     reaches, so that files with no data of their own, inline in the metadata,
#     do not count), and at least after the metadata zone, which starts at
#     block 1; then 256 KiB more for the kernel's read-ahead, rounded up to
#     1 MiB, as unkernel's own images do (guest/lib/image.sh).
blocks_end() { # LIST
	tail -n 200 "$1" | while IFS= read -r p; do "$tools/dump.erofs" -e "--path=/$p" /data/seed.erofs; done |
		awk -F'[:|]' '/^ *[0-9]+: / { split($4, a, /\.\./); if (a[2] + 0 > m) m = a[2] + 0 } END { printf "%d\n", m }'
}
meta=$(((1 + mz) * 4096))
boot=$(blocks_end "$order/boot.list")
web=$(cat "$order/boot.list" "$order/web.list" >"$order/both" && blocks_end "$order/both")
size=$(stat -c %s /data/seed.erofs)
part_end() { # BYTES
	local e=$((($1 + 262144 + 1048575) / 1048576 * 1048576))
	if [ "$e" -gt "$size" ]; then echo "$size"; else echo "$e"; fi
}
[ "$boot" -ge "$meta" ] || boot=$meta
boot=$(part_end "$boot")
web=$(part_end "$web")
[ "$web" -ge "$boot" ] || web=$boot
printf '{"metadata":%d,"boot":%d,"web":%d,"size":%d,"files":{"boot":%d,"web":%d,"labs":%d}}\n' \
	"$meta" "$boot" "$web" "$size" "$(wc -l <"$order/boot.list")" "$(wc -l <"$order/web.list")" "$(wc -l <"$order/labs.list")" >"$out/layout.json"
echo "pack: layout $(cat "$out/layout.json")"
cp /data/seed.erofs "$out/seed.erofs.tmp"
mv "$out/seed.erofs.tmp" "$out/seed.erofs"
rm -rf /data/seed.erofs "$order"

# 6. What is installed, for provenance.
dpkg-query --admindir="$mnt/var/lib/dpkg" -W -f '${Package}\t${Version}\n' >"$out/packages.tsv"
sync
echo "pack: done ($(du -h "$out/seed.erofs" | cut -f1))"
