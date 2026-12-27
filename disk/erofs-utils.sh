#!/bin/bash
# erofs-utils.sh SOURCES OUT: builds mkfs.erofs, fsck.erofs and dump.erofs
# into OUT, static, from erofs-utils and zstd's release sources in SOURCES
# (disk/sources.json: disk/build.ts fetches them and checks their SHA-256)
# with disk/erofs-utils.patch applied: unkernel's mkfs.erofs options that lay
# out an image for a boot read over HTTP (--sort=tar, --nofrag-first,
# --MZ-front; the patch says how). Run where gcc is: pack.sh runs it in a
# chroot of the image's view. Without autotools: a fixed config.h (what
# configure finds on Linux with zstd and nothing else optional), the sources
# compiled directly, zstd's built in. No lz4, zlib, liblzma, libuuid, selinux,
# FUSE, OCI or S3: the image is zstd, from a tar stream, with a fixed UUID.
set -euo pipefail
src=$1 out=$2
EROFS_UTILS=1.9.4
ZSTD=1.5.7
here=$(dirname "${BASH_SOURCE[0]}")

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
tar -xzf "$src/erofs-utils-$EROFS_UTILS.tar.gz" -C "$work"
tar -xzf "$src/zstd-$ZSTD.tar.gz" -C "$work"
e=$work/erofs-utils-$EROFS_UTILS z=$work/zstd-$ZSTD/lib
patch -d "$e" -p1 --forward --batch --no-backup-if-mismatch -s <"$here/erofs-utils.patch" ||
	{ echo "erofs-utils.sh: erofs-utils.patch does not apply to erofs-utils $EROFS_UTILS" >&2; exit 1; }

cat >"$work/config.h" <<EOF
#define PACKAGE_VERSION "$EROFS_UTILS"
#define HAVE_LIBZSTD 1
#define HAVE_ZSTD_GETFRAMECONTENTSIZE 1
#define EROFS_MT_ENABLED 1
#define HAVE_PTHREAD_H 1
#define HAVE_ENDIAN_H 1
#define HAVE_LINUX_FALLOC_H 1
#define HAVE_LINUX_FS_H 1
#define HAVE_LINUX_TYPES_H 1
#define HAVE_LINUX_XATTR_H 1
#define HAVE_SYS_IOCTL_H 1
#define HAVE_SYS_RANDOM_H 1
#define HAVE_SYS_RESOURCE_H 1
#define HAVE_SYS_SENDFILE_H 1
#define HAVE_SYS_STATFS_H 1
#define HAVE_SYS_SYSMACROS_H 1
#define HAVE_SYS_XATTR_H 1
#define HAVE_UNISTD_H 1
#define HAVE_STRUCT_STAT_ST_ATIM 1
#define HAVE_MEMRCHR 1
#define HAVE_COPY_FILE_RANGE 1
#define HAVE_FALLOCATE 1
#define HAVE_FSTATFS 1
#define HAVE_GETRANDOM 1
#define HAVE_GETRLIMIT 1
#define HAVE_GETTID 1
#define HAVE_LGETXATTR 1
#define HAVE_LLISTXATTR 1
#define HAVE_LSETXATTR 1
#define HAVE_POSIX_FADVISE 1
#define HAVE_PREAD64 1
#define HAVE_PWRITE64 1
#define HAVE_PWRITEV 1
#define HAVE_SENDFILE 1
#define HAVE_SYSCONF 1
#define HAVE_UTIMENSAT 1
EOF

# lib/Makefile.am's sources for Linux with zstd, multi-threaded, without nbd
# (only mount.erofs uses it).
lib=(config io cache super inode xattr exclude namei data compress compressor zmap decompress
	compress_hints hashmap sha256 blobchunk dir fragments dedupe uuid_unparse uuid tar block_list
	rebuild diskbuf bitops dedupe_ext vmdk metabox global importer base64 kite_deflate
	compressor_deflate compressor_libzstd xxhash workqueue remotes/oci remotes/docker_config gzran)
jobs=()
for f in "${lib[@]}"; do jobs+=("$e/lib/$f.c|-I$e/include -I$e/lib -I$z"); done
for p in mkfs fsck dump; do jobs+=("$e/$p/main.c|-I$e/include -I$e/lib"); done
for f in "$z"/common/*.c "$z"/compress/*.c "$z"/decompress/*.c; do
	jobs+=("$f|-DZSTD_DISABLE_ASM=1 -DZSTD_MULTITHREAD=0 -DZSTD_LEGACY_SUPPORT=0")
done
mkdir -p "$work/obj"
export work
# Each job is "SOURCE|FLAGS", compiled side by side; erofs-utils' own files
# with config.h, as configure's build would.
printf '%s\n' "${jobs[@]}" | xargs -P "$(nproc)" -I{} bash -c '
	f=${1%%|*} flags=${1#*|}
	g=${f#"$work"/}
	o=$work/obj/$(echo "${g%.c}" | tr / _).o
	case $f in */zstd-*) cfg=() ;; *) cfg=(-DHAVE_CONFIG_H -I"$work" -include "$work/config.h") ;; esac
	# shellcheck disable=SC2086 # flags are words
	gcc -O2 -g0 -w -D_GNU_SOURCE -D_FILE_OFFSET_BITS=64 "${cfg[@]}" $flags -c -o "$o" "$f"' _ {}
common=()
for o in "$work"/obj/*.o; do
	case $o in *_mkfs_main.o | *_fsck_main.o | *_dump_main.o) ;; *) common+=("$o") ;; esac
done
mkdir -p "$out"
for p in mkfs fsck dump; do
	gcc -static -s -o "$out/$p.erofs.tmp" "$work/obj/erofs-utils-${EROFS_UTILS}_${p}_main.o" "${common[@]}" -lpthread
	mv "$out/$p.erofs.tmp" "$out/$p.erofs"
done
"$out/mkfs.erofs" --version
