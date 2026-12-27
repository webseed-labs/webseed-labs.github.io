#!/bin/bash
# make.sh OUT: makes tiny.erofs, test/disk-erofs.test.ts's image, in a lab
# machine (its mkfs.erofs, as pack.sh's trace mode makes trace.erofs):
# uncompressed, no inline data, a fixed time and UUID. Its tree: files with
# data, an empty one, a hard link, a symlink, a file with an extended
# attribute, one with an owner that needs the extended inode, and a
# directory whose entries take several blocks.
set -euo pipefail
out=$1
t=$(mktemp -d)
trap 'rm -rf "$t"' EXIT
mkdir -p "$t/a/b" "$t/many" "$t/x"
printf 'hello\n' >"$t/a/hello.txt"
head -c 10000 /dev/zero | tr '\0' 'b' >"$t/a/b/big.bin"
ln "$t/a/hello.txt" "$t/x/hello-again"
ln -s ../a/hello.txt "$t/x/sym"
: >"$t/empty"
for i in $(seq 1 300); do : >"$t/many/an-empty-file-with-a-long-name-$i"; done
printf 'last\n' >"$t/many/zz-last"
printf 'attr\n' >"$t/x/attr"
python3 -c 'import os, sys; os.setxattr(sys.argv[1], "user.webseed", b"a value")' "$t/x/attr"
printf 'owned\n' >"$t/x/owned"
chown 70000:70000 "$t/x/owned"
rm -f "$out/tiny.erofs"
mkfs.erofs -Enoinline_data -T0 -U 6c7a2b80-0000-4000-8000-000000000000 "$out/tiny.erofs" "$t"
